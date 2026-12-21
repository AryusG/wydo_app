import {findStudent} from './access';
import {ageFrom} from './sales';
import type {AppData, Recording, RecordingStatus, Student} from './types';

/**
 * Recordings: rules that hold the same in the demo and in the app.
 * The database repeats the important ones (supabase/migrations/0010_recordings.sql),
 * so a changed browser can't get round them.
 */

/** Supabase Free allows 50 MB per file. In-app recordings are kept well under it. */
export const MAX_BYTES = 50 * 1024 * 1024;
/** Bitrate for in-app recordings: about 11 MB a minute, so 4 minutes fit. */
export const VIDEO_BITS_PER_SECOND = 1_500_000;
/** How long a link to a recording works. */
export const LINK_SECONDS = 60 * 60;

/** Adults always; under 18s only once a parent said yes. */
export function mayShareWithClass(student: Pick<Student, 'birthYear' | 'parentConsent'>): boolean {
  const age = ageFrom(student.birthYear);
  return age == null || age >= 18 || student.parentConsent === true;
}

/** Why the share switch is off, or null when it can be used. */
export function shareBlockedReason(rec: Recording, student: Pick<Student, 'birthYear' | 'parentConsent'>): string | null {
  if (rec.status !== 'passed') return 'You can share it with your class once your teacher passes it.';
  if (!mayShareWithClass(student)) return 'A parent needs to say yes before you can share with your class. Ask them, or ask your teacher.';
  return null;
}

/** Newest first. */
export const newestFirst = (list: Recording[]) => [...list].sort((a, b) => b.createdAt - a.createdAt);

export function recordingsOf(list: Recording[], studentId: string, blockId?: string): Recording[] {
  return newestFirst(list.filter(r => r.studentId === studentId && (blockId == null || r.blockId === blockId)));
}

/** A check block is passed once any of the student's recordings for it is passed. */
export const hasPassed = (list: Recording[], studentId: string, blockId: string) =>
  list.some(r => r.studentId === studentId && r.blockId === blockId && r.status === 'passed');

/**
 * Classmates' passed takes they chose to share: same cohort only, never the
 * whole school, never your own. Students with no cohort see none.
 */
export function sharedWithClass(data: AppData, list: Recording[], viewer: Student, blockId?: string): Recording[] {
  if (!viewer.cohortId) return [];
  return newestFirst(
    list.filter(r => {
      if (r.studentId === viewer.id || r.status !== 'passed' || !r.isSharedWithClass) return false;
      if (blockId != null && r.blockId !== blockId) return false;
      const author = findStudent(data, r.studentId);
      return author?.cohortId === viewer.cohortId && mayShareWithClass(author);
    }),
  );
}

/** The admin's queue: waiting ones oldest first (fair), marked ones newest first. */
export function queueOf(list: Recording[], status: RecordingStatus): Recording[] {
  const some = list.filter(r => r.status === status);
  return status === 'waiting' ? some.sort((a, b) => a.createdAt - b.createdAt) : some.sort((a, b) => (b.reviewedAt ?? 0) - (a.reviewedAt ?? 0));
}

export function extensionOf(mimeType: string): string {
  const t = mimeType.split(';')[0].trim().toLowerCase();
  if (t === 'video/mp4' || t === 'audio/mp4') return 'mp4';
  if (t === 'video/quicktime') return 'mov';
  if (t === 'audio/mpeg') return 'mp3';
  if (t === 'audio/ogg') return 'ogg';
  return 'webm';
}

/** Where the file goes in the bucket: the student's own folder. */
export const storagePath = (studentId: string, id: string, mimeType: string) => `${studentId}/${id}.${extensionOf(mimeType)}`;

/** What happens to a recording when it's marked, as the database does it. */
export function applyMark(rec: Recording, status: RecordingStatus, note: string, now = Date.now()): Recording {
  return {
    ...rec,
    status,
    adminNote: note,
    reviewedAt: status === 'waiting' ? null : now,
    // Failing (or un-marking) a recording takes it back from the class.
    isSharedWithClass: status === 'passed' ? rec.isSharedWithClass : false,
  };
}

export const statusLabel: Record<RecordingStatus, string> = {waiting: 'Waiting for your teacher', passed: 'Passed', failed: 'Try again'};

export function sizeText(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
