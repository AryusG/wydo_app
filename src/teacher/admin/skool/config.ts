/**
 * Every rule here is one Skool has not published exactly (a "C" or
 * unverified item in Verdy's spec). Each sits in one named place so it can be
 * changed without touching the metric code. None of these is confirmed Skool
 * behaviour.
 */

export type FeePlan = 'pro' | 'hobby';

export const SKOOL_RULES = {
  /** C: month and day boundaries. Daily activity is documented in UTC; dashboard months are not. */
  timezone: 'UTC' as const,
  /** Unverified: how long a failing payment stays in retry (the member stays in MRR meanwhile). */
  paymentRetryDays: 14,
  /** A: Skool's analytics article describes 7-day trials. */
  trialDays: 7,
  /** A: 2.9% + 30 on Pro, 10% + 30 on Hobby. B: Pro is 3.9% + 30 above 900. */
  fees: {
    pro: {rate: 0.029, fixed: 0.3, highRate: 0.039, highAbove: 900},
    hobby: {rate: 0.1, fixed: 0.3, highRate: 0.1, highAbove: Infinity},
  } satisfies Record<FeePlan, {rate: number; fixed: number; highRate: number; highAbove: number}>,
  feePlan: 'pro' as FeePlan,
  /** A: projected LTV is capped at 60 × ARPU. */
  ltvCapMultiple: 60,
  /** Unverified: whether owners and admins count in Engagement %. Default: left out. */
  engagementIncludesAdmins: false,
  /** C: how many actions in a day make each heat-map shade (1 = lightest). */
  activityThresholds: [1, 3, 6, 10] as const,
  /** Unknown: which Cashflow line the Growth Boost / Skool Network cut sits in. Default: Fees. */
  growthBoostLine: 'fees' as 'fees' | 'affiliates',
  /** A/B: last-touch attribution windows, in days. */
  attributionDays: {default: 90, 'Skool network': 14, Affiliate: 14} as Record<string, number>,
  /**
   * Unverified: Skool's own average for each month of a cohort, which it uses
   * to colour cells. This app has no cross-platform data, so the table is
   * empty and cells are shaded by their own value instead. Never fill this
   * with made-up Skool numbers.
   */
  cohortBenchmarks: {engagement: [] as number[], mrr: [] as number[]},
};

/**
 * C (unverified): Skool smooths churn before projecting LTV but does not say
 * how. Until that's known this returns the current month's churn, floored at 0.
 */
export function smoothChurn(churnByMonth: number[]): number {
  const current = churnByMonth[churnByMonth.length - 1] ?? 0;
  return Math.max(0, current);
}

/**
 * C (inferred): Skool's wording for the Monthly MRR Retention rate doesn't
 * reconcile with the Retention card. This default is
 * (starting MRR − churn − downgrade + upgrade + reactivation) ÷ starting MRR,
 * floored at 0%.
 */
export function mrrRetentionRate(m: {start: number; churn: number; downgrade: number; upgrade: number; reactivation: number}): number | null {
  if (m.start <= 0) return null;
  return Math.max(0, (m.start - m.churn - m.downgrade + m.upgrade + m.reactivation) / m.start);
}

/**
 * C (unverified): who counts as a paying user for ARPU. Skool doesn't say how
 * annual payers are treated in the months after their charge. Default: anyone
 * with MRR above 0 that month, so annual payers count every month they add
 * price ÷ 12 to MRR.
 */
export function isPayerForArpu(monthMrr: number): boolean {
  return monthMrr > 0;
}

/**
 * C: which subscription state counts for a month. Skool doesn't say how
 * mid-month changes are snapshotted. Default: the state at the end of the
 * month (for the current, unfinished month: right now).
 */
export function snapshotMoment(_monthStart: number, monthEnd: number, now: number): number {
  return Math.min(monthEnd, now) - 1;
}

/**
 * Unknown: what Growth "New MRR" includes. Default: only brand-new paid
 * subscriptions from members who joined in the period (no trials still
 * running, no upgrades, no reactivations, no one-time payments, no refunds
 * netted off).
 */
export const GROWTH_NEW_MRR_RULE = 'brand-new paid subscriptions only' as const;

/**
 * C: the headline Conversion Rate averages each day's joins ÷ unique
 * non-member visitors. Skool doesn't say what happens on a day with no
 * visitors. Default: those days are left out of the average.
 */
export const SKIP_DAYS_WITHOUT_VISITORS = true;

/**
 * C: the Retention card divides MRR still active at the end of last month by
 * MRR at its start. For someone who downgraded, this counts the lower amount
 * as retained (min of start and end).
 */
export const RETAINED_IS_MIN_OF_START_AND_END = true;

/** Transaction fee on one charge. */
export function feeFor(amount: number, plan: FeePlan = SKOOL_RULES.feePlan): number {
  const f = SKOOL_RULES.fees[plan];
  const rate = amount > f.highAbove ? f.highRate : f.rate;
  return Math.round((amount * rate + f.fixed) * 100) / 100;
}
