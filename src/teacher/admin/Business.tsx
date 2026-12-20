import {Card} from '@astryxdesign/core/Card';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Table} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {pounds} from '../../data/sales';
import {useStore} from '../../data/store';
import {COACHING_TARGET, GROSS_MARGIN, SALES_HOUR, cohortHealth, health, retentionByStart} from './business';

const pct = (n: number) => `${Math.round(n * 100)}%`;
const ratio = (n: number) => `${n.toFixed(1)} : 1`;

function Tile({value, label, note, tone}: {value: string; label: string; note?: string; tone?: 'good' | 'bad'}) {
  return (
    <Card variant="muted" padding={4}>
      <VStack gap={1}>
        <Heading level={2}>{value}</Heading>
        <Text type="supporting" color="secondary">{label}</Text>
        {note && (
          <Text type="supporting" weight="semibold" color={tone ? undefined : 'secondary'} className={tone ? `tone-${tone}` : undefined}>
            {note}
          </Text>
        )}
      </VStack>
    </Card>
  );
}

/**
 * Business health, read top to bottom: is the business healthy and growing,
 * how the funnel did this month, how well clients stay, how each cohort is
 * doing, then a month-by-month scorecard.
 */
export function BusinessHealth() {
  const {data} = useStore();
  const h = health(data);
  const m = h.month;
  const hoursOk = m.coachingHours >= COACHING_TARGET[0];

  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={2}>Business health</Heading>
        <Text type="supporting" color="secondary">
          Example numbers until Stripe, Xero and GoHighLevel are connected. Lifetime value assumes a {pct(GROSS_MARGIN)} gross margin, and churn is measured over the last 90 days.
        </Text>
      </VStack>
      <Grid columns={{minWidth: 160, max: 4}} gap={3}>
        <Tile value={pounds(m.earned)} label="Earned revenue this month" />
        <Tile value={pounds(m.cash)} label="Cash collected this month" note={`Includes ${m.units} digital product sales`} />
        <Tile value={String(h.active)} label="Active clients" note={`${m.closed} new, ${m.churned} left this month`} />
        <Tile value={pct(h.churnMonthly)} label="Churn per month" note={`${pct(h.churn90)} over 90 days`} />
        <Tile value={pounds(Math.round(h.arpu))} label="Average £/month per customer" />
        <Tile value={pounds(Math.round(h.ltgp))} label="Lifetime gross profit (LTGP)" note={`About ${Math.round(h.lifetimeMonths)} months per client`} />
        <Tile value={ratio(h.ltgpToCac)} label={`LTGP : CAC (CAC ${pounds(Math.round(h.cac))})`} note={h.ltgpToCac >= 3 ? 'Healthy and growing' : 'Below 3 : 1'} tone={h.ltgpToCac >= 3 ? 'good' : 'bad'} />
        <Tile value={ratio(h.roas)} label="Return on ad spend" note={h.roas >= 3 ? 'Above 3 : 1, spend more on ads' : 'Below 3 : 1'} tone={h.roas >= 3 ? 'good' : 'bad'} />
      </Grid>

      <Grid columns={{minWidth: 300, max: 2}} gap={5}>
        <VStack gap={3}>
          <Text weight="semibold">Sales this month</Text>
          <Table
            idKey="step"
            density="compact"
            data={[
              {step: 'Opt-ins (survey)', value: String(m.optIns)},
              {step: 'Discovery calls booked', value: String(m.booked)},
              {step: 'Discovery calls completed', value: String(m.completed)},
              {step: 'Closed', value: String(m.closed)},
              {step: 'Close rate', value: pct(h.closeRate)},
              {step: `Sales spend (${pounds(SALES_HOUR)} per booked call)`, value: pounds(m.booked * SALES_HOUR)},
              {step: 'Ad spend', value: pounds(m.adSpend)},
            ]}
            columns={[
              {key: 'step', header: 'Step'},
              {key: 'value', header: 'This month', align: 'end'},
            ]}
          />
        </VStack>
        <VStack gap={3}>
          <Text weight="semibold">Coaching hours</Text>
          <HStack gap={2} vAlign="end">
            <Heading level={2}>{String(m.coachingHours)}</Heading>
            <Text color="secondary">{`of ${COACHING_TARGET[0]} to ${COACHING_TARGET[1]} this month`}</Text>
          </HStack>
          <Text type="supporting" weight="semibold" className={hoursOk ? 'tone-good' : 'tone-bad'}>
            {hoursOk ? 'On track' : `${COACHING_TARGET[0] - m.coachingHours} hours short of the target`}
          </Text>
        </VStack>
      </Grid>
    </VStack>
  );
}

/** Retention by the month clients started, and each learning cohort side by side. */
export function Retention() {
  const {data} = useStore();
  const rows = retentionByStart(data);
  const cohorts = cohortHealth(data);
  const cell = (v: number | null) => (v == null ? '·' : `${v}%`);
  return (
    <VStack gap={8}>
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={2}>Retention</Heading>
          <Text type="supporting" color="secondary">Of the clients who started each month, how many are still with you later.</Text>
        </VStack>
        <Table
          idKey="label"
          density="compact"
          data={rows}
          columns={[
            {key: 'label', header: 'Started'},
            {key: 'size', header: 'Clients', align: 'end'},
            {key: 'm1', header: 'After 1 month', align: 'end', renderCell: r => cell(r.kept[0])},
            {key: 'm2', header: '2 months', align: 'end', renderCell: r => cell(r.kept[1])},
            {key: 'm3', header: '3 months', align: 'end', renderCell: r => cell(r.kept[2])},
            {key: 'm6', header: '6 months', align: 'end', renderCell: r => cell(r.kept[3])},
          ]}
        />
      </VStack>
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={2}>Cohorts</Heading>
          <Text type="supporting" color="secondary">How each group is learning, how many stay, and what each brings in.</Text>
        </VStack>
        <Table
          idKey="id"
          density="compact"
          data={cohorts}
          columns={[
            {key: 'name', header: 'Cohort'},
            {key: 'students', header: 'Students', align: 'end'},
            {key: 'activeWeek', header: 'Active this week', align: 'end', renderCell: c => `${c.activeWeek} of ${c.students}`},
            {key: 'progress', header: 'Map learned', align: 'end', renderCell: c => `${c.progress}%`},
            {key: 'kept', header: 'Still enrolled', align: 'end', renderCell: c => `${c.kept}%`},
            {key: 'monthly', header: 'Earned this month', align: 'end', renderCell: c => pounds(c.monthly)},
          ]}
        />
      </VStack>
    </VStack>
  );
}

/** The old scorecard's month-by-month view, at the bottom of the dashboard. */
export function MonthlyBreakdown() {
  const {data} = useStore();
  const months = health(data).months.slice(-6);
  const rows: {id: string; label: string; get: (m: (typeof months)[number]) => string}[] = [
    {id: 'earned', label: 'Earned revenue', get: m => pounds(m.earned)},
    {id: 'hours', label: 'Coaching hours', get: m => String(m.coachingHours)},
    {id: 'units', label: 'Units sold (digital)', get: m => String(m.units)},
    {id: 'cash', label: 'Cash collected', get: m => pounds(m.cash)},
    {id: 'posts', label: 'Content posted', get: m => String(m.posts)},
    {id: 'optins', label: 'Opt-ins', get: m => String(m.optIns)},
    {id: 'calls', label: 'Discovery calls', get: m => String(m.booked)},
    {id: 'close', label: 'Close rate', get: m => (m.completed ? pct(m.closed / m.completed) : '·')},
    {id: 'arpu', label: 'Average £/month per customer', get: m => (m.activeEnd ? pounds(Math.round(m.earned / m.activeEnd)) : '·')},
    {id: 'churned', label: 'Clients churned', get: m => String(m.churned)},
  ];
  return (
    <VStack gap={3}>
      <VStack gap={1}>
        <Heading level={2}>Monthly breakdown</Heading>
        <Text type="supporting" color="secondary">The last six months, like the old scorecard.</Text>
      </VStack>
      <Table
        idKey="id"
        density="compact"
        data={rows}
        columns={[{key: 'label', header: 'Metric', renderCell: r => r.label}, ...months.map(m => ({key: m.key, header: m.label, align: 'end' as const, renderCell: (r: (typeof rows)[number]) => r.get(m)}))]}
      />
    </VStack>
  );
}
