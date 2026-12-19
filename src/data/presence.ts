import {nextStep} from './access';
import type {AppData, Student} from './types';

/**
 * Who is on a lesson. "On this lesson" is everyone whose next step it is.
 * "Here now" is who has it open right now.
 *
 * Demo only: with no server yet, "here now" is faked steadily, by picking
 * about half of them in ten-minute windows. Once Supabase is connected,
 * Realtime Presence on a channel per lesson replaces this.
 */
export function presenceOn(data: AppData, lessonId: string, viewer: Student, now = Date.now()): {onLesson: Student[]; hereNow: Set<string>} {
  const onLesson = data.students.filter(s => s.isOnboarded && s.id !== viewer.id && nextStep(data, s)?.lesson.id === lessonId);
  const window = Math.floor(now / 600000);
  const hereNow = new Set(onLesson.filter(s => hash(`${s.id}${lessonId}${window}`) % 2 === 0).map(s => s.id));
  return {onLesson, hereNow};
}

function hash(text: string): number {
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
