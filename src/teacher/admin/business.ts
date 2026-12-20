import {salesOf} from '../../data/sales';
import type {AppData, Student} from '../../data/types';
import {activityLog} from './metrics';
import {learnable, learnedCount} from '../../data/skills';

/**
 * The business side of the dashboard, from Verdy's scorecard in Notion
 * ("WYDO Main Dashboard" and "Company Dashboard Project"):
 * earned revenue, cash collected, churn, average £/month per customer,
 * lifetime gross profit (LTGP), CAC, LTGP:CAC and ROAS (both healthy at 3:1),
 * the sales funnel, coaching hours, and a monthly breakdown.
 *
 * The app has no Stripe, Xero or GHL connection yet, so the history below is
 * example data built from the current students plus a few past clients.
 * Swap `ledger()` for real records when those are connected.
 */

const DAY = 864e5;
/** Verdy's hourly rate: £50k a year ÷ 52 weeks ÷ 40 hours ≈ £25. Each booked discovery call costs one hour. */
export const SALES_HOUR = 25;
/** Assumed gross margin until real costs come in from Xero. */
export const GROSS_MARGIN = 0.8;
/** Target coaching hours each month. */
export const COACHING_TARGET = [35, 40] as const;

type Client = {id: string; name: string; cohortId: string | null; start: number; end: number | null; upfront: number; upfrontMonths: number; monthly: number; isPast: boolean};

export type Month = {
  key: string;
  label: string;
  start: number;
  end: number;
  earned: number;
  cash: number;
  units: number;
  posts: number;
  optIns: number;
  booked: number;
  completed: number;
  closed: number;
  adSpend: number;
  coachingHours: number;
  activeStart: number;
  activeEnd: number;
  churned: number;
};

/** A steady pseudo-random number per month, so the example data doesn't jump around. */
const wobble = (i: number, salt: number) => {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function monthStart(ms: number, back = 0) {
  const d = new Date(ms);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  d.setMonth(d.getMonth() - back);
  return d.getTime();
}

/** Current students (their plan from enrolment, or the monthly plan) plus past clients who left. */
export function clients(data: AppData, now = Date.now()): Client[] {
  const sales = salesOf(data);
  const planOf = (s: Student, i: number) => {
    const enrolment = sales.enrolments.find(e => e.studentId === s.id);
    return sales.plans.find(p => p.id === enrolment?.planId) ?? sales.plans[i % sales.plans.length];
  };
  const current = data.students
    .filter(s => !s.isExample)
    .map((s, i) => {
      const p = planOf(s, i);
      return {id: s.id, name: s.name, cohortId: s.cohortId, start: s.joinedAt ?? now, end: null, upfront: p.upfront, upfrontMonths: p.upfrontMonths, monthly: p.monthly ?? 0, isPast: false};
    });
  // Example past clients, so churn and lifetime value have something to show.
  const past: [number, number, number][] = [
    [330, 240, 49],
    [300, 150, 39],
    [260, 200, 49],
    [210, 120, 69],
    [180, 75, 49],
    [140, 45, 39],
    [100, 20, 49],
  ];
  const old = past.map(([startAgo, endAgo, monthly], i) => ({
    id: `past${i}`,
    name: `Past client ${i + 1}`,
    cohortId: i % 2 ? 'k2' : 'k1',
    start: now - startAgo * DAY,
    end: now - endAgo * DAY,
    upfront: 0,
    upfrontMonths: 0,
    monthly,
    isPast: true,
  }));
  return [...current, ...old];
}

const activeAt = (c: Client, t: number) => c.start <= t && (c.end == null || c.end > t);

/** What a client earned the business in one month (upfront spread over the months it covers), and what they paid in it. */
function revenueIn(c: Client, from: number, to: number) {
  if (!(c.start < to && (c.end == null || c.end > from))) return {earned: 0, cash: 0};
  const monthIndex = Math.round((from - monthStart(c.start)) / (30.44 * DAY));
  if (monthIndex < 0) return {earned: 0, cash: 0};
  const inUpfront = monthIndex < c.upfrontMonths;
  const earned = inUpfront ? c.upfront / c.upfrontMonths : c.monthly;
  const cash = inUpfront ? (monthIndex === 0 ? c.upfront : 0) : c.monthly;
  return {earned, cash};
}

/** The last `count` months, oldest first, with every scorecard number. */
export function ledger(data: AppData, count = 12, now = Date.now()): Month[] {
  const all = clients(data, now);
  return Array.from({length: count}, (_, k) => {
    const back = count - 1 - k;
    const start = monthStart(now, back);
    const end = back === 0 ? now : monthStart(now, back - 1);
    const money = all.map(c => revenueIn(c, start, end));
    const closed = all.filter(c => c.start >= start && c.start < end).length;
    const churned = all.filter(c => c.end != null && c.end >= start && c.end < end).length;
    const w = (salt: number) => wobble(k, salt);
    const booked = Math.max(closed + 1, Math.round(4 + w(1) * 6));
    const completed = Math.max(closed, Math.round(booked * (0.7 + w(2) * 0.25)));
    const units = Math.round(2 + w(3) * 9);
    return {
      key: String(start),
      label: new Date(start).toLocaleDateString('en-GB', {month: 'short', year: '2-digit'}),
      start,
      end,
      earned: Math.round(money.reduce((a, m) => a + m.earned, 0)),
      cash: Math.round(money.reduce((a, m) => a + m.cash, 0) + units * 29),
      units,
      posts: Math.round(10 + w(4) * 18),
      optIns: Math.round(booked * (2.2 + w(5) * 1.8)),
      booked,
      completed,
      closed,
      adSpend: Math.round(150 + w(6) * 250),
      coachingHours: Math.round(26 + w(7) * 16),
      activeStart: all.filter(c => activeAt(c, start)).length,
      activeEnd: all.filter(c => activeAt(c, end - 1)).length,
      churned,
    };
  });
}

/** Headline numbers for this month, with churn measured over the last 90 days. */
export function health(data: AppData, now = Date.now()) {
  const months = ledger(data, 12, now);
  const month = months[months.length - 1];
  const last3 = months.slice(-3);
  const all = clients(data, now);
  const day1 = now - 90 * DAY;
  const activeDay1 = all.filter(c => activeAt(c, day1)).length;
  const lost90 = all.filter(c => c.end != null && c.end > day1 && c.end <= now).length;
  const churn90 = activeDay1 ? lost90 / activeDay1 : 0;
  const churnMonthly = churn90 / 3;
  const active = all.filter(c => activeAt(c, now)).length;
  const arpu = active ? last3.reduce((a, m) => a + m.earned, 0) / 3 / active : 0;
  // With no churn yet, cap expected lifetime at three years (Verdy's programme length).
  const lifetimeMonths = churnMonthly > 0 ? Math.min(36, 1 / churnMonthly) : 36;
  const ltgp = arpu * GROSS_MARGIN * lifetimeMonths;
  const spend90 = last3.reduce((a, m) => a + m.adSpend + m.booked * SALES_HOUR, 0);
  const new90 = last3.reduce((a, m) => a + m.closed, 0);
  const cac = new90 ? spend90 / new90 : spend90;
  const roas = month.adSpend ? month.cash / month.adSpend : 0;
  const closeRate = month.completed ? month.closed / month.completed : 0;
  return {month, months, active, churn90, churnMonthly, arpu, lifetimeMonths, ltgp, cac, ltgpToCac: cac ? ltgp / cac : 0, roas, closeRate};
}

/** Of the clients who started in each month, the share still paying 1, 2, 3 and 6 months later. */
export function retentionByStart(data: AppData, months = 6, now = Date.now()) {
  const all = clients(data, now);
  const checkpoints = [1, 2, 3, 6];
  return Array.from({length: months}, (_, k) => {
    const back = months - 1 - k + 1;
    const from = monthStart(now, back);
    const to = monthStart(now, back - 1);
    const group = all.filter(c => c.start >= from && c.start < to);
    return {
      label: new Date(from).toLocaleDateString('en-GB', {month: 'short', year: '2-digit'}),
      size: group.length,
      kept: checkpoints.map(n => {
        const t = monthStart(from, -n);
        if (t > now || group.length === 0) return null;
        return Math.round((group.filter(c => activeAt(c, t)).length / group.length) * 100);
      }),
    };
  });
}

/** Each learning cohort: who's in it, how engaged and how far they've got, and what it brings in. */
export function cohortHealth(data: AppData, now = Date.now()) {
  const log = activityLog(data);
  const all = clients(data, now);
  const total = learnable(data).length;
  const groups = [...data.cohorts.map(c => ({id: c.id as string | null, name: c.name})), {id: null, name: 'No cohort'}];
  return groups
    .map(g => {
      const students = data.students.filter(s => !s.isExample && s.cohortId === g.id);
      const everIn = all.filter(c => c.cohortId === g.id);
      const left = everIn.filter(c => c.end != null).length;
      const activeWeek = new Set(log.filter(a => a.at > now - 7 * DAY && students.some(s => s.id === a.studentId)).map(a => a.studentId)).size;
      const progress = students.length && total ? Math.round((students.reduce((a, s) => a + learnedCount(data, s), 0) / (students.length * total)) * 100) : 0;
      const monthly = all.filter(c => c.cohortId === g.id && activeAt(c, now)).reduce((a, c) => a + revenueIn(c, monthStart(now), now).earned, 0);
      return {id: g.id ?? 'none', name: g.name, students: students.length, activeWeek, progress, kept: everIn.length ? Math.round(((everIn.length - left) / everIn.length) * 100) : 100, monthly: Math.round(monthly)};
    })
    .filter(g => g.students > 0);
}
