/**
 * The records the Skool-style dashboard is computed from, following Verdy's
 * spec ("Data you must store"). Today the app fills these with example data;
 * Stripe and site analytics replace that later.
 */

export type Billing = 'monthly' | 'annual' | 'one_time';
export type MemberStatus = 'trialing' | 'active' | 'cancelling' | 'past_due' | 'ended';
export type Source = 'Direct' | 'Invite' | 'Affiliate' | 'Skool network' | 'Instagram' | 'YouTube' | 'Google';

/**
 * A stretch of time a member's subscription sat at one monthly-normalised
 * amount. An upgrade or downgrade ends one segment and starts the next.
 * `to` is when paid access ends (a cancelled member keeps it until then).
 */
export type Segment = {from: number; to: number | null; mrr: number};

/** One member of the group: only their most recent membership period. */
export type Member = {
  id: string;
  name: string;
  /** When they joined this membership period. */
  joinedAt: number;
  /** When they were approved. Pending members have none and are never counted. */
  approvedAt: number | null;
  /** When they left (for a paid member who cancelled: when access ran out). */
  leftAt: number | null;
  isAdmin?: boolean;
  tier: string;
  /** The price as charged: per month, per year or once. */
  price: number;
  billing: Billing;
  status: MemberStatus;
  trialStart?: number;
  trialEnd?: number;
  currentPeriodEnd?: number;
  /** First month they paid anything, as a timestamp inside that month. */
  firstPaidAt?: number;
  /** Locked at join, never reassigned. */
  source: Source;
  /** Monthly-normalised MRR over time. Empty for free and one-time members. */
  segments: Segment[];
};

export type PaymentType = 'monthly' | 'annual' | 'one_time';

export type Payment = {
  id: string;
  memberId: string;
  chargedAt: number;
  type: PaymentType;
  gross: number;
  fee: number;
  affiliateCommission?: number;
  affiliatePaidAt?: number;
  refund?: number;
  refundedAt?: number;
  dispute?: number;
  disputeSettledAt?: number;
  /** Growth Boost or Skool Network cut, if any. */
  growthBoost?: number;
};

/** A non-member looking at the About page. The same person can visit from several sources. */
export type Visit = {visitorId: string; at: number; source: Source};
/** A member opening any page of the group. */
export type PageView = {memberId: string; at: number};
export type ActivityKind = 'like' | 'post' | 'comment' | 'poll';
export type ActivityEvent = {memberId: string; at: number; kind: ActivityKind};

export type SkoolData = {
  members: Member[];
  payments: Payment[];
  visits: Visit[];
  pageViews: PageView[];
  activity: ActivityEvent[];
};
