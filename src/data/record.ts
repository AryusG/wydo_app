import {isStagePassed, lessonsOf, stageCourses} from './access';
import type {AppData, Certificate, Course, Lesson, Stage, Student} from './types';

/**
 * A student's record: what they finished, stage by stage, and when.
 * Subject-agnostic: it only knows stages, courses and lessons.
 */

export type TranscriptLesson = {lesson: Lesson; isDone: boolean; doneAt: number | null};
export type TranscriptCourse = {
  course: Course;
  lessons: TranscriptLesson[];
  /** Sub-topics the student also finished while going deeper. */
  deeper: number;
};
export type TranscriptStage = {
  stage: Stage;
  index: number;
  status: 'passed' | 'current' | 'ahead';
  passedAt: number | null;
  courses: TranscriptCourse[];
};

/** True once the last stage is passed: the student has reached the outcome. */
export function hasReachedOutcome(data: AppData, student: Student): boolean {
  return data.stages.length > 0 && student.stageIndex >= data.stages.length - 1 && isStagePassed(data, student);
}

function countDeeper(list: Lesson[], done: Set<string>): number {
  return list.reduce((n, l) => n + (done.has(l.id) ? 1 : 0) + countDeeper(l.children ?? [], done), 0);
}

export function transcriptOf(data: AppData, student: Student): TranscriptStage[] {
  const done = new Set(student.completedLessonIds);
  const reached = hasReachedOutcome(data, student);
  return data.stages.map((stage, index) => {
    const isPassed = index < student.stageIndex || (reached && index === student.stageIndex);
    const status = isPassed ? 'passed' : index === student.stageIndex ? 'current' : 'ahead';
    const courses = stageCourses(data, student, index).map(course => {
      const top = lessonsOf(course);
      return {
        course,
        lessons: top.map(lesson => ({lesson, isDone: done.has(lesson.id), doneAt: student.completedAt?.[lesson.id] ?? null})),
        deeper: top.reduce((n, l) => n + countDeeper(l.children ?? [], done), 0),
      };
    });
    return {stage, index, status, passedAt: student.stagePassedAt?.[stage.id] ?? null, courses};
  });
}

export function certificatesOf(data: AppData, studentId: string): Certificate[] {
  return (data.certificates ?? []).filter(c => c.studentId === studentId).sort((a, b) => b.issuedAt - a.issuedAt);
}

/** A short code printed on each certificate, so anyone can check it with the school. */
export function certificateCode(cert: Certificate): string {
  return `WYDO-${cert.id.replace(/^cert/, '').toUpperCase()}`;
}

/** Issues the outcome certificate once. Called inside a store update when the last stage passes. */
export function issueOutcomeCertificate(draft: AppData, student: Student, now = Date.now()) {
  draft.certificates ??= [];
  if (draft.certificates.some(c => c.studentId === student.id && c.kind === 'outcome')) return;
  draft.certificates.push({
    id: `cert${Math.random().toString(36).slice(2, 9)}`,
    studentId: student.id,
    kind: 'outcome',
    title: draft.outcome.title,
    note: '',
    issuedAt: now,
    issuedBy: 'auto',
    isSeen: false,
  });
}

export function formatDate(time: number): string {
  return new Date(time).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
}
