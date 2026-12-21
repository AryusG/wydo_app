import {describe, expect, it} from 'vitest';
import {contentOf, progressRow, saveRemote, studentFrom, studentRow} from './remote';
import {seedData} from './seed';
import type {AppData} from './types';

/** A fake Supabase client that records every write. */
function fakeDb() {
  const writes: {table: string; op: string; payload: unknown}[] = [];
  const ok = Promise.resolve({error: null});
  const db = {
    from(table: string) {
      return {
        upsert: (payload: unknown) => (writes.push({table, op: 'upsert', payload}), ok),
        insert: (payload: unknown) => (writes.push({table, op: 'insert', payload}), ok),
        delete: () => ({in: (_c: string, ids: unknown) => (writes.push({table, op: 'delete', payload: ids}), ok)}),
      };
    },
  };
  return {db: db as never, writes};
}

describe('remote data', () => {
  it('splits a student into a row and progress, and puts them back the same', () => {
    const s = {...seedData.students[1], email: 'Alex@Example.com', parentConsent: true, timezone: 'Europe/London'};
    const certs = [{id: 'x', studentId: s.id, kind: 'custom' as const, title: 'T', note: '', issuedAt: 1, issuedBy: 'teacher' as const, isSeen: false}];
    const row = studentRow(s);
    const progress = progressRow(s, certs);
    expect(row.email).toBe('alex@example.com');
    expect(row.access).toMatchObject({courseAccess: 'all', hasCommunity: true, timezone: 'Europe/London'});
    expect(progress.data).toMatchObject({completedLessonIds: s.completedLessonIds, look: s.look});
    expect(progress.data).not.toHaveProperty('cohortId');
    expect(progress.data.certificates).toEqual(certs);
    const back = studentFrom(row, progress.data);
    expect(back).toEqual({...s, email: 'alex@example.com'});
  });

  it('keeps students and community out of the shared content', () => {
    const content = contentOf(seedData);
    for (const key of ['students', 'posts', 'activity', 'certificates', 'wins', 'transformations']) expect(content).not.toHaveProperty(key);
    expect(content).toHaveProperty('courses');
    expect(content).toHaveProperty('exampleStudent');
  });

  it('a student only writes their own progress and posts', async () => {
    const prev = structuredClone(seedData) as AppData;
    const next = structuredClone(prev);
    next.students[1].completedLessonIds.push('c2l2');
    next.students[2].completedLessonIds.push('c2l2'); // someone else's: not written
    next.courses[0].title = 'Changed'; // content: students can't write it
    next.posts[0].replies.push({id: 'r9', authorId: 'u2', body: 'Hi', createdAt: 5});
    next.activity.push({studentId: 'u2', at: 6, kind: 'lesson'});
    const {db, writes} = fakeDb();
    await saveRemote(db, prev, next, {isAdmin: false, myStudentId: 'u2'});
    const tables = writes.map(w => `${w.table}:${w.op}`).sort();
    expect(tables).toEqual(['activity:insert', 'community_items:upsert', 'student_progress:upsert']);
    const progress = writes.find(w => w.table === 'student_progress')!.payload as {student_id: string}[];
    expect(progress.map(p => p.student_id)).toEqual(['u2']);
    const items = writes.find(w => w.table === 'community_items')!.payload as {id: string; parent_id: string}[];
    expect(items).toEqual([expect.objectContaining({id: 'r9', parent_id: 'p1', kind: 'reply'})]);
  });

  it('an admin writes content, changed students and removals', async () => {
    const prev = structuredClone(seedData) as AppData;
    const next = structuredClone(prev);
    next.courses[0].title = 'Changed';
    next.students[0].cohortId = 'k2';
    next.students = next.students.filter(s => s.id !== 'u7');
    const {db, writes} = fakeDb();
    await saveRemote(db, prev, next, {isAdmin: true, myStudentId: null});
    expect(writes.find(w => w.table === 'app_content')).toBeTruthy();
    const rows = writes.find(w => w.table === 'students' && w.op === 'upsert')!.payload as {id: string}[];
    expect(rows.map(r => r.id)).toEqual(['u1']);
    expect(writes.find(w => w.table === 'students' && w.op === 'delete')!.payload).toEqual(['u7']);
    expect(writes.some(w => w.table === 'student_progress')).toBe(false);
  });

  it('writes nothing when nothing changed', async () => {
    const {db, writes} = fakeDb();
    await saveRemote(db, seedData, structuredClone(seedData), {isAdmin: true, myStudentId: null});
    expect(writes).toEqual([]);
  });
});
