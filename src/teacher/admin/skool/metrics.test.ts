import {describe, expect, it} from 'vitest';
import {
  classify,
  engagementCohorts,
  headlineConversion,
  monthlyCashflow,
  monthlyMembers,
  monthlyMrr,
  mrrCohorts,
  mrrNow,
  membersNow,
  projectedLtv,
  retentionCard,
  unitEconomics,
  attribute,
  DAY,
} from './metrics';
import {feeFor} from './config';
import type {Member, Payment, SkoolData} from './model';

const at = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);

function member(id: string, over: Partial<Member> = {}): Member {
  const joinedAt = over.joinedAt ?? at(2026, 1, 5);
  return {
    id,
    name: id,
    joinedAt,
    approvedAt: joinedAt,
    leftAt: null,
    tier: 'standard',
    price: 0,
    billing: 'monthly',
    status: 'active',
    source: 'Direct',
    segments: [],
    ...over,
  };
}

const data = (over: Partial<SkoolData>): SkoolData => ({members: [], payments: [], visits: [], pageViews: [], activity: [], ...over});

describe('Skool acceptance tests', () => {
  it('1. annual plan: $1,200 a year is $100 MRR, and $1,200 in Cashflow in the charge month', () => {
    const charged = at(2026, 1, 15);
    const d = data({
      members: [member('a', {joinedAt: charged, billing: 'annual', price: 1200, segments: [{from: charged, to: null, mrr: 1200 / 12}]})],
      payments: [{id: 'p1', memberId: 'a', chargedAt: charged, type: 'annual', gross: 1200, fee: feeFor(1200)}],
    });
    const now = at(2026, 2, 10);
    expect(mrrNow(d, now)).toBe(100);
    const [jan, feb] = monthlyCashflow(d, now, 2);
    expect(jan.annual).toBe(1200);
    expect(feb.annual).toBe(0);
  });

  it('2. downgrade: $99 to $49 is $49 Existing + $50 Downgrade', () => {
    expect(classify(99, 49, true)).toMatchObject({existing: 49, downgrade: 50, churn: 0, new: 0});
    const d = data({
      members: [
        member('a', {
          segments: [
            {from: at(2026, 1, 5), to: at(2026, 2, 10), mrr: 99},
            {from: at(2026, 2, 10), to: null, mrr: 49},
          ],
        }),
      ],
    });
    const feb = monthlyMrr(d, at(2026, 3, 5)).at(-1)!;
    expect(feb).toMatchObject({existing: 49, downgrade: 50, churn: 0, new: 0});
  });

  it('3. upgrade: $49 to $99 is $49 Existing + $50 Upgrade', () => {
    expect(classify(49, 99, true)).toMatchObject({existing: 49, upgrade: 50, new: 0});
    const d = data({
      members: [
        member('a', {
          segments: [
            {from: at(2026, 1, 5), to: at(2026, 2, 10), mrr: 49},
            {from: at(2026, 2, 10), to: null, mrr: 99},
          ],
        }),
      ],
    });
    expect(monthlyMrr(d, at(2026, 3, 5)).at(-1)).toMatchObject({existing: 49, upgrade: 50});
  });

  it('4. unit economics: $10,000 MRR, 100 payers, 90% retention gives ARPU $100 and LTV $1,000, capped at $6,000', () => {
    const members: Member[] = [];
    for (let i = 0; i < 100; i++) {
      const leaves = i < 10;
      members.push(member(`old${i}`, {joinedAt: at(2025, 12, 1), segments: [{from: at(2025, 12, 1), to: leaves ? at(2026, 1, 15) : null, mrr: 100}]}));
    }
    for (let i = 0; i < 10; i++) members.push(member(`new${i}`, {joinedAt: at(2026, 1, 10), segments: [{from: at(2026, 1, 10), to: null, mrr: 100}]}));
    const rows = unitEconomics(data({members}), at(2026, 2, 5));
    const [dec, jan] = rows.slice(-2);
    expect(dec.ltv).toBeNull(); // no LTV in the first month with MRR
    expect(jan.mrr).toBe(10000);
    expect(jan.payers).toBe(100);
    expect(jan.arpu).toBe(100);
    expect(jan.churnRate).toBeCloseTo(0.1);
    expect(jan.ltv).toBe(1000);
    expect(projectedLtv(100, 0.001)).toBe(6000);
    expect(projectedLtv(100, 0)).toBe(6000);
  });

  it('5. cashflow: 0 + 25,146 + 53,801 − 5,288 − 2,686 − 341 − 0 = 70,632', () => {
    const t = at(2026, 1, 10);
    const payments: Payment[] = [
      {id: 'a', memberId: 'x', chargedAt: t, type: 'annual', gross: 25146, fee: 0},
      {id: 'm', memberId: 'x', chargedAt: t, type: 'monthly', gross: 53801, fee: 2686, affiliateCommission: 5288, affiliatePaidAt: t, refund: 341, refundedAt: t},
    ];
    const jan = monthlyCashflow(data({payments}), at(2026, 1, 31), 1)[0];
    expect(jan).toMatchObject({oneTime: 0, annual: 25146, monthly: 53801, affiliates: 5288, fees: 2686, refunds: 341, disputes: 0, net: 70632});
  });

  it('6. engagement cohort: 100 join in January, 40 view in February, so February is 40%', () => {
    const members = Array.from({length: 100}, (_, i) => member(`m${i}`, {joinedAt: at(2026, 1, 3)}));
    const pageViews = members.slice(0, 40).map(m => ({memberId: m.id, at: at(2026, 2, 12)}));
    const table = engagementCohorts(data({members, pageViews}), at(2026, 3, 3));
    const jan = table.rows.find(r => r.label === 'JAN 2026')!;
    expect(jan.value).toBe(100);
    expect(jan.cells[0]).toBeCloseTo(0.4);
    expect(jan.cells[1]).toBeNull(); // March isn't complete yet
  });

  it('7. MRR cohort: January starts at $1,000 and makes $1,100 in March, so March is 110%', () => {
    const members = Array.from({length: 10}, (_, i) =>
      member(`m${i}`, {
        segments:
          i < 2
            ? [
                {from: at(2026, 1, 5), to: at(2026, 3, 2), mrr: 100},
                {from: at(2026, 3, 2), to: null, mrr: 150},
              ]
            : [{from: at(2026, 1, 5), to: null, mrr: 100}],
      }),
    );
    const table = mrrCohorts(data({members}), at(2026, 4, 2));
    const jan = table.rows.find(r => r.label === 'JAN 2026')!;
    expect(jan.value).toBe(1000);
    expect(jan.cells[0]).toBeCloseTo(1);
    expect(jan.cells[1]).toBeCloseTo(1.1);
  });
});

describe('headline rules', () => {
  it('Members counts trials and cancelled-with-time-left, not pending or ended', () => {
    const now = at(2026, 2, 1);
    const d = data({
      members: [
        member('trial', {status: 'trialing', trialStart: at(2026, 1, 28), trialEnd: at(2026, 2, 4)}),
        member('cancelling', {status: 'cancelling', leftAt: at(2026, 2, 20), segments: [{from: at(2026, 1, 5), to: at(2026, 2, 20), mrr: 49}]}),
        member('pending', {approvedAt: null}),
        member('ended', {status: 'ended', leftAt: at(2026, 1, 20)}),
      ],
    });
    expect(membersNow(d, now)).toBe(2);
    expect(mrrNow(d, now)).toBe(49); // trial adds nothing, cancelling counts until access ends
  });

  it('Retention card is last month’s retained starting MRR ÷ starting MRR', () => {
    const d = data({
      members: [
        member('stay', {segments: [{from: at(2025, 12, 5), to: null, mrr: 100}]}),
        member('leave', {segments: [{from: at(2025, 12, 5), to: at(2026, 1, 20), mrr: 100}]}),
      ],
    });
    expect(retentionCard(d, at(2026, 2, 3))).toBeCloseTo(0.5);
  });

  it('Headline conversion averages daily joins ÷ visitors over completed days', () => {
    const now = at(2026, 2, 1) + 5 * 3600e3;
    const day1 = at(2026, 1, 30);
    const day2 = at(2026, 1, 31);
    const d = data({
      members: [member('a', {joinedAt: day1 + 1000})],
      visits: [
        {visitorId: 'v1', at: day1, source: 'Direct'},
        {visitorId: 'v2', at: day1, source: 'Direct'},
        {visitorId: 'v3', at: day2, source: 'Google'},
        {visitorId: 'v3', at: day2, source: 'Instagram'},
        {visitorId: 'today', at: now - 1000, source: 'Direct'},
      ],
    });
    // Day 1: 1 ÷ 2 = 50%. Day 2: 0 ÷ 1 = 0%. Today isn't finished, so it's left out.
    expect(headlineConversion(d, now)).toBeCloseTo(0.25);
  });

  it('Monthly member count: Total = New + Existing − Churned', () => {
    const d = data({
      members: [
        member('old', {joinedAt: at(2025, 12, 3)}),
        member('left', {joinedAt: at(2025, 12, 3), leftAt: at(2026, 1, 9)}),
        member('blip', {joinedAt: at(2026, 1, 4), leftAt: at(2026, 1, 6)}),
        member('new', {joinedAt: at(2026, 1, 8)}),
      ],
    });
    const jan = monthlyMembers(d, at(2026, 2, 2), 2)[0];
    expect(jan).toMatchObject({new: 2, existing: 2, churned: 2, total: 2});
  });

  it('Attribution is last touch inside the window, else Direct', () => {
    const join = at(2026, 3, 1);
    expect(attribute([{at: join - 20 * DAY, source: 'Affiliate'}, {at: join - 30 * DAY, source: 'YouTube'}], join)).toBe('YouTube');
    expect(attribute([{at: join - 5 * DAY, source: 'Affiliate'}, {at: join - 30 * DAY, source: 'YouTube'}], join)).toBe('Affiliate');
    expect(attribute([{at: join - 100 * DAY, source: 'YouTube'}], join)).toBe('Direct');
  });

  it('Fees: Pro 2.9% + 30, 3.9% + 30 above 900; Hobby 10% + 30', () => {
    expect(feeFor(100)).toBe(3.2);
    expect(feeFor(1000)).toBe(39.3);
    expect(feeFor(100, 'hobby')).toBe(10.3);
  });
});
