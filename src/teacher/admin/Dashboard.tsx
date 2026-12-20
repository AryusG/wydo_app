import {useMemo, useState} from 'react';
import {Bar, CartesianGrid, Cell, ComposedChart, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {firstName} from '../../data/access';
import {useStore} from '../../data/store';
import {welcome} from '../../content/welcome';
import {CHECKOUT_URL} from '../../data/sales';
import {CopyButton} from './Invite';
import {exampleSkool} from './skool/example';
import type {SkoolData} from './skool/model';
import {
  aboutPageDaily,
  activeMembers,
  dailyActivity,
  engagementCohorts,
  engagementPct,
  growth,
  headlineConversion,
  membersNow,
  monthlyCashflow,
  monthlyMembers,
  monthlyMrr,
  monthlyMrrRetention,
  monthlyTrials,
  mrrCohorts,
  mrrNow,
  retentionCard,
  SOURCES,
  unitEconomics,
  type CohortTable as Cohorts,
} from './skool/metrics';

/*
 * The admin dashboard, built to Verdy's Skool spec: a greeting, four Overview
 * tiles (Members, MRR, Engagement, Retention) where the picked tile shows its
 * charts below, then Growth by source. Every number comes from ./skool/metrics.
 * The records behind them are example data until Stripe and site analytics are
 * connected.
 */

type Tile = 'members' | 'mrr' | 'engagement' | 'retention';
type Props = {sk: SkoolData; now: number};

const INK = 'var(--color-text-primary)';
const GREEN = 'var(--color-data-categorical-green)';
const RED = 'var(--color-data-categorical-red)';
const BLUE = 'var(--color-data-categorical-blue)';
const ORANGE = 'var(--color-data-categorical-orange)';
const axis = {fontSize: 12, fill: 'var(--color-text-secondary)'};
const grid = <CartesianGrid vertical={false} stroke="var(--color-border)" strokeOpacity={0.6} />;
const zero = <ReferenceLine y={0} stroke="var(--color-border)" />;
const tooltip = {
  contentStyle: {background: 'var(--color-background-popover)', border: 'none', borderRadius: 'var(--radius-md)', boxShadow: '0 4px 16px rgb(0 0 0 / 0.12)'},
  labelStyle: {color: 'var(--color-text-secondary)'},
  itemStyle: {color: 'var(--color-text-primary)'},
  cursor: {fill: 'var(--color-background-muted)'},
};
const pounds = (n: number) => `${n < 0 ? '−' : ''}£${Math.abs(Math.round(n)).toLocaleString('en-GB')}`;
const pct = (n: number | null, digits = 0) => (n == null ? '—' : `${(n * 100).toFixed(digits)}%`);
const money = (v: unknown) => pounds(Math.abs(Number(v)));

export function Dashboard() {
  const {data} = useStore();
  const [tile, setTile] = useState<Tile>('members');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => Date.now(), [data]);
  const sk = useMemo(() => exampleSkool(data, now), [data, now]);
  const day = new Date(now).toLocaleDateString(undefined, {weekday: 'long'});
  const mrr = mrrNow(sk, now);
  const tiles: {id: Tile; value: string; label: string}[] = [
    {id: 'members', value: String(membersNow(sk, now)), label: 'Members'},
    {id: 'mrr', value: mrr > 0 ? pounds(mrr) : '—', label: 'MRR'},
    {id: 'engagement', value: pct(engagementPct(sk, now)), label: 'Engagement'},
    {id: 'retention', value: pct(retentionCard(sk, now)), label: 'Retention'},
  ];

  return (
    <VStack gap={8}>
      <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
        <Heading level={1}>Happy {day}, {firstName(welcome.teacherName)}</Heading>
        <CopyButton text={CHECKOUT_URL.replace('/checkout', '')} label="Share your link" />
      </HStack>

      <VStack gap={4}>
        <Text weight="semibold">Overview</Text>
        <StatTiles tiles={tiles} value={tile} onChange={setTile} />
        {tile === 'members' && <MembersPanel sk={sk} now={now} />}
        {tile === 'mrr' && <MrrPanel sk={sk} now={now} />}
        {tile === 'engagement' && <EngagementPanel sk={sk} now={now} />}
        {tile === 'retention' && <RetentionPanel sk={sk} now={now} />}
        <Text type="supporting" color="secondary">Example numbers until Stripe and site analytics are connected.</Text>
      </VStack>

      <GrowthPanel sk={sk} now={now} />
    </VStack>
  );
}

/* ---------- Shared pieces ---------- */

function StatTiles<T extends string>({tiles, value, onChange}: {tiles: {id: T; value: string; label: string}[]; value?: T; onChange?: (id: T) => void}) {
  return (
    <Grid columns={{minWidth: 140, max: 4}} gap={4}>
      {tiles.map(t => {
        const isOn = value === t.id;
        const body = (
          <VStack gap={1} hAlign="center">
            <Heading level={2}>{t.value}</Heading>
            <Text type="supporting" color="secondary" justify="center">{t.label}</Text>
          </VStack>
        );
        return onChange ? (
          <ClickableCard key={t.id} label={`${t.label}: ${t.value}`} variant={isOn ? 'default' : 'muted'} elevation={isOn ? 'med' : 'none'} padding={5} onClick={() => onChange(t.id)}>
            {body}
          </ClickableCard>
        ) : (
          <Card key={t.id} variant="muted" padding={5}>
            {body}
          </Card>
        );
      })}
    </Grid>
  );
}

function Tabs<T extends string>({label, value, options, onChange}: {label: string; value: T; options: [T, string][]; onChange: (v: T) => void}) {
  return (
    <HStack>
      <SegmentedControl label={label} size="sm" value={value} onChange={v => onChange(v as T)}>
        {options.map(([v, l]) => (
          <SegmentedControlItem key={v} value={v} label={l} />
        ))}
      </SegmentedControl>
    </HStack>
  );
}

/** Screen readers get the numbers behind each chart. */
function Numbers({rows}: {rows: string[]}) {
  return <VisuallyHidden>{rows.join('. ')}</VisuallyHidden>;
}

/** What a chart counts and when it refreshes, as Skool states it. */
function Note({children}: {children: string}) {
  return <Text type="supporting" color="secondary">{children}</Text>;
}

function Legend({items}: {items: [string, string, number?][]}) {
  return (
    <HStack gap={4} wrap="wrap">
      {items.map(([color, label, opacity]) => (
        <HStack key={label} gap={2} vAlign="center">
          <svg width={10} height={10} aria-hidden="true">
            <rect width={10} height={10} rx={2} fill={color} fillOpacity={opacity ?? 1} />
          </svg>
          <Text type="supporting" color="secondary">{label}</Text>
        </HStack>
      ))}
    </HStack>
  );
}

function Chart({height = 300, children}: {height?: number; children: React.ReactElement}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );
}

const line = (key: string, name: string, color = INK) => (
  <Line isAnimationActive={false} type="linear" dataKey={key} name={name} stroke={color} strokeWidth={2} dot={{r: 3, fill: color}} connectNulls />
);

/* ---------- Members ---------- */

function MembersPanel({sk, now}: Props) {
  const [tab, setTab] = useState<'count' | 'conversion' | 'trials'>('count');
  return (
    <VStack gap={4}>
      <Tabs label="Members view" value={tab} onChange={setTab} options={[['count', 'Members'], ['conversion', 'Conversion'], ['trials', 'Free trials']]} />
      {tab === 'count' && <MemberCount sk={sk} now={now} />}
      {tab === 'conversion' && <AboutConversion sk={sk} now={now} />}
      {tab === 'trials' && <Trials sk={sk} now={now} />}
    </VStack>
  );
}

function MemberCount({sk, now}: Props) {
  const rows = monthlyMembers(sk, now).map(r => ({...r, churnedBar: -r.churned}));
  return (
    <VStack gap={2}>
      <Chart>
        <ComposedChart data={rows} stackOffset="sign" margin={{top: 8, right: 8, bottom: 0, left: 0}}>
          {grid}
          {zero}
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} width={40} />
          <Tooltip {...tooltip} formatter={v => Math.abs(Number(v))} />
          <Bar isAnimationActive={false} dataKey="existing" name="Existing" stackId="m" fill={BLUE} fillOpacity={0.35} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="new" name="New" stackId="m" fill={GREEN} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="churnedBar" name="Churned" stackId="m" fill={RED} fillOpacity={0.7} maxBarSize={44} />
          {line('total', 'Total at month end')}
        </ComposedChart>
      </Chart>
      <Legend items={[[GREEN, 'New'], [BLUE, 'Existing', 0.35], [RED, 'Churned', 0.7], [INK, 'Total at month end']]} />
      <Note>Members who joined, stayed and left each month. Someone who left and came back shows only their latest membership. Current month shown, updates every 8 hours.</Note>
      <Numbers rows={rows.map(r => `${r.long}: ${r.new} new, ${r.existing} existing, ${r.churned} churned, ${r.total} total`)} />
    </VStack>
  );
}

function AboutConversion({sk, now}: Props) {
  const days = aboutPageDaily(sk, now);
  const rate = headlineConversion(sk, now);
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Heading level={3}>{pct(rate, 1)}</Heading>
        <Text color="secondary">average daily About page conversion, last 30 completed days</Text>
      </HStack>
      <Chart height={260}>
        <ComposedChart data={days} margin={{top: 8, right: 8, bottom: 0, left: 0}}>
          {grid}
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} width={40} />
          <Tooltip {...tooltip} />
          <Bar isAnimationActive={false} dataKey="visitors" name="About page visitors" fill={BLUE} fillOpacity={0.35} maxBarSize={18} />
          <Bar isAnimationActive={false} dataKey="joins" name="Joined" fill={GREEN} maxBarSize={18} />
        </ComposedChart>
      </Chart>
      <Legend items={[[BLUE, 'Unique non-member visitors', 0.35], [GREEN, 'Joined']]} />
      <Note>Each day's joins ÷ that day's unique visitors, averaged over 30 days. Today isn't counted until it's over. Updates every 8 hours.</Note>
      <Numbers rows={days.map(d => `${d.label}: ${d.visitors} visitors, ${d.joins} joined`)} />
    </VStack>
  );
}

function Trials({sk, now}: Props) {
  const rows = monthlyTrials(sk, now);
  return (
    <VStack gap={2}>
      <Chart>
        <ComposedChart data={rows} margin={{top: 8, right: 8, bottom: 0, left: 0}}>
          {grid}
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} width={40} />
          <Tooltip {...tooltip} />
          <Bar isAnimationActive={false} dataKey="starts" name="Trials started" fill={BLUE} fillOpacity={0.35} maxBarSize={20} />
          <Bar isAnimationActive={false} dataKey="finished" name="Trials finished" fill={INK} fillOpacity={0.25} maxBarSize={20} />
          <Bar isAnimationActive={false} dataKey="converted" name="Converted to paid" fill={GREEN} maxBarSize={20} />
        </ComposedChart>
      </Chart>
      <Legend items={[[BLUE, 'Trials started', 0.35], [INK, 'Trials finished', 0.25], [GREEN, 'Converted to paid']]} />
      <Note>Conversion counts only trials that ran their full 7 days. A trial whose first payment is failing counts as converted while the payment retries. Current month shown, real-time.</Note>
      <Numbers rows={rows.map(r => `${r.long}: ${r.starts} started, ${r.converted} of ${r.finished} finished converted (${pct(r.rate)})`)} />
    </VStack>
  );
}

/* ---------- MRR ---------- */

function MrrPanel({sk, now}: Props) {
  const [tab, setTab] = useState<'mrr' | 'unit' | 'cash'>('mrr');
  return (
    <VStack gap={4}>
      <Tabs label="MRR view" value={tab} onChange={setTab} options={[['mrr', 'MRR'], ['unit', 'Unit economics'], ['cash', 'Cashflow']]} />
      {tab === 'mrr' && <MrrChart sk={sk} now={now} />}
      {tab === 'unit' && <UnitEconomics sk={sk} now={now} />}
      {tab === 'cash' && <Cashflow sk={sk} now={now} />}
    </VStack>
  );
}

function MrrChart({sk, now}: Props) {
  const rows = monthlyMrr(sk, now).map(r => ({...r, downgradeBar: -r.downgrade, churnBar: -r.churn}));
  return (
    <VStack gap={2}>
      <Chart>
        <ComposedChart data={rows} stackOffset="sign" margin={{top: 8, right: 8, bottom: 0, left: 0}}>
          {grid}
          {zero}
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={v => pounds(Number(v))} />
          <Tooltip {...tooltip} formatter={money} />
          <Bar isAnimationActive={false} dataKey="existing" name="Existing" stackId="m" fill={BLUE} fillOpacity={0.35} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="upgrade" name="Upgrade" stackId="m" fill={GREEN} fillOpacity={0.35} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="reactivation" name="Reactivation" stackId="m" fill={GREEN} fillOpacity={0.6} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="new" name="New" stackId="m" fill={GREEN} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="downgradeBar" name="Downgrade" stackId="m" fill={ORANGE} fillOpacity={0.45} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="churnBar" name="Churn" stackId="m" fill={RED} fillOpacity={0.7} maxBarSize={44} />
          {line('net', 'Net new MRR')}
        </ComposedChart>
      </Chart>
      <Legend
        items={[[GREEN, 'New'], [GREEN, 'Reactivation', 0.6], [GREEN, 'Upgrade', 0.35], [BLUE, 'Existing', 0.35], [ORANGE, 'Downgrade', 0.45], [RED, 'Churn', 0.7], [INK, 'Net new MRR']]}
      />
      <Note>Each member's MRR this month against last month. £99 to £49 is £49 existing plus £50 downgrade. Annual plans count as price ÷ 12; one-time payments and trials don't count. Completed months only, updates monthly.</Note>
      <Numbers rows={rows.map(r => `${r.long}: MRR ${pounds(r.mrr)}, new ${pounds(r.new)}, existing ${pounds(r.existing)}, upgrade ${pounds(r.upgrade)}, reactivation ${pounds(r.reactivation)}, downgrade ${pounds(r.downgrade)}, churn ${pounds(r.churn)}`)} />
    </VStack>
  );
}

function UnitEconomics({sk, now}: Props) {
  const rows = unitEconomics(sk, now);
  const small = (key: 'arpu' | 'ltv', name: string, color: string) => (
    <VStack gap={2}>
      <Text weight="semibold">{name}</Text>
      <Chart height={200}>
        <LineChart data={rows} margin={{top: 8, right: 8, bottom: 0, left: 0}}>
          {grid}
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={v => pounds(Number(v))} />
          <Tooltip {...tooltip} formatter={money} />
          {line(key, name, color)}
        </LineChart>
      </Chart>
    </VStack>
  );
  return (
    <VStack gap={4}>
      {small('arpu', 'ARPU (average revenue per paying member)', INK)}
      {small('ltv', 'Projected LTV', GREEN)}
      <Note>ARPU = the month's MRR ÷ members who paid that month. LTV = ARPU ÷ churn rate, where churn = 1 − retention rate, capped at 60 × ARPU, with no LTV in the first month with MRR. It's a projection, not money actually paid. Completed months only, updates monthly.</Note>
      <Numbers rows={rows.map(r => `${r.long}: ARPU ${r.arpu == null ? 'none' : pounds(r.arpu)}, LTV ${r.ltv == null ? 'none' : pounds(r.ltv)}`)} />
    </VStack>
  );
}

function Cashflow({sk, now}: Props) {
  const rows = monthlyCashflow(sk, now).map(r => ({
    ...r,
    affiliatesBar: -r.affiliates,
    feesBar: -r.fees,
    refundsBar: -r.refunds,
    disputesBar: -r.disputes,
  }));
  return (
    <VStack gap={2}>
      <Chart>
        <ComposedChart data={rows} stackOffset="sign" margin={{top: 8, right: 8, bottom: 0, left: 0}}>
          {grid}
          {zero}
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={v => pounds(Number(v))} />
          <Tooltip {...tooltip} formatter={money} />
          <Bar isAnimationActive={false} dataKey="monthly" name="Monthly subs" stackId="c" fill={GREEN} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="annual" name="Annual subs" stackId="c" fill={GREEN} fillOpacity={0.6} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="oneTime" name="1-time payments" stackId="c" fill={BLUE} fillOpacity={0.45} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="affiliatesBar" name="Affiliates" stackId="c" fill={ORANGE} fillOpacity={0.45} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="feesBar" name="Fees" stackId="c" fill={INK} fillOpacity={0.25} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="refundsBar" name="Refunds" stackId="c" fill={RED} fillOpacity={0.5} maxBarSize={44} />
          <Bar isAnimationActive={false} dataKey="disputesBar" name="Disputes" stackId="c" fill={RED} maxBarSize={44} />
          {line('net', 'Net cash')}
        </ComposedChart>
      </Chart>
      <Legend
        items={[[GREEN, 'Monthly subs'], [GREEN, 'Annual subs', 0.6], [BLUE, '1-time payments', 0.45], [ORANGE, 'Affiliates', 0.45], [INK, 'Fees', 0.25], [RED, 'Refunds', 0.5], [RED, 'Disputes'], [INK, 'Net cash']]}
      />
      <Note>Cash when it moved, not MRR: annual and one-time payments in full in the month charged, affiliates when paid out, refunds when issued, disputes when settled. Fees are 2.9% + 30p. Current month shown, updates every 8 hours.</Note>
      <Numbers rows={rows.map(r => `${r.long}: net ${pounds(r.net)} (monthly ${pounds(r.monthly)}, annual ${pounds(r.annual)}, 1-time ${pounds(r.oneTime)}, affiliates ${pounds(r.affiliates)}, fees ${pounds(r.fees)}, refunds ${pounds(r.refunds)}, disputes ${pounds(r.disputes)})`)} />
    </VStack>
  );
}

/* ---------- Engagement ---------- */

function EngagementPanel({sk, now}: Props) {
  const [tab, setTab] = useState<'activity' | 'cohorts'>('activity');
  const [window, setWindow] = useState<'30' | '7' | '1'>('30');
  const points = activeMembers(sk, Number(window) as 1 | 7 | 30, now);
  return (
    <VStack gap={4}>
      <Tabs label="Engagement view" value={tab} onChange={setTab} options={[['activity', 'Activity'], ['cohorts', 'Cohorts']]} />
      {tab === 'activity' ? (
        <VStack gap={8}>
          <VStack gap={2}>
            <HStack hAlign="between" vAlign="center">
              <Text weight="semibold">Active members</Text>
              <Selector
                label="Active over"
                isLabelHidden
                size="sm"
                value={window}
                onChange={v => v && setWindow(v as '30' | '7' | '1')}
                options={[
                  {value: '30', label: 'Monthly active'},
                  {value: '7', label: 'Weekly active'},
                  {value: '1', label: 'Daily active'},
                ]}
              />
            </HStack>
            <Chart height={260}>
              <LineChart data={points} margin={{top: 8, right: 8, bottom: 0, left: 0}}>
                {grid}
                <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis allowDecimals={false} tick={axis} tickLine={false} axisLine={false} width={40} />
                <Tooltip {...tooltip} />
                {line('value', 'Active members', BLUE)}
              </LineChart>
            </Chart>
            <Note>A member is active if they opened any page of the group. Posting or finishing lessons isn't needed.</Note>
            <Numbers rows={points.map(p => `${p.label}: ${p.value}`)} />
          </VStack>
          <ActivityGrid sk={sk} now={now} />
        </VStack>
      ) : (
        <VStack gap={2}>
          <CohortGrid table={engagementCohorts(sk, now)} valueHead="JOINED" headline="% OF COHORT ACTIVE IN EACH LATER MONTH" format={v => String(v)} />
          <Note>Rows are the month members joined. Each cell is the share of that group who opened the group that month. Completed months only, updates monthly.</Note>
        </VStack>
      )}
    </VStack>
  );
}

/** Likes, posts, comments and poll votes each day (UTC), greener when more happened. */
function ActivityGrid({sk, now}: Props) {
  const days = dailyActivity(sk, now);
  const cell = 12;
  const gap = 3;
  const left = 32;
  const top = 16;
  // Line the grid up on weeks starting Monday.
  const firstDow = (new Date(days[0].day).getUTCDay() + 6) % 7;
  const placed = days.map((d, i) => ({...d, col: Math.floor((i + firstDow) / 7), row: (i + firstDow) % 7}));
  const cols = placed[placed.length - 1].col + 1;
  // A month label sits on the first column that starts in that month, and is skipped if it would crowd the previous one.
  const months = placed
    .filter(d => d.row === 0 && new Date(d.day).getUTCDate() <= 7)
    .filter((d, i, all) => i === 0 || d.col - all[i - 1].col >= 3);
  const width = left + cols * (cell + gap);
  const height = top + 7 * (cell + gap);
  const labels = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];
  return (
    <VStack gap={3}>
      <Text weight="semibold">Daily activity</Text>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="activity-grid" role="img" aria-label="Daily activity over the last year">
        {months.map(m => (
          <text key={m.day} x={left + m.col * (cell + gap)} y={10} fontSize="10" fill="var(--color-text-secondary)">
            {new Date(m.day).toLocaleDateString('en-GB', {month: 'short', timeZone: 'UTC'})}
          </text>
        ))}
        {labels.map((d, i) => (
          <text key={i} x={0} y={top + i * (cell + gap) + cell - 2} fontSize="10" fill="var(--color-text-secondary)">{d}</text>
        ))}
        {placed.map(c => (
          <rect key={c.day} x={left + c.col * (cell + gap)} y={top + c.row * (cell + gap)} width={cell} height={cell} rx={2} className={`activity-cell activity-${c.level}`}>
            <title>{`${new Date(c.day).toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'})}: ${c.count} ${c.count === 1 ? 'action' : 'actions'}`}</title>
          </rect>
        ))}
      </svg>
      <HStack hAlign="between" gap={3} vAlign="center" wrap="wrap">
        <Note>Likes, posts, comments and poll votes, by UTC day.</Note>
        <HStack gap={1} vAlign="center">
          <Text type="supporting" color="secondary">Less</Text>
          <svg width={5 * 15} height={12} aria-hidden="true">
            {[0, 1, 2, 3, 4].map(l => (
              <rect key={l} x={l * 15} y={0} width={12} height={12} rx={2} className={`activity-cell activity-${l}`} />
            ))}
          </svg>
          <Text type="supporting" color="secondary">More</Text>
        </HStack>
      </HStack>
    </VStack>
  );
}

/* ---------- Retention ---------- */

function RetentionPanel({sk, now}: Props) {
  const [tab, setTab] = useState<'monthly' | 'cohorts'>('monthly');
  const rows = monthlyMrrRetention(sk, now).map(r => ({...r, churnBar: -r.churn, downgradeBar: -r.downgrade, ratePct: r.rate == null ? null : Math.round(r.rate * 100)}));
  return (
    <VStack gap={4}>
      <Tabs label="Retention view" value={tab} onChange={setTab} options={[['monthly', 'Monthly'], ['cohorts', 'Cohorts']]} />
      {tab === 'monthly' ? (
        <VStack gap={4}>
          <VStack gap={2}>
            <Chart height={260}>
              <ComposedChart data={rows} stackOffset="sign" margin={{top: 8, right: 8, bottom: 0, left: 0}}>
                {grid}
                {zero}
                <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
                <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={v => pounds(Number(v))} />
                <Tooltip {...tooltip} formatter={money} />
                <Bar isAnimationActive={false} dataKey="upgrade" name="Upgrade" stackId="r" fill={GREEN} fillOpacity={0.35} maxBarSize={44} />
                <Bar isAnimationActive={false} dataKey="reactivation" name="Reactivation" stackId="r" fill={GREEN} fillOpacity={0.6} maxBarSize={44} />
                <Bar isAnimationActive={false} dataKey="downgradeBar" name="Downgrade" stackId="r" fill={ORANGE} fillOpacity={0.45} maxBarSize={44} />
                <Bar isAnimationActive={false} dataKey="churnBar" name="Churn" stackId="r" fill={RED} fillOpacity={0.7} maxBarSize={44} />
              </ComposedChart>
            </Chart>
            <Legend items={[[GREEN, 'Reactivation', 0.6], [GREEN, 'Upgrade', 0.35], [ORANGE, 'Downgrade', 0.45], [RED, 'Churn', 0.7]]} />
          </VStack>
          <VStack gap={2}>
            <Text weight="semibold">Retention rate</Text>
            <Chart height={180}>
              <LineChart data={rows} margin={{top: 8, right: 8, bottom: 0, left: 0}}>
                {grid}
                <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
                <YAxis tick={axis} tickLine={false} axisLine={false} width={40} tickFormatter={v => `${v}%`} domain={[0, 'auto']} />
                <Tooltip {...tooltip} formatter={v => `${v}%`} />
                {line('ratePct', 'Retention rate')}
              </LineChart>
            </Chart>
          </VStack>
          <Note>Revenue retention, not head count. Rate = (starting MRR − churn − downgrade + upgrade + reactivation) ÷ starting MRR, never below 0%. Completed months only, updates monthly.</Note>
          <Numbers rows={rows.map(r => `${r.long}: retention ${pct(r.rate)}, churn ${pounds(r.churn)}, downgrade ${pounds(r.downgrade)}, upgrade ${pounds(r.upgrade)}, reactivation ${pounds(r.reactivation)}`)} />
        </VStack>
      ) : (
        <VStack gap={2}>
          <CohortGrid table={mrrCohorts(sk, now)} valueHead="VALUE" headline="% OF ORIGINAL VALUE RETAINED AFTER EACH MONTH" format={pounds} />
          <Note>Rows are the month members first paid. Each cell is that group's MRR that month ÷ its MRR in the first month, so it can pass 100% with upgrades and returners. Completed months only, updates monthly.</Note>
        </VStack>
      )}
    </VStack>
  );
}

/**
 * Skool's cohort grid. Skool shades each cell against its own platform
 * average for that month; this app has no such average, so cells are shaded
 * by their own value (green high, orange low).
 */
function CohortGrid({table, valueHead, headline, format}: {table: Cohorts; valueHead: string; headline: string; format: (v: number) => string}) {
  const {rows, average} = table;
  const colW = 52;
  const first = 96;
  const second = 64;
  const rowH = 28;
  const head = 2 * rowH;
  const width = first + second + 11 * colW;
  const all = [...rows.map(r => ({label: r.label, value: format(r.value), cells: r.cells, isAvg: false})), {label: 'WEIGHTED AVG', value: '', cells: average, isAvg: true}];
  const height = head + all.length * rowH;
  const shade = (v: number) => `cohort-cell cohort-${v >= 0.8 ? 4 : v >= 0.6 ? 3 : v >= 0.4 ? 2 : v >= 0.2 ? 1 : 0}`;
  if (rows.length === 0) return <Text color="secondary">No completed cohorts yet.</Text>;
  return (
    <VStack gap={2}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={headline.toLowerCase()} className="cohort-grid">
        <text x={8} y={rowH - 9} className="cohort-head">MONTH</text>
        <text x={first + 8} y={rowH - 9} className="cohort-head">{valueHead}</text>
        <text x={first + second + 8} y={rowH - 9} className="cohort-head">{headline}</text>
        {Array.from({length: 11}, (_, i) => (
          <text key={i} x={first + second + i * colW + colW / 2} y={2 * rowH - 9} textAnchor="middle" className="cohort-head">{`MO ${i + 1}`}</text>
        ))}
        {all.map((r, ri) => {
          const y = head + ri * rowH;
          return (
            <g key={r.label}>
              <rect x={0} y={y} width={width} height={rowH} className={r.isAvg ? 'cohort-row cohort-row-avg' : 'cohort-row'} />
              <text x={8} y={y + rowH - 9} className={r.isAvg ? 'cohort-label cohort-strong' : 'cohort-label'}>{r.label}</text>
              <text x={first + 8} y={y + rowH - 9} className="cohort-label">{r.value}</text>
              {r.cells.map((v, i) =>
                v == null ? null : (
                  <g key={i}>
                    <rect x={first + second + i * colW + 1} y={y + 1} width={colW - 2} height={rowH - 2} className={shade(v)} />
                    <text x={first + second + i * colW + colW / 2} y={y + rowH - 9} textAnchor="middle" className="cohort-value">{`${Math.round(v * 100)}%`}</text>
                  </g>
                ),
              )}
            </g>
          );
        })}
      </svg>
      <Numbers rows={all.map(r => `${r.label}: ${r.cells.map((v, i) => (v == null ? null : `month ${i + 1} ${Math.round(v * 100)}%`)).filter(Boolean).join(', ')}`)} />
    </VStack>
  );
}

/* ---------- Growth ---------- */

type GrowthTile = 'visitors' | 'signups' | 'conversion' | 'newMrr';

function GrowthPanel({sk, now}: Props) {
  const [days, setDays] = useState('30');
  const [tile, setTile] = useState<GrowthTile>('visitors');
  const g = growth(sk, now, Number(days));
  const colors = [INK, GREEN, BLUE, ORANGE, RED, 'var(--color-brand)', 'var(--color-text-secondary)'];
  const titles: Record<GrowthTile, string> = {
    visitors: 'Where your about page visitors come from',
    signups: 'Where your signups come from',
    conversion: 'Conversion rate by source',
    newMrr: 'Where your new MRR comes from',
  };
  const rows = g.bySource.map(s => ({...s, color: colors[SOURCES.indexOf(s.source) % colors.length]}));
  type Row = (typeof rows)[number];
  const valueOf = (s: Row) => (tile === 'conversion' ? s.conversion ?? 0 : s[tile]);
  const total = rows.reduce((a, s) => a + valueOf(s), 0);
  const shown = tile === 'conversion' ? rows.filter(s => s.visitors > 0) : rows.filter(s => valueOf(s) > 0);
  const label = (s: Row) => (tile === 'conversion' ? `${s.signups} of ${s.visitors}` : tile === 'newMrr' ? pounds(s.newMrr) : String(valueOf(s)));
  const share = (s: Row) => (tile === 'conversion' ? pct(s.conversion, 1) : `(${total ? Math.round((valueOf(s) / total) * 100) : 0}%)`);
  const notes: Record<GrowthTile, string> = {
    visitors: 'Non-members who opened the About page. Someone who came from two places counts once under each.',
    signups: 'Approved joins, free trials included. Each signup has one source: the last place they came from (14 days for affiliates and Skool network, 90 for the rest), locked when they join.',
    conversion: "Signups from a source ÷ visitors from it in this period. This isn't the same as the headline daily average.",
    newMrr: 'MRR from brand-new paid subscriptions of people who joined in this period, by source.',
  };
  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center">
        <Text weight="semibold">Growth</Text>
        <Selector
          label="Time range"
          isLabelHidden
          size="sm"
          value={days}
          onChange={v => v && setDays(v)}
          options={[
            {value: '7', label: 'Last 7 days'},
            {value: '30', label: 'Last 30 days'},
            {value: '90', label: 'Last 90 days'},
          ]}
        />
      </HStack>
      <StatTiles
        value={tile}
        onChange={setTile}
        tiles={[
          {id: 'visitors', value: String(g.visitors), label: 'Visitors'},
          {id: 'signups', value: String(g.signups), label: 'Signups'},
          {id: 'conversion', value: pct(g.conversion, 1), label: 'Conversion rate'},
          {id: 'newMrr', value: g.newMrr > 0 ? pounds(g.newMrr) : '—', label: 'New MRR'},
        ]}
      />
      <Text weight="semibold">{titles[tile]}</Text>
      <Grid columns={{minWidth: 240, max: 2}} gap={6}>
        {tile !== 'conversion' && shown.length > 0 && (
          <Chart height={240}>
            <PieChart>
              <Pie data={shown} dataKey={tile} nameKey="source" innerRadius="35%" outerRadius="90%" stroke="var(--color-background-body)" strokeWidth={2} isAnimationActive={false}>
                {shown.map(s => (
                  <Cell key={s.source} fill={s.color} />
                ))}
              </Pie>
              <Tooltip {...tooltip} formatter={v => (tile === 'newMrr' ? pounds(Number(v)) : String(v))} />
            </PieChart>
          </Chart>
        )}
        <VStack gap={3} vAlign="center">
          {shown.map(s => (
            <HStack key={s.source} gap={3} vAlign="center">
              <svg width={10} height={10} aria-hidden="true">
                <circle cx={5} cy={5} r={5} fill={s.color} />
              </svg>
              <StackItem size="fill">
                <Text>{s.source}</Text>
              </StackItem>
              <Text>{label(s)}</Text>
              <Text color="secondary">{share(s)}</Text>
            </HStack>
          ))}
          {shown.length === 0 && <Text color="secondary">Nothing in this period yet.</Text>}
          <Note>{notes[tile]}</Note>
        </VStack>
      </Grid>
    </VStack>
  );
}

export {firstName};
