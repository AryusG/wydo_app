import {
  RETAINED_IS_MIN_OF_START_AND_END,
  SKIP_DAYS_WITHOUT_VISITORS,
  SKOOL_RULES,
  isPayerForArpu,
  mrrRetentionRate,
  smoothChurn,
  snapshotMoment,
} from './config';
import type {Member, SkoolData, Source} from './model';

/**
 * Skool's dashboard numbers, computed from SkoolData. Letters in comments are
 * the confidence labels from Verdy's spec: (A) documented by Skool,
 * (B) observed, (C) inferred. Every C rule lives in ./config.
 */

export const DAY = 864e5;

/* ---------- Months and days (C: UTC by default, see SKOOL_RULES.timezone) ---------- */

export type MonthSpan = {start: number; end: number; label: string; long: string};

export function monthStart(ms: number, back = 0): number {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1);
}

function span(start: number): MonthSpan {
  const d = new Date(start);
  const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  return {
    start,
    end,
    label: d.toLocaleDateString('en-GB', {month: 'short', timeZone: 'UTC'}).toUpperCase(),
    long: d.toLocaleDateString('en-GB', {month: 'short', year: 'numeric', timeZone: 'UTC'}).toUpperCase(),
  };
}

/** Months oldest first. `count` months ending with this month, or with last month when `isCompletedOnly`. */
export function monthsBack(now: number, count: number, isCompletedOnly: boolean): MonthSpan[] {
  const last = isCompletedOnly ? 1 : 0;
  return Array.from({length: count}, (_, k) => span(monthStart(now, last + count - 1 - k)));
}

export function dayStart(ms: number): number {
  return Math.floor(ms / DAY) * DAY;
}

/* ---------- MRR per member ---------- */

/** A member's monthly-normalised MRR at one moment. Trials have no segment, so they add nothing. */
export function mrrAt(m: Member, t: number): number {
  const seg = m.segments.find(s => s.from <= t && (s.to == null || s.to > t));
  return seg?.mrr ?? 0;
}

const isApproved = (m: Member, t: number) => m.approvedAt != null && m.approvedAt <= t;

/** One number per member per month: their MRR for that month (spec "Monthly snapshot"). */
export function snapshot(d: SkoolData, months: MonthSpan[], now: number): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const m of d.members) {
    out.set(
      m.id,
      months.map(mo => (mo.start > now ? 0 : mrrAt(m, snapshotMoment(mo.start, mo.end, now)))),
    );
  }
  return out;
}

/* ---------- Headline tiles ---------- */

/** (A) Approved members right now: trials and cancelled-with-time-left count, pending don't. */
export function membersNow(d: SkoolData, now: number): number {
  return d.members.filter(m => isApproved(m, now) && m.joinedAt <= now && (m.leftAt == null || m.leftAt > now)).length;
}

/** (A) MRR right now: annual counts price ÷ 12 (B), trials and one-time payments don't (C), failing payments in retry do. */
export function mrrNow(d: SkoolData, now: number): number {
  return round2(d.members.reduce((a, m) => a + mrrAt(m, now), 0));
}

/**
 * (A) Headline conversion: the average of each completed day's
 * joins ÷ unique non-member About page visitors, over the last 30 completed days.
 */
export function headlineConversion(d: SkoolData, now: number): number | null {
  const today = dayStart(now);
  const rates: number[] = [];
  for (let i = 30; i >= 1; i--) {
    const from = today - i * DAY;
    const to = from + DAY;
    const visitors = new Set(d.visits.filter(v => v.at >= from && v.at < to).map(v => v.visitorId)).size;
    const joins = d.members.filter(m => m.approvedAt != null && m.joinedAt >= from && m.joinedAt < to).length;
    if (visitors === 0) {
      if (!SKIP_DAYS_WITHOUT_VISITORS) rates.push(0);
      continue;
    }
    rates.push(joins / visitors);
  }
  return rates.length ? rates.reduce((a, r) => a + r, 0) / rates.length : null;
}

/** (A) Retention card: of the MRR active at the start of last month, the share still active at its end. */
export function retentionCard(d: SkoolData, now: number): number | null {
  const s = monthStart(now, 1);
  const e = monthStart(now);
  let start = 0;
  let kept = 0;
  for (const m of d.members) {
    const a = mrrAt(m, s);
    if (a <= 0) continue;
    const b = mrrAt(m, e - 1);
    start += a;
    kept += RETAINED_IS_MIN_OF_START_AND_END ? Math.min(a, b) : b > 0 ? a : 0;
  }
  return start > 0 ? kept / start : null;
}

/** (B) Members who opened the group in the last 30 days ÷ members. Admins left out by default (unverified). */
export function engagementPct(d: SkoolData, now: number): number | null {
  const members = d.members.filter(
    m => isApproved(m, now) && (m.leftAt == null || m.leftAt > now) && (SKOOL_RULES.engagementIncludesAdmins || !m.isAdmin),
  );
  if (!members.length) return null;
  const seen = new Set(d.pageViews.filter(v => v.at > now - 30 * DAY && v.at <= now).map(v => v.memberId));
  return members.filter(m => seen.has(m.id)).length / members.length;
}

/* ---------- Members ---------- */

/** (A) Each month: New, Existing, Churned, and Total = New + Existing − Churned. Current month included. */
export function monthlyMembers(d: SkoolData, now: number, count = 12) {
  const people = d.members.filter(m => m.approvedAt != null);
  return monthsBack(now, count, false).map(mo => {
    const isNew = (m: Member) => m.joinedAt >= mo.start && m.joinedAt < mo.end;
    const neu = people.filter(isNew).length;
    const existing = people.filter(m => m.joinedAt < mo.start && (m.leftAt == null || m.leftAt >= mo.start)).length;
    const churned = people.filter(m => m.leftAt != null && m.leftAt >= mo.start && m.leftAt < mo.end && m.leftAt <= now).length;
    return {...mo, new: neu, existing, churned, total: neu + existing - churned};
  });
}

/** About page: unique non-member visitors and joins each day over the last 30 completed days. */
export function aboutPageDaily(d: SkoolData, now: number) {
  const today = dayStart(now);
  return Array.from({length: 30}, (_, k) => {
    const from = today - (30 - k) * DAY;
    const to = from + DAY;
    const visitors = new Set(d.visits.filter(v => v.at >= from && v.at < to).map(v => v.visitorId)).size;
    const joins = d.members.filter(m => m.approvedAt != null && m.joinedAt >= from && m.joinedAt < to).length;
    return {
      label: new Date(from).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'}),
      visitors,
      joins,
      conversion: visitors ? joins / visitors : null,
    };
  });
}

/** (A) Trials each month: starts, and of the trials that finished, the share that converted. Current month included. */
export function monthlyTrials(d: SkoolData, now: number, count = 12) {
  return monthsBack(now, count, false).map(mo => {
    const starts = d.members.filter(m => m.trialStart != null && m.trialStart >= mo.start && m.trialStart < mo.end).length;
    const finished = d.members.filter(m => m.trialEnd != null && m.trialEnd >= mo.start && m.trialEnd < mo.end && m.trialEnd <= now);
    // A trial whose first payment is failing still counts as converted while it's in retry.
    const converted = finished.filter(m => m.segments.some(s => s.mrr > 0 && s.from >= (m.trialEnd ?? 0) - DAY)).length;
    return {...mo, starts, finished: finished.length, converted, rate: finished.length ? converted / finished.length : null};
  });
}

/* ---------- MRR movements ---------- */

export type Movement = {new: number; existing: number; upgrade: number; reactivation: number; downgrade: number; churn: number};

/** (A) Classify one user's change from last month's MRR to this month's. */
export function classify(prev: number, cur: number, wasEverPaid: boolean): Movement {
  const out: Movement = {new: 0, existing: 0, upgrade: 0, reactivation: 0, downgrade: 0, churn: 0};
  if (cur > 0 && !wasEverPaid) out.new = cur;
  else if (cur > 0 && prev <= 0) out.reactivation = cur;
  else if (cur > 0 && prev > 0) {
    out.existing = Math.min(prev, cur);
    out.upgrade = Math.max(0, cur - prev);
    out.downgrade = Math.max(0, prev - cur);
  } else if (cur <= 0 && prev > 0) out.churn = prev;
  return out;
}

/** All months from the first join to now, so every movement knows the member's history. */
function history(d: SkoolData, now: number): MonthSpan[] {
  const first = Math.min(now, ...d.members.map(m => m.joinedAt));
  const count = Math.round((monthStart(now) - monthStart(first)) / (30.44 * DAY)) + 2;
  return monthsBack(now, count, false);
}

/** Each month's totals: MRR, paying users and the six movement types. */
function mrrHistory(d: SkoolData, now: number) {
  const months = history(d, now);
  const snap = snapshot(d, months, now);
  return months.map((mo, i) => {
    const total: Movement = {new: 0, existing: 0, upgrade: 0, reactivation: 0, downgrade: 0, churn: 0};
    let mrr = 0;
    let start = 0;
    let payers = 0;
    for (const values of snap.values()) {
      const cur = values[i];
      const prev = i > 0 ? values[i - 1] : 0;
      const wasEverPaid = values.slice(0, i).some(v => v > 0);
      const m = classify(prev, cur, wasEverPaid);
      for (const k of Object.keys(total) as (keyof Movement)[]) total[k] += m[k];
      mrr += cur;
      start += prev;
      if (isPayerForArpu(cur)) payers += 1;
    }
    return {...mo, mrr: round2(mrr), start: round2(start), payers, ...roundAll(total)};
  });
}

/** (A) Monthly MRR: completed months only. Churn and downgrade are shown below zero. */
export function monthlyMrr(d: SkoolData, now: number, count = 12) {
  const done = mrrHistory(d, now).filter(m => m.end <= now);
  return done.slice(-count).map(m => ({
    ...m,
    net: round2(m.new + m.upgrade + m.reactivation - m.downgrade - m.churn),
  }));
}

/** Monthly MRR Retention: churn, reactivation, upgrade, downgrade and the rate (C: formula in config). */
export function monthlyMrrRetention(d: SkoolData, now: number, count = 12) {
  return monthlyMrr(d, now, count).map(m => ({...m, rate: mrrRetentionRate(m)}));
}

/** (A) Unit economics: ARPU and projected LTV for each completed month. */
export function unitEconomics(d: SkoolData, now: number, count = 12) {
  const done = mrrHistory(d, now).filter(m => m.end <= now);
  const firstPaid = done.findIndex(m => m.mrr > 0);
  const churns: number[] = [];
  const rows = done.map((m, i) => {
    const arpu = m.payers ? m.mrr / m.payers : null;
    const rate = mrrRetentionRate(m);
    if (rate != null) churns.push(1 - rate);
    const isFirst = i === firstPaid || firstPaid < 0 || i < firstPaid;
    const ltv = isFirst || arpu == null || rate == null ? null : projectedLtv(arpu, smoothChurn(churns));
    return {...m, arpu: arpu == null ? null : round2(arpu), churnRate: rate == null ? null : 1 - rate, ltv};
  });
  return rows.slice(-count);
}

/** (A) LTV = ARPU ÷ churn, capped at 60 × ARPU. */
export function projectedLtv(arpu: number, churn: number): number {
  const cap = SKOOL_RULES.ltvCapMultiple * arpu;
  if (churn <= 0) return round2(cap);
  return round2(Math.min(arpu / churn, cap));
}

/** (B) A member profile's LTV is money actually paid, not the dashboard projection. C: refunds and lost disputes are taken off. */
export function memberLifetimePaid(d: SkoolData, memberId: string, now: number): number {
  return round2(
    d.payments
      .filter(p => p.memberId === memberId && p.chargedAt <= now)
      .reduce((a, p) => a + p.gross - (p.refund ?? 0) - (p.dispute ?? 0), 0),
  );
}

/* ---------- Cashflow ---------- */

/** (A) Cash by when it moved. Annual and one-time in full in the charge month. Current month included. */
export function monthlyCashflow(d: SkoolData, now: number, count = 12) {
  return monthsBack(now, count, false).map(mo => {
    const inMonth = (t?: number) => t != null && t >= mo.start && t < mo.end && t <= now;
    let oneTime = 0, annual = 0, monthly = 0, affiliates = 0, fees = 0, refunds = 0, disputes = 0;
    for (const p of d.payments) {
      if (inMonth(p.chargedAt)) {
        if (p.type === 'one_time') oneTime += p.gross;
        if (p.type === 'annual') annual += p.gross;
        if (p.type === 'monthly') monthly += p.gross;
        fees += p.fee;
        if (p.growthBoost && SKOOL_RULES.growthBoostLine === 'fees') fees += p.growthBoost;
      }
      if (inMonth(p.affiliatePaidAt)) affiliates += p.affiliateCommission ?? 0;
      if (p.growthBoost && SKOOL_RULES.growthBoostLine === 'affiliates' && inMonth(p.chargedAt)) affiliates += p.growthBoost;
      if (inMonth(p.refundedAt)) refunds += p.refund ?? 0;
      if (inMonth(p.disputeSettledAt)) disputes += p.dispute ?? 0;
    }
    const net = oneTime + annual + monthly - affiliates - fees - refunds - disputes;
    return {...mo, ...roundAll({oneTime, annual, monthly, affiliates, fees, refunds, disputes, net})};
  });
}

/* ---------- Engagement ---------- */

/** Members with a page view in the window ending each day, over the last 30 days. */
export function activeMembers(d: SkoolData, windowDays: 1 | 7 | 30, now: number) {
  const today = dayStart(now);
  return Array.from({length: 30}, (_, i) => {
    const end = today + DAY - (29 - i) * DAY;
    const people = new Set(d.pageViews.filter(v => v.at >= end - windowDays * DAY && v.at < end).map(v => v.memberId));
    return {label: new Date(end - DAY).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', timeZone: 'UTC'}), value: people.size};
  });
}

/** Likes, posts, comments and poll votes per UTC day, with a 0–4 shade (C: thresholds in config). */
export function dailyActivity(d: SkoolData, now: number, weeks = 52) {
  const today = dayStart(now);
  const first = today - (weeks * 7 - 1) * DAY;
  const counts = new Map<number, number>();
  for (const a of d.activity) {
    if (a.at < first || a.at > now) continue;
    const k = dayStart(a.at);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return Array.from({length: weeks * 7}, (_, i) => {
    const day = first + i * DAY;
    const count = counts.get(day) ?? 0;
    const level = SKOOL_RULES.activityThresholds.filter(t => count >= t).length;
    return {day, count, level};
  });
}

/* ---------- Cohorts ---------- */

export type CohortTable = {
  rows: {label: string; value: number; cells: (number | null)[]}[];
  average: (number | null)[];
  benchmark: number[];
};

const COHORT_COLUMNS = 11;

/** (A) Engagement cohorts: by join month, the share active (any page view) in each later month. Completed months only. */
export function engagementCohorts(d: SkoolData, now: number, count = 12): CohortTable {
  const months = monthsBack(now, count, true);
  const people = d.members.filter(m => m.approvedAt != null);
  const rows = months
    .map(mo => {
      const group = people.filter(m => m.joinedAt >= mo.start && m.joinedAt < mo.end);
      const cells = Array.from({length: COHORT_COLUMNS}, (_, k) => {
        const later = span(monthStart(mo.start, -(k + 1)));
        if (later.end > now || group.length === 0) return null;
        const seen = new Set(d.pageViews.filter(v => v.at >= later.start && v.at < later.end).map(v => v.memberId));
        return Math.min(1, group.filter(m => seen.has(m.id)).length / group.length);
      });
      return {label: mo.long, value: group.length, cells};
    })
    .filter(r => r.value > 0);
  return {rows, average: weighted(rows), benchmark: SKOOL_RULES.cohortBenchmarks.engagement};
}

/** (A) MRR retention cohorts: by first-paid month, cohort MRR in each later month ÷ its first-month MRR. Can pass 100%. */
export function mrrCohorts(d: SkoolData, now: number, count = 12): CohortTable {
  const all = history(d, now);
  const snap = snapshot(d, all, now);
  const months = monthsBack(now, count, true);
  const indexOf = (start: number) => all.findIndex(m => m.start === start);
  const firstPaid = new Map<string, number>();
  for (const [id, values] of snap) {
    const i = values.findIndex(v => v > 0);
    if (i >= 0) firstPaid.set(id, all[i].start);
  }
  const rows = months
    .map(mo => {
      const ids = [...firstPaid].filter(([, s]) => s === mo.start).map(([id]) => id);
      const at = (i: number) => ids.reduce((a, id) => a + (snap.get(id)?.[i] ?? 0), 0);
      const i0 = indexOf(mo.start);
      const value = at(i0);
      const cells = Array.from({length: COHORT_COLUMNS}, (_, k) => {
        const later = span(monthStart(mo.start, -(k + 1)));
        if (later.end > now || value <= 0) return null;
        return at(i0 + k + 1) / value;
      });
      return {label: mo.long, value: round2(value), cells};
    })
    .filter(r => r.value > 0);
  return {rows, average: weighted(rows), benchmark: SKOOL_RULES.cohortBenchmarks.mrr};
}

/** The WEIGHTED AVG row: each column's cells weighted by their row's starting value. */
function weighted(rows: CohortTable['rows']): (number | null)[] {
  return Array.from({length: COHORT_COLUMNS}, (_, k) => {
    const counted = rows.filter(r => r.cells[k] != null);
    const base = counted.reduce((a, r) => a + r.value, 0);
    return base ? counted.reduce((a, r) => a + (r.cells[k] ?? 0) * r.value, 0) / base : null;
  });
}

/* ---------- Growth ---------- */

export const SOURCES: Source[] = ['Direct', 'Invite', 'Affiliate', 'Skool network', 'Instagram', 'YouTube', 'Google'];

/** (A/B) Last N days: visitors (once per source), signups, conversion and new MRR, each by source. */
export function growth(d: SkoolData, now: number, days = 30) {
  const from = now - days * DAY;
  const bySource = SOURCES.map(source => {
    const visitors = new Set(d.visits.filter(v => v.source === source && v.at > from && v.at <= now).map(v => v.visitorId)).size;
    const joined = d.members.filter(m => m.source === source && m.approvedAt != null && m.joinedAt > from && m.joinedAt <= now);
    const newMrr = joined.reduce((a, m) => a + (m.segments[0] && m.segments[0].from <= now ? m.segments[0].mrr : 0), 0);
    return {source, visitors, signups: joined.length, conversion: visitors ? joined.length / visitors : null, newMrr: round2(newMrr)};
  }).filter(s => s.visitors > 0 || s.signups > 0);
  const visitors = bySource.reduce((a, s) => a + s.visitors, 0);
  const signups = bySource.reduce((a, s) => a + s.signups, 0);
  return {
    visitors,
    signups,
    conversion: visitors ? signups / visitors : null,
    newMrr: round2(bySource.reduce((a, s) => a + s.newMrr, 0)),
    bySource,
  };
}

/**
 * (A/B) Last-touch attribution: the most recent touch inside its source's
 * window before joining (14 days for Skool network and Affiliates, 90 for the
 * rest). With no touch in range, Direct. Locked at join.
 */
export function attribute(touches: {at: number; source: Source}[], joinedAt: number): Source {
  const inWindow = touches
    .filter(t => t.at <= joinedAt && joinedAt - t.at <= (SKOOL_RULES.attributionDays[t.source] ?? SKOOL_RULES.attributionDays.default) * DAY)
    .sort((a, b) => b.at - a.at);
  return inWindow[0]?.source ?? 'Direct';
}

/* ---------- helpers ---------- */

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function roundAll<T extends Record<string, number>>(o: T): T {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round2(v)])) as T;
}
