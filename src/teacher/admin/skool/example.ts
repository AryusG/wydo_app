import {salesOf} from '../../../data/sales';
import type {AppData} from '../../../data/types';
import {SKOOL_RULES, feeFor} from './config';
import {DAY, attribute} from './metrics';
import type {ActivityEvent, Member, PageView, Payment, Segment, SkoolData, Source, Visit} from './model';

/**
 * Example records for the dashboard until Stripe and site analytics are
 * connected. The app's real students are kept as current members (with their
 * plan from enrolment). Around them sits a year of made-up history: past
 * members, an annual payer, a trial, upgrades, downgrades, a reactivation,
 * refunds, affiliate payouts and About page visits. Seeded, so the numbers
 * stay the same between visits.
 */

const SEED = 20261220;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SOURCE_MIX: [Source, number][] = [
  ['Direct', 0.34],
  ['Instagram', 0.24],
  ['YouTube', 0.16],
  ['Google', 0.1],
  ['Invite', 0.08],
  ['Affiliate', 0.05],
  ['Skool network', 0.03],
];

function pickSource(r: number): Source {
  let acc = 0;
  for (const [s, w] of SOURCE_MIX) {
    acc += w;
    if (r < acc) return s;
  }
  return 'Direct';
}

/** Affiliate commission, as a share of each charge (example). */
const AFFILIATE_SHARE = 0.3;

export function exampleSkool(app: AppData, now = Date.now()): SkoolData {
  const rand = rng(SEED);
  const members: Member[] = [];
  const sales = salesOf(app);

  // The app's real students: current members on their enrolment plan.
  app.students
    .filter(s => !s.isExample)
    .forEach((s, i) => {
      const enrolment = sales.enrolments.find(e => e.studentId === s.id);
      const plan = sales.plans.find(p => p.id === enrolment?.planId) ?? sales.plans[i % sales.plans.length];
      const joinedAt = Math.min(s.joinedAt ?? now - 20 * DAY, now - DAY);
      const monthlyFrom = plan.upfront > 0 ? joinedAt + plan.upfrontMonths * 30 * DAY : joinedAt;
      const segments: Segment[] = plan.monthly ? [{from: monthlyFrom, to: null, mrr: plan.monthly}] : [];
      members.push({
        id: s.id,
        name: s.name,
        joinedAt,
        approvedAt: joinedAt,
        leftAt: null,
        tier: plan.name,
        price: plan.monthly ?? plan.upfront,
        billing: plan.upfront > 0 && !plan.monthly ? 'one_time' : 'monthly',
        status: 'active',
        source: pickSource(rand()),
        segments,
        ...(plan.upfront > 0 ? {firstPaidAt: joinedAt, oneTime: plan.upfront} : {}),
      } as Member);
    });

  // A year of past and present example members.
  const PRICES = [39, 49, 49, 69];
  for (let i = 0; i < 46; i++) {
    const joinedAt = now - Math.round((15 + rand() * 360) * DAY);
    const price = PRICES[Math.floor(rand() * PRICES.length)];
    const isAnnual = i % 9 === 4;
    const life = Math.round((40 + rand() * 260) * DAY);
    const leftAt = rand() < 0.55 && joinedAt + life < now ? joinedAt + life : null;
    const mrr = isAnnual ? Math.round((price * 10 * 100) / 12) / 100 : price;
    const segments: Segment[] = [{from: joinedAt, to: leftAt, mrr}];
    // Some change plan part-way: an upgrade or a downgrade.
    if (!isAnnual && !leftAt && i % 7 === 2) {
      const change = joinedAt + Math.round((now - joinedAt) * 0.5);
      segments[0].to = change;
      segments.push({from: change, to: null, mrr: price === 69 ? 39 : 69});
    }
    members.push({
      id: `ex${i}`,
      name: `Example member ${i + 1}`,
      joinedAt,
      approvedAt: joinedAt,
      leftAt,
      tier: price === 69 ? 'Premium' : 'Standard',
      price: isAnnual ? price * 10 : price,
      billing: isAnnual ? 'annual' : 'monthly',
      status: leftAt ? 'ended' : 'active',
      source: pickSource(rand()),
      firstPaidAt: joinedAt,
      segments,
    });
  }

  // One who left and came back (stays in their first-paid cohort), one cancelling with time left,
  // one whose card is failing (still in MRR while in retry), one trial running now and one pending request.
  const back = now - 210 * DAY;
  members.push({
    id: 'ex-back', name: 'Example returner', joinedAt: back, approvedAt: back, leftAt: null, tier: 'Standard', price: 49, billing: 'monthly',
    status: 'active', source: 'Instagram', firstPaidAt: back,
    segments: [{from: back, to: back + 70 * DAY, mrr: 49}, {from: back + 130 * DAY, to: null, mrr: 49}],
  });
  members.push({
    id: 'ex-cancel', name: 'Example cancelling', joinedAt: now - 95 * DAY, approvedAt: now - 95 * DAY, leftAt: now + 12 * DAY,
    tier: 'Standard', price: 49, billing: 'monthly', status: 'cancelling', currentPeriodEnd: now + 12 * DAY, source: 'YouTube',
    segments: [{from: now - 95 * DAY, to: now + 12 * DAY, mrr: 49}],
  });
  members.push({
    id: 'ex-failing', name: 'Example failing card', joinedAt: now - 64 * DAY, approvedAt: now - 64 * DAY, leftAt: null,
    tier: 'Standard', price: 39, billing: 'monthly', status: 'past_due', currentPeriodEnd: now + SKOOL_RULES.paymentRetryDays * DAY, source: 'Google',
    segments: [{from: now - 64 * DAY, to: null, mrr: 39}],
  });
  const trialStart = now - 3 * DAY;
  members.push({
    id: 'ex-trial', name: 'Example trial', joinedAt: trialStart, approvedAt: trialStart, leftAt: null, tier: 'Standard', price: 49,
    billing: 'monthly', status: 'trialing', trialStart, trialEnd: trialStart + SKOOL_RULES.trialDays * DAY, source: 'Instagram', segments: [],
  });
  members.push({
    id: 'ex-pending', name: 'Example pending', joinedAt: now - DAY, approvedAt: null, leftAt: null, tier: 'Standard', price: 49,
    billing: 'monthly', status: 'trialing', source: 'Direct', segments: [],
  });
  // Finished trials over the year: most converted, some didn't.
  for (let i = 0; i < 10; i++) {
    const start = now - Math.round((20 + i * 33) * DAY);
    const end = start + SKOOL_RULES.trialDays * DAY;
    const isConverted = i % 3 !== 1;
    const left = isConverted ? (i % 4 === 0 ? end + 80 * DAY : null) : end;
    members.push({
      id: `ex-tr${i}`, name: `Example trial ${i + 1}`, joinedAt: start, approvedAt: start, leftAt: left && left < now ? left : null,
      tier: 'Standard', price: 49, billing: 'monthly', status: isConverted ? 'active' : 'ended', trialStart: start, trialEnd: end,
      source: pickSource(rand()), firstPaidAt: isConverted ? end : undefined,
      segments: isConverted ? [{from: end, to: left && left < now ? left : null, mrr: 49}] : [],
    });
  }

  // Payments from each member's segments, plus the challenge's one-off payments.
  const payments: Payment[] = [];
  let n = 0;
  for (const m of members) {
    const oneTime = (m as Member & {oneTime?: number}).oneTime;
    if (oneTime) payments.push(charge(m, m.joinedAt, 'one_time', oneTime));
    for (const seg of m.segments) {
      const end = Math.min(seg.to ?? now, now);
      const step = m.billing === 'annual' ? 365 * DAY : 30.44 * DAY;
      for (let t = seg.from; t < end; t += step) {
        const amount = m.billing === 'annual' ? m.price : seg.mrr;
        payments.push(charge(m, t, m.billing === 'annual' ? 'annual' : 'monthly', amount));
      }
    }
  }
  // A couple of refunds and one dispute.
  payments.filter((_, i) => i % 41 === 7).forEach(p => {
    p.refund = p.gross;
    p.refundedAt = Math.min(now, p.chargedAt + 4 * DAY);
  });
  const disputed = payments.find((_, i) => i % 97 === 50);
  if (disputed) {
    disputed.dispute = disputed.gross;
    disputed.disputeSettledAt = Math.min(now, disputed.chargedAt + 30 * DAY);
  }

  function charge(m: Member, t: number, type: Payment['type'], gross: number): Payment {
    const p: Payment = {id: `pay${n++}`, memberId: m.id, chargedAt: t, type, gross, fee: feeFor(gross)};
    if (m.source === 'Affiliate') {
      p.affiliateCommission = Math.round(gross * AFFILIATE_SHARE * 100) / 100;
      p.affiliatePaidAt = t + 30 * DAY < now ? t + 30 * DAY : undefined;
    }
    return p;
  }

  // About page visits: background traffic each day, plus the touches that led to each join.
  const visits: Visit[] = [];
  let v = 0;
  for (let k = 0; k < 400; k++) {
    const day = now - k * DAY;
    const count = Math.round(1 + rand() * 4 + (k < 30 ? 1 : 0));
    for (let j = 0; j < count; j++) visits.push({visitorId: `v${v++}`, at: day - rand() * DAY, source: pickSource(rand())});
  }
  for (const m of members) {
    const touch = {visitorId: `pre-${m.id}`, at: m.joinedAt - rand() * 3 * DAY, source: m.source};
    visits.push(touch);
    // Source locks at join: re-derive it from the touches, last touch wins.
    m.source = attribute([{at: touch.at, source: touch.source}], m.joinedAt);
  }

  // Page views: each member opens the group most months they're in it.
  const pageViews: PageView[] = [];
  const activity: ActivityEvent[] = [];
  const kinds: ActivityEvent['kind'][] = ['like', 'like', 'like', 'comment', 'post', 'poll'];
  for (const m of members) {
    if (m.approvedAt == null) continue;
    const until = Math.min(m.leftAt ?? now, now);
    const keen = 0.3 + rand() * 0.6;
    for (let t = m.joinedAt; t < until; t += DAY) {
      if (rand() < keen * 0.35) pageViews.push({memberId: m.id, at: t + rand() * 0.9 * DAY});
      if (t > now - 370 * DAY && rand() < keen * 0.12) activity.push({memberId: m.id, at: t + rand() * 0.9 * DAY, kind: kinds[Math.floor(rand() * kinds.length)]});
    }
  }
  // The app's own records count too.
  for (const a of app.activity) pageViews.push({memberId: a.studentId, at: a.at});
  for (const p of app.posts) {
    activity.push({memberId: p.authorId, at: p.createdAt, kind: 'post'});
    for (const r of p.replies) activity.push({memberId: r.authorId, at: r.createdAt, kind: 'comment'});
  }

  return {members, payments, visits, pageViews, activity};
}
