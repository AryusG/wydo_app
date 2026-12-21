import type {SupabaseClient} from '@supabase/supabase-js';
import {seedData} from './seed';
import type {Activity, AppData, Certificate, Post, Reply, Student, Transformation, Win} from './types';

/**
 * Saving the app's data in Supabase. The app still works on one AppData
 * object; this file splits it into tables and puts it back together.
 *
 * - app_content (one row): everything shared, such as courses, the map,
 *   cohorts, spaces, events, plans and pricing. Admins write it.
 * - students: who a student is and what they may open. Admins write it.
 * - student_progress: what a student has done. The student writes their own.
 * - community_items: posts, replies, wins and transformations.
 * - activity: lessons done and visits, for the dashboard.
 */

/** AppData keys that are not kept in app_content. */
const OWN_TABLES = ['students', 'certificates', 'activity', 'posts', 'wins', 'transformations'] as const;

export type Content = Omit<AppData, (typeof OWN_TABLES)[number]>;

/** Fields of a Student kept on the students row. The rest is progress. */
const ACCESS_FIELDS = ['courseAccess', 'hasCommunity', 'timezone', 'parent', 'referredBy', 'joinedAt'] as const;
const ROW_FIELDS = ['id', 'name', 'email', 'cohortId', 'birthYear', 'parentConsent', 'isExample', ...ACCESS_FIELDS] as const;

export type StudentRow = {
  id: string;
  email: string;
  name: string;
  cohort_id: string | null;
  birth_year: number | null;
  parent_consent: boolean;
  access: Record<string, unknown>;
};
type ProgressRow = {student_id: string; data: Record<string, unknown>};
type ItemRow = {id: string; kind: 'post' | 'reply' | 'win' | 'transformation'; author_id: string; parent_id: string | null; cohort_id: string | null; data: Record<string, unknown>; created_at: string};
type ActivityRow = {student_id: string; kind: Activity['kind']; at: string};

export function contentOf(data: AppData): Content {
  const out: Record<string, unknown> = {...data};
  for (const key of OWN_TABLES) delete out[key];
  return out as Content;
}

export function studentRow(s: Student): StudentRow {
  const access: Record<string, unknown> = {};
  for (const key of ACCESS_FIELDS) if (s[key] !== undefined) access[key] = s[key];
  return {
    id: s.id,
    email: (s.email ?? '').trim().toLowerCase(),
    name: s.name,
    cohort_id: s.cohortId,
    birth_year: s.birthYear ?? null,
    parent_consent: s.parentConsent ?? false,
    access,
  };
}

export function progressRow(s: Student, certificates: Certificate[]): ProgressRow {
  const data: Record<string, unknown> = {...s};
  for (const key of ROW_FIELDS) delete data[key];
  data.certificates = certificates.filter(c => c.studentId === s.id);
  return {student_id: s.id, data};
}

export function studentFrom(row: StudentRow, progress: Record<string, unknown> | undefined): Student {
  const {certificates: _certificates, ...rest} = (progress ?? {}) as Record<string, unknown>;
  void _certificates;
  const access = row.access ?? {};
  return {
    stageIndex: 0,
    isOnboarded: false,
    completedLessonIds: [],
    justUnlockedStageIndex: null,
    ...rest,
    id: row.id,
    name: row.name,
    email: row.email || undefined,
    cohortId: row.cohort_id,
    birthYear: row.birth_year ?? undefined,
    parentConsent: row.parent_consent,
    courseAccess: (access.courseAccess as Student['courseAccess']) ?? [],
    hasCommunity: (access.hasCommunity as boolean) ?? true,
    timezone: access.timezone as string | undefined,
    parent: access.parent as Student['parent'],
    referredBy: access.referredBy as string | undefined,
    joinedAt: access.joinedAt as number | undefined,
  } as Student;
}

const iso = (ms: number) => new Date(ms).toISOString();

function itemRows(data: AppData): ItemRow[] {
  const cohortOfSpace = (spaceId: string) => data.spaces.find(s => s.id === spaceId)?.cohortId ?? null;
  const rows: ItemRow[] = [];
  for (const post of data.posts) {
    const {replies, ...rest} = post;
    const cohort = cohortOfSpace(post.spaceId);
    rows.push({id: post.id, kind: 'post', author_id: post.authorId, parent_id: null, cohort_id: cohort, data: rest, created_at: iso(post.createdAt)});
    for (const reply of replies) {
      rows.push({id: reply.id, kind: 'reply', author_id: reply.authorId, parent_id: post.id, cohort_id: cohort, data: {...reply}, created_at: iso(reply.createdAt)});
    }
  }
  for (const win of data.wins) rows.push({id: win.id, kind: 'win', author_id: win.authorId, parent_id: null, cohort_id: null, data: {...win}, created_at: iso(win.createdAt)});
  for (const t of data.transformations) rows.push({id: t.id, kind: 'transformation', author_id: t.studentId ?? 'teacher', parent_id: null, cohort_id: null, data: {...t}, created_at: iso(t.createdAt)});
  return rows;
}

/** Everything the signed-in user may read, as one AppData. Empty content is filled from the starter content. */
export async function loadRemote(db: SupabaseClient, isAdmin: boolean): Promise<AppData> {
  const [content, students, progress, items, activity] = await Promise.all([
    db.from('app_content').select('data').eq('id', 1).maybeSingle(),
    db.from('students').select('id, email, name, cohort_id, birth_year, parent_consent, access'),
    db.from('student_progress').select('student_id, data'),
    db.from('community_items').select('id, kind, author_id, parent_id, cohort_id, data, created_at').order('created_at'),
    isAdmin ? db.from('activity').select('student_id, kind, at').order('at') : Promise.resolve({data: [] as ActivityRow[], error: null}),
  ]);
  for (const r of [content, students, progress, items, activity]) if (r.error) throw r.error;

  const stored = (content.data?.data ?? {}) as Partial<Content>;
  const starter = contentOf(structuredClone(seedData));
  // Fill in anything the stored content lacks, so new features have their defaults.
  const merged: Content = {...starter, ...stored};
  if (!content.data && isAdmin) await db.from('app_content').insert({id: 1, data: merged});

  const progressById = new Map((progress.data as ProgressRow[]).map(p => [p.student_id, p.data]));
  const studentList = (students.data as StudentRow[]).map(row => studentFrom(row, progressById.get(row.id)));
  const certificates = [...progressById.values()].flatMap(p => (p.certificates as Certificate[] | undefined) ?? []);

  const rows = items.data as ItemRow[];
  const replies = new Map<string, Reply[]>();
  for (const r of rows.filter(r => r.kind === 'reply' && r.parent_id)) {
    replies.set(r.parent_id!, [...(replies.get(r.parent_id!) ?? []), r.data as Reply]);
  }
  const posts = rows.filter(r => r.kind === 'post').map(r => ({...(r.data as Omit<Post, 'replies'>), replies: replies.get(r.id) ?? []}));
  const wins = rows.filter(r => r.kind === 'win').map(r => r.data as Win);
  const transformations = rows.filter(r => r.kind === 'transformation').map(r => r.data as Transformation);

  return {
    ...merged,
    students: studentList,
    certificates,
    posts,
    wins,
    transformations,
    activity: (activity.data as ActivityRow[]).map(a => ({studentId: a.student_id, kind: a.kind, at: new Date(a.at).getTime()})),
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export type Writer = {isAdmin: boolean; myStudentId: string | null};

/**
 * Writes what changed between two versions of the data. Admins write
 * anything; a student only their own progress, posts and activity (the
 * database refuses the rest anyway).
 */
export async function saveRemote(db: SupabaseClient, prev: AppData, next: AppData, who: Writer): Promise<void> {
  const jobs: PromiseLike<{error: unknown}>[] = [];
  const mine = (id: string) => who.isAdmin || id === who.myStudentId;

  if (who.isAdmin) {
    const content = contentOf(next);
    if (!same(contentOf(prev), content)) jobs.push(db.from('app_content').upsert({id: 1, data: content, updated_at: new Date().toISOString()}));
  }

  const prevStudents = new Map(prev.students.map(s => [s.id, s]));
  const nextIds = new Set(next.students.map(s => s.id));
  const changedRows: StudentRow[] = [];
  const changedProgress: ProgressRow[] = [];
  for (const s of next.students) {
    const before = prevStudents.get(s.id);
    const row = studentRow(s);
    if (who.isAdmin && (!before || !same(studentRow(before), row))) changedRows.push(row);
    const progress = progressRow(s, next.certificates);
    if (mine(s.id) && (!before || !same(progressRow(before, prev.certificates), progress))) changedProgress.push(progress);
  }
  const removed = prev.students.filter(s => !nextIds.has(s.id)).map(s => s.id);

  // Rows first: progress points at them.
  if (changedRows.length) {
    const {error} = await db.from('students').upsert(changedRows);
    if (error) throw error;
  }
  if (changedProgress.length) jobs.push(db.from('student_progress').upsert(changedProgress.map(p => ({...p, updated_at: new Date().toISOString()}))));
  if (who.isAdmin && removed.length) jobs.push(db.from('students').delete().in('id', removed));

  const before = new Map(itemRows(prev).map(r => [r.id, r]));
  const after = itemRows(next);
  const afterIds = new Set(after.map(r => r.id));
  // Posts before their replies, so the parent exists.
  const upserts = after.filter(r => !same(before.get(r.id), r)).sort((a, b) => (a.kind === 'reply' ? 1 : 0) - (b.kind === 'reply' ? 1 : 0));
  if (upserts.length) {
    const {error} = await db.from('community_items').upsert(upserts);
    if (error) throw error;
  }
  const gone = [...before.keys()].filter(id => !afterIds.has(id));
  if (gone.length) jobs.push(db.from('community_items').delete().in('id', gone));

  // Activity is only ever added to.
  const fresh = next.activity.slice(prev.activity.length).filter(a => mine(a.studentId) && nextIds.has(a.studentId));
  if (fresh.length) jobs.push(db.from('activity').insert(fresh.map(a => ({student_id: a.studentId, kind: a.kind, at: iso(a.at)}))));

  const results = await Promise.all(jobs);
  const failed = results.find(r => r.error);
  if (failed) throw failed.error;
}
