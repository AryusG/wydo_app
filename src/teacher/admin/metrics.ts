import type {AppData} from '../../data/types';

const DAY = 864e5;

/** Every time a student did something: lessons, visits, posts, replies and wins. */
export function activityLog(data: AppData): {studentId: string; at: number}[] {
  const ids = new Set(data.students.map(s => s.id));
  return [
    ...data.activity,
    ...data.posts.filter(p => ids.has(p.authorId)).map(p => ({studentId: p.authorId, at: p.createdAt})),
    ...data.posts.flatMap(p => p.replies).filter(r => ids.has(r.authorId)).map(r => ({studentId: r.authorId, at: r.createdAt})),
    ...data.wins.filter(w => ids.has(w.authorId)).map(w => ({studentId: w.authorId, at: w.createdAt})),
  ];
}

const startOfDay = (ms: number) => {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function overview(data: AppData, now = Date.now()) {
  const log = activityLog(data);
  const members = data.students.length;
  const activeWeek = new Set(log.filter(a => a.at > now - 7 * DAY).map(a => a.studentId)).size;
  const lessons30 = data.activity.filter(a => a.kind === 'lesson' && a.at > now - 30 * DAY).length;
  const wins30 = data.wins.filter(w => w.createdAt > now - 30 * DAY).length;
  return {members, activeWeek, engagement: members ? Math.round((activeWeek / members) * 100) : 0, lessons30, wins30};
}

/** Members at the end of each of the last 12 months. */
export function membersByMonth(data: AppData, now = Date.now()) {
  return Array.from({length: 12}, (_, i) => {
    const d = new Date(now);
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    d.setMonth(d.getMonth() - (11 - i) + 1);
    const end = Math.min(d.getTime(), now);
    const label = new Date(end - 1).toLocaleDateString(undefined, {month: 'short'});
    return {label, value: data.students.filter(s => (s.joinedAt ?? now) <= end).length};
  });
}

/** How many different students did something each day, last 30 days. */
export function activeByDay(data: AppData, now = Date.now()) {
  const log = activityLog(data);
  const today = startOfDay(now);
  return Array.from({length: 30}, (_, i) => {
    const from = today - (29 - i) * DAY;
    const people = new Set(log.filter(a => a.at >= from && a.at < from + DAY).map(a => a.studentId));
    return {label: new Date(from).toLocaleDateString(undefined, {day: 'numeric', month: 'numeric'}), value: people.size};
  });
}

/** Count per week for the last 12 weeks. */
export function perWeek(times: number[], now = Date.now()) {
  const today = startOfDay(now);
  return Array.from({length: 12}, (_, i) => {
    const to = today + DAY - (11 - i) * 7 * DAY;
    const from = to - 7 * DAY;
    return {label: new Date(from).toLocaleDateString(undefined, {day: 'numeric', month: 'short'}), value: times.filter(t => t >= from && t < to).length};
  });
}

/** Actions per day for the last 52 weeks, as columns of 7 days (Mon first), for the activity grid. */
export function dailyGrid(data: AppData, now = Date.now()) {
  const log = activityLog(data);
  const today = startOfDay(now);
  const monday = today - ((new Date(today).getDay() + 6) % 7) * DAY;
  const start = monday - 51 * 7 * DAY;
  const counts = new Map<number, number>();
  for (const a of log) {
    const d = startOfDay(a.at);
    if (d >= start) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  const weeks = Array.from({length: 52}, (_, w) =>
    Array.from({length: 7}, (_, d) => {
      const day = start + (w * 7 + d) * DAY;
      return {day, count: day > today ? null : counts.get(day) ?? 0};
    }),
  );
  const max = Math.max(1, ...[...counts.values()]);
  return {weeks, max};
}

/** Students sitting at each stage now. */
export function stageFunnel(data: AppData) {
  return data.stages.map((s, i) => ({label: s.title, value: data.students.filter(x => x.stageIndex === i).length}));
}

/** Students with nothing in the last 7 days, quietest first. */
export function needsNudge(data: AppData, now = Date.now()) {
  const log = activityLog(data);
  return data.students
    .filter(s => s.isOnboarded)
    .map(s => ({student: s, last: Math.max(0, ...log.filter(a => a.studentId === s.id).map(a => a.at))}))
    .filter(x => x.last < now - 7 * DAY)
    .sort((a, b) => a.last - b.last);
}
