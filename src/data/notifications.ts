import {firstName, hasCommunity, visibleSpaces} from './access';
import {countdown, eventsFor, isOver, kindLabel} from '../shared/calendar';
import {authorName} from '../shared/format';
import type {AppData, Student} from './types';

export type Notice = {
  id: string;
  at: number;
  /** Worked out from the demo data, or stored in Supabase (see src/notifications/api.ts). */
  kind: 'call' | 'reply' | 'win' | 'post' | 'welcome' | 'receipt' | 'payment_failed' | 'recording_reviewed' | 'practice_reminder' | 'call_reminder' | 'general';
  /** Who it's from, for the face: a student id, 'teacher', or null for the app. */
  fromId: string | null;
  text: string;
  /** Where tapping goes. */
  target: 'calendar' | 'community' | 'journey';
};

const day = 24 * 60 * 60 * 1000;

/**
 * What's new for this student, newest first: calls starting soon, replies to
 * their posts, new posts in their spaces, and wins shared in their stage.
 * Worked out from the data, so nothing needs sending.
 */
export function noticesFor(data: AppData, student: Student, now = Date.now()): Notice[] {
  const out: Notice[] = [];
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

export const unreadCount = (data: AppData, student: Student) => noticesFor(data, student).filter(n => n.at > (student.notificationsReadAt ?? 0)).length;

function clip(text: string): string {
  const plain = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return plain.length > 60 ? `${plain.slice(0, 57)}...` : plain;
}
