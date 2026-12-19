import type {AppData, CallEvent} from '../data/types';

export const kindLabel: Record<CallEvent['kind'], string> = {
  qa: 'Q&A call',
  masterclass: 'Masterclass',
  cohort: 'Cohort call',
};

/** Calls someone can see: everyone's, plus their own cohort's. The teacher sees all. */
export function eventsFor(data: AppData, cohort: string | null | 'all'): CallEvent[] {
  return data.events.filter(e => cohort === 'all' || e.cohortId == null || e.cohortId === cohort).sort((a, b) => a.startsAt - b.startsAt);
}

export const isOver = (e: CallEvent, now = Date.now()) => now > e.startsAt + e.minutes * 60000;
/** Joining opens 15 minutes before and stays open until the call ends. */
export const canJoin = (e: CallEvent, now = Date.now()) => !!e.link && now >= e.startsAt - 15 * 60000 && !isOver(e, now);

export function whenText(e: CallEvent): string {
  const d = new Date(e.startsAt);
  const date = d.toLocaleDateString(undefined, {weekday: 'short', day: 'numeric', month: 'short'});
  const time = d.toLocaleTimeString(undefined, {hour: 'numeric', minute: '2-digit'});
  return `${date} · ${time} · ${e.minutes} min`;
}

export function countdown(e: CallEvent, now = Date.now()): string {
  const mins = Math.round((e.startsAt - now) / 60000);
  if (isOver(e, now)) return 'Finished';
  if (mins <= 0) return 'Happening now';
  if (mins < 60) return `In ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `In ${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/** Local "YYYY-MM-DDTHH:MM" for the date-time field. */
export function toLocalIso(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Downloads a calendar file so the call lands in the student's own calendar app. */
export function downloadIcs(e: CallEvent) {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const clean = (t: string) => t.replace(/[\\,;]/g, m => `\\${m}`).replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WYDO//Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${e.id}@wydo`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(e.startsAt)}`,
    `DTEND:${stamp(e.startsAt + e.minutes * 60000)}`,
    `SUMMARY:${clean(e.title)}`,
    `DESCRIPTION:${clean([e.description, e.link].filter(Boolean).join('\n'))}`,
    e.link ? `URL:${e.link}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([ics], {type: 'text/calendar'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${e.title.replace(/[^\w]+/g, '-').toLowerCase()}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const isMeet = (e: CallEvent) => /meet\.google\.com/.test(e.link);
export const joinLabel = (e: CallEvent) => (isMeet(e) ? 'Join on Google Meet' : 'Join now');
