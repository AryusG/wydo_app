import {EXTRAS, PLANS} from '../payments/catalog';
import type {AppData, Student} from './types';

/**
 * Selling WYDO: the plans a sales rep can put a family on, the paid extras
 * (1:1 calls, video reviews), and a record of who was enrolled how.
 * Payments run through Stripe Checkout in test mode (see src/payments/).
 * Nothing here sends email yet.
 */

/** A plan: an optional one-off payment up front, then an optional monthly subscription. */
export type Plan = {
  id: string;
  name: string;
  summary: string;
  /** Paid once at the start, in whole pounds. 0: nothing up front. */
  upfront: number;
  /** How many months the up-front payment covers before the subscription starts. */
  upfrontMonths: number;
  /** Monthly price after that, in whole pounds. null: no subscription, access ends. */
  monthly: number | null;
  /** Free 1:1 starter sessions that come with the plan. */
  freeSessions: number;
  isOn: boolean;
};

/** Something extra a student or parent can buy, priced plainly. */
export type Extra = {
  id: string;
  kind: 'session' | 'review';
  name: string;
  /** Session length, or the longest video a review covers. */
  minutes: number;
  price: number;
};

export type Enrolment = {
  id: string;
  studentId: string;
  planId: string;
  /** How the rep closed it: emailed an invite, sent a checkout link, or took the card on the call. */
  method: 'invite' | 'checkout' | 'phone';
  status: 'waiting' | 'paid';
  /** Who the email or link went to. */
  sentTo: string;
  createdAt: number;
  paidAt?: number;
  /** Last time the invite or checkout link was sent again from the student's profile. */
  resentAt?: number;
  /** Set when the admin stopped the subscription. Access stays until the paid time runs out. */
  cancelledAt?: number;
};

export type Purchase = {id: string; studentId: string; extraId: string; price: number; isFree: boolean; createdAt: number};

export type Sales = {
  plans: Plan[];
  extras: Extra[];
  /** Passing a stage earns a free video review. A reward, not a currency. */
  hasStageReward: boolean;
  enrolments: Enrolment[];
  purchases: Purchase[];
};

export const COHORT_SIZE = 8;
export const CHECKOUT_URL = 'https://app.wydo.uk/checkout';

export const defaultSales: Sales = {
  // Same prices Stripe charges (src/payments/catalog.ts).
  plans: PLANS.map(p => ({...p, isOn: true})),
  extras: EXTRAS.map(e => ({...e})),
  hasStageReward: true,
  enrolments: [],
  purchases: [],
};

/** Saved data from before sales existed has none: fall back to the defaults. */
export function salesOf(data: AppData): Sales {
  return data.sales ?? defaultSales;
}

/** For use inside update(): makes sure the draft has sales before changing it. */
export function draftSales(draft: AppData): Sales {
  if (!draft.sales) draft.sales = structuredClone(defaultSales);
  return draft.sales;
}

export const pounds = (n: number) => n.toLocaleString('en-GB', {style: 'currency', currency: 'GBP', maximumFractionDigits: n % 1 ? 2 : 0});

/** "£450 today, then £39/month from month 4", in plain words. */
export function planPriceText(p: Plan): string {
  if (p.upfront > 0 && p.monthly != null) return `${pounds(p.upfront)} today, then ${pounds(p.monthly)}/month from month ${p.upfrontMonths + 1}`;
  if (p.upfront > 0) return `${pounds(p.upfront)} once, ${p.upfrontMonths} months of access`;
  if (p.monthly != null) return `${pounds(p.monthly)}/month`;
  return 'Free';
}

/** What is charged right now when a family joins. */
export function dueToday(p: Plan): number {
  return p.upfront > 0 ? p.upfront : p.monthly ?? 0;
}

export function extraText(e: Extra): string {
  return e.kind === 'session' ? `${e.name}, ${e.minutes} min` : `${e.name}, up to ${e.minutes} min`;
}

export function planOf(data: AppData, studentId: string): Plan | undefined {
  const sales = salesOf(data);
  const enrolment = [...sales.enrolments].reverse().find(e => e.studentId === studentId);
  return sales.plans.find(p => p.id === enrolment?.planId);
}

/** Free things a student has left: starter sessions from their plan, and reviews earned by passing stages. */
export function freebies(data: AppData, student: Student): {sessions: number; reviews: number} {
  const sales = salesOf(data);
  const plan = planOf(data, student.id);
  const used = sales.purchases.filter(p => p.studentId === student.id && p.isFree);
  const kindOf = (id: string) => sales.extras.find(e => e.id === id)?.kind;
  const usedSessions = used.filter(p => kindOf(p.extraId) === 'session').length;
  const usedReviews = used.filter(p => kindOf(p.extraId) === 'review').length;
  const earned = sales.hasStageReward ? student.stageIndex : 0;
  return {sessions: Math.max(0, (plan?.freeSessions ?? 0) - usedSessions), reviews: Math.max(0, earned - usedReviews)};
}

/** Age this year from a birth year, or null. */
export function ageFrom(birthYear?: number): number | null {
  return birthYear ? new Date().getFullYear() - birthYear : null;
}

export function timeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return ['Europe/London', 'Asia/Hong_Kong', 'Australia/Sydney', 'America/New_York'];
  }
}

export function localTimeIn(zone: string): string {
  try {
    return new Date().toLocaleTimeString('en-GB', {timeZone: zone, hour: '2-digit', minute: '2-digit'});
  } catch {
    return '';
  }
}

/** The student's current enrolment: the latest one. */
export function enrolmentOf(data: AppData, studentId: string): Enrolment | undefined {
  return [...salesOf(data).enrolments].reverse().find(e => e.studentId === studentId);
}

/** When the next monthly payment is due, or null when nothing more is due. */
export function nextPaymentAt(plan: Plan, enrolment: Enrolment, now = Date.now()): number | null {
  if (enrolment.status !== 'paid' || enrolment.cancelledAt || plan.monthly == null) return null;
  const start = new Date(enrolment.paidAt ?? enrolment.createdAt);
  const next = new Date(start);
  next.setMonth(start.getMonth() + (plan.upfront > 0 ? plan.upfrontMonths : 1));
  while (next.getTime() < now) next.setMonth(next.getMonth() + 1);
  return next.getTime();
}
