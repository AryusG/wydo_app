import {firstName, hasCommunity, visibleSpaces} from './access';
import {countdown, eventsFor, isOver, kindLabel} from '../shared/calendar';
import {authorName} from '../shared/format';
import type {AppData, Recording, Student} from './types';

export type Notice = {
  id: string;
  at: number;
  kind: 'call' | 'reply' | 'win' | 'post' | 'review';
  /** Who it's from, for the face: a student id, 'teacher', or null for the app. */
  fromId: string | null;
  text: string;
  /** Where tapping goes. */
  target: 'calendar' | 'community' | 'journey' | 'record';
};

const day = 24 * 60 * 60 * 1000;

/**
 * What's new for this student, newest first: calls starting soon, replies to
 * their posts, new posts in their spaces, and wins shared in their stage.
 * Worked out from the data, so nothing needs sending.
 */
export function noticesFor(data: AppData, student: Student, now = Date.now(), recordings: Recording[] = data.recordings ?? []): Notice[] {
  const out: Notice[] = [];
  for (const r of recordings) {
    if (r.studentId !== student.id || r.status === 'waiting' || !r.reviewedAt) continue;
    const what = r.title ? `"${clip(r.title)}"` : 'your recording';
    out.push({
      id: `review-${r.id}-${r.reviewedAt}`, at: r.reviewedAt, kind: 'review', fromId: 'teacher', target: 'record',
      text: r.status === 'passed' ? `Your teacher passed ${what}.${r.adminNote ? ` "${clip(r.adminNote)}"` : ''}` : `Your teacher sent back ${what}: "${clip(r.adminNote || 'Have another go.')}"`,
    });
  }
  for (const e of eventsFor(data, student.cohortId)) {
    if (!isOver(e, now) && e.startsAt - now < day) {
      out.push({id: `call-${e.id}`, at: e.startsAt - day, kind: 'call', fromId: 'teacher', text: `${e.title} (${kindLabel[e.kind]}): ${countdown(e, now).toLowerCase()}`, target: 'calendar'});
    }
  }
  const spaces = new Set(visibleSpaces(data.spaces, student.cohortId).map(s => s.id));
  for (const post of hasCommunity(data, student) ? data.posts : []) {
    if (post.authorId === student.id) {
      for (const r of post.replies) {
        if (r.authorId !== student.id) out.push({id: `reply-${r.id}`, at: r.createdAt, kind: 'reply', fromId: r.authorId, text: `${firstName(authorName(data, r.authorId))} replied to your post: "${clip(r.body)}"`, target: 'community'});
      }
    } else if (spaces.has(post.spaceId) && now - post.createdAt < 14 * day) {
      out.push({id: `post-${post.id}`, at: post.createdAt, kind: 'post', fromId: post.authorId, text: `${firstName(authorName(data, post.authorId))} posted: "${clip(post.body)}"`, target: 'community'});
    }
  }
  const stage = data.stages[student.stageIndex];
  for (const w of data.wins) {
    if (stage && w.stageId === stage.id && w.authorId !== student.id && now - w.createdAt < 14 * day) {
      out.push({id: `win-${w.id}`, at: w.createdAt, kind: 'win', fromId: w.authorId, text: `${firstName(authorName(data, w.authorId))} shared a win in your stage: "${clip(w.body)}"`, target: 'journey'});
    }
  }
  return out.filter(n => n.at <= now).sort((a, b) => b.at - a.at);
}

export const unreadCount = (data: AppData, student: Student, recordings?: Recording[]) => noticesFor(data, student, Date.now(), recordings).filter(n => n.at > (student.notificationsReadAt ?? 0)).length;

function clip(text: string): string {
  const plain = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain.length > 60 ? `${plain.slice(0, 57)}...` : plain;
}
