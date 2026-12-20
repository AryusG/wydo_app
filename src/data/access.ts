import type {AppData, Course, Folder, Lesson, Look, Post, Price, Space, Student} from './types';

/** Every top-level lesson in a course, in order, across its folders. */
export function lessonsOf(course: Course): Lesson[] {
  return (course.folders ?? []).flatMap(folder => folder.lessons);
}

/** The folder a top-level lesson sits in. */
export function folderOf(course: Course, lessonId: string): Folder | undefined {
  return (course.folders ?? []).find(folder => folder.lessons.some(l => l.id === lessonId));
}

export const EXAMPLE_STUDENT_ID = 'example';

/** A real student, or the admin's example student. */
export function findStudent(data: AppData, id: string): Student | undefined {
  return data.students.find(s => s.id === id) ?? (data.exampleStudent?.id === id ? data.exampleStudent : undefined);
}

/** Courses a cohort may open: every course, or its chosen list. */
export function cohortCourseIds(data: AppData, cohortId: string | null): 'all' | string[] {
  const cohort = data.cohorts.find(c => c.id === cohortId);
  return cohort?.courseAccess ?? 'all';
}

/** Courses this student may ever see, ignoring stages: their cohort's courses, then their own limit. */
function isCourseAllowed(data: AppData, student: Student, courseId: string): boolean {
  const byCohort = cohortCourseIds(data, student.cohortId);
  if (byCohort !== 'all' && !byCohort.includes(courseId)) return false;
  return student.courseAccess === 'all' || student.courseAccess.includes(courseId);
}

/** Courses opened by the stages the student has reached, in stage order. */
export function visibleCourses(data: AppData, student: Student): Course[] {
  const ids = data.stages
    .slice(0, student.stageIndex + 1)
    .flatMap(stage => stage.courseIds)
    .filter(id => isCourseAllowed(data, student, id));
  return [...new Set(ids)]
    .map(id => data.courses.find(course => course.id === id))
    .filter((course): course is Course => course != null);
}

/** Courses in one stage that this student is allowed to take. */
export function stageCourses(data: AppData, student: Student, stageIndex: number): Course[] {
  const stage = data.stages[stageIndex];
  if (!stage) return [];
  return stage.courseIds
    .filter(id => isCourseAllowed(data, student, id))
    .map(id => data.courses.find(course => course.id === id))
    .filter((course): course is Course => course != null);
}

export function hasCommunity(data: AppData, student: Student): boolean {
  return (
    student.hasCommunity &&
    data.stages.slice(0, student.stageIndex + 1).some(stage => stage.unlocksCommunity)
  );
}

/** The stage that opens the community for this student, if any lies ahead. */
export function communityStageIndex(data: AppData): number {
  return data.stages.findIndex(stage => stage.unlocksCommunity);
}

export type NextStep = {course: Course; lesson: Lesson; index: number};

/** The single next lesson: first unfinished lesson in the student's open courses. */
export function nextStep(data: AppData, student: Student): NextStep | null {
  for (const course of visibleCourses(data, student)) {
    const lessons = lessonsOf(course);
    const index = lessons.findIndex(lesson => !student.completedLessonIds.includes(lesson.id));
    if (index !== -1) return {course, lesson: lessons[index], index};
  }
  return null;
}

export function courseProgress(course: Course, student: Student): {done: number; total: number} {
  const lessons = lessonsOf(course);
  const done = lessons.filter(lesson => student.completedLessonIds.includes(lesson.id)).length;
  return {done, total: lessons.length};
}

/** Progress through the student's current stage. */
export function stageProgress(data: AppData, student: Student): {done: number; total: number} {
  const lessons = stageCourses(data, student, student.stageIndex).flatMap(course => lessonsOf(course));
  const done = lessons.filter(lesson => student.completedLessonIds.includes(lesson.id)).length;
  return {done, total: lessons.length};
}

/**
 * A stage passes when it has at least one lesson the student can take and all
 * of them are done. A stage with nothing for this student waits for the teacher.
 */
export function isStagePassed(data: AppData, student: Student): boolean {
  const {done, total} = stageProgress(data, student);
  return total > 0 && done === total;
}

/** Spaces a viewer can open: every space for the teacher ('all'), else everyone's plus their cohort's. */
export function visibleSpaces(spaces: Space[], cohortId: string | null | 'all'): Space[] {
  return cohortId === 'all' ? spaces : spaces.filter(space => space.cohortId == null || space.cohortId === cohortId);
}

/**
 * Where someone may start a post. The admin: anywhere. A student: General-style
 * spaces open to everyone and their own cohort's space, never another cohort's
 * or an admin-only space like Announcements.
 */
export function canPostIn(space: Space, viewerId: string, cohortId: string | null | 'all'): boolean {
  if (viewerId === 'teacher') return true;
  if (space.isAdminOnly) return false;
  return space.cohortId == null || space.cohortId === cohortId;
}

export function postsIn(posts: Post[], spaceId: string): Post[] {
  return posts.filter(post => post.spaceId === spaceId).sort((a, b) => b.createdAt - a.createdAt);
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export type LessonPath = {course: Course; lesson: Lesson; ancestors: Lesson[]};

/** Finds a lesson anywhere in the tree, with the chain of lessons above it. */
export function findLesson(courses: Course[], lessonId: string): LessonPath | null {
  const walk = (course: Course, list: Lesson[], ancestors: Lesson[]): LessonPath | null => {
    for (const lesson of list) {
      if (lesson.id === lessonId) return {course, lesson, ancestors};
      const found = walk(course, lesson.children ?? [], [...ancestors, lesson]);
      if (found) return found;
    }
    return null;
  };
  for (const course of courses) {
    const found = walk(course, lessonsOf(course), []);
    if (found) return found;
  }
  return null;
}

/** The sibling list that holds a lesson: the course's lessons or a parent's sub-topics. */
export function siblingsOf(course: Course, lessonId: string): Lesson[] | null {
  const search = (list: Lesson[]): Lesson[] | null => {
    if (list.some(l => l.id === lessonId)) return list;
    for (const l of list) {
      const found = search(l.children ?? []);
      if (found) return found;
    }
    return null;
  };
  for (const folder of course.folders ?? []) {
    const found = search(folder.lessons);
    if (found) return found;
  }
  return null;
}

export function countLessons(list: Lesson[]): number {
  return list.reduce((n, l) => n + 1 + countLessons(l.children ?? []), 0);
}

/** A student's character, or a plain starting look if they haven't made one yet. */
export function lookOf(student: Student): Look {
  return student.look ?? {hat: 'none', color: 'purple', hair: 'none'};
}

/** Everyone who can open a course, split into the viewer's own cohort and the rest of the school. */
export function classmatesIn(data: AppData, course: Course, viewer: Student): {cohort: Student[]; school: Student[]} {
  const everyone = viewer.isExample ? [...data.students, viewer] : data.students;
  const inside = everyone.filter(s => s.isOnboarded || s.id === viewer.id).filter(s => visibleCourses(data, s).some(c => c.id === course.id));
  const mine = (s: Student) => viewer.cohortId != null && s.cohortId === viewer.cohortId;
  return {cohort: inside.filter(mine), school: inside.filter(s => !mine(s))};
}

/** What one member pays a month under the current pricing, in dollars. Annual plans count as a twelfth a month. */
export function monthlyValue(data: AppData): number {
  const p = data.pricing;
  const of = (price: Price | null) => (price ? price.monthly ?? (price.annual != null ? price.annual / 12 : 0) : 0);
  if (p.model === 'subscription') return of(p.price);
  if (p.model === 'tiers' || p.model === 'freemium') return of(p.tiers.find(t => t.id === p.freeMembersTier && t.price)?.price ?? p.tiers.find(t => t.price)?.price ?? null);
  return 0;
}

/** Friends a student brought in, and the commission it has earned them so far (months stayed x monthly value x rate). */
export function referralsOf(data: AppData, student: Student, now = Date.now()): {friends: Student[]; earned: number; perMonth: number} {
  const friends = data.students.filter(s => s.referredBy === student.id);
  const perFriend = (monthlyValue(data) * data.affiliateRate) / 100;
  const months = (s: Student) => Math.max(1, Math.floor((now - (s.joinedAt ?? now)) / (30 * 864e5)));
  return {friends, perMonth: perFriend * friends.length, earned: friends.reduce((sum, f) => sum + perFriend * months(f), 0)};
}

/** How many have reached the outcome: students who finished the last stage, plus past students who shared a before and after. */
export function reachedOutcome(data: AppData): number {
  const last = data.stages.length - 1;
  const finished = new Set(
    data.students
      .filter(s => s.stageIndex === last && isStagePassed(data, s))
      .map(s => s.id),
  );
  for (const t of data.transformations) if (t.isShown && t.studentId) finished.add(t.studentId);
  const pastStudents = data.transformations.filter(t => t.isShown && !t.studentId).length;
  return finished.size + pastStudents;
}
