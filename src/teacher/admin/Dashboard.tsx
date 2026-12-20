import {useState} from 'react';
import {Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {firstName, lookOf} from '../../data/access';
import {useStore} from '../../data/store';
import {welcome} from '../../content/welcome';
import {Nova} from '../../guide/Nova';
import {timeAgo} from '../../shared/format';
import {BusinessHealth, MonthlyBreakdown, Retention} from './Business';
import {activeByDay, dailyGrid, membersByMonth, needsNudge, overview, perWeek} from './metrics';

type Metric = 'members' | 'engagement' | 'lessons' | 'wins';
type Point = {label: string; value: number};

const ACCENT = 'var(--color-accent)';
const axis = {fontSize: 12, fill: 'var(--color-text-secondary)'};
const tooltip = {
  contentStyle: {background: 'var(--color-background-popover)', border: 'none', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-med, 0 4px 16px rgb(0 0 0 / 0.12))'},
  labelStyle: {color: 'var(--color-text-secondary)'},
  itemStyle: {color: 'var(--color-text-primary)'},
  cursor: {stroke: 'var(--color-border)', fill: 'var(--color-background-muted)'},
};

/** Teacher's dashboard: four numbers up top; pick one to see its chart. Then where students are, and who needs a nudge. */
export function Dashboard() {
  const {data} = useStore();
  const [metric, setMetric] = useState<Metric>('members');
  const o = overview(data);
  const day = new Date().toLocaleDateString(undefined, {weekday: 'long'});
  const tiles: {id: Metric; value: string; label: string}[] = [
    {id: 'members', value: String(o.members), label: 'Members'},
    {id: 'engagement', value: `${o.engagement}%`, label: 'Active this week'},
    {id: 'lessons', value: String(o.lessons30), label: 'Lessons finished, 30 days'},
    {id: 'wins', value: String(o.wins30), label: 'Wins shared, 30 days'},
  ];
  const nudge = needsNudge(data);

  return (
    <VStack gap={8}>
      <Heading level={1}>Happy {day}, {welcome.teacherName}</Heading>
      <BusinessHealth />
      <Retention />
      <VStack gap={4}>
        <Heading level={2}>Learning</Heading>
        <Grid columns={{minWidth: 150, max: 4}} gap={4}>
          {tiles.map(t => (
            <ClickableCard
              key={t.id}
              label={`${t.label}: ${t.value}`}
              variant={metric === t.id ? 'default' : 'muted'}
              elevation={metric === t.id ? 'med' : 'none'}
              padding={5}
              onClick={() => setMetric(t.id)}
            >
              <VStack gap={1} hAlign="center">
                <Heading level={2}>{t.value}</Heading>
                <Text type="supporting" color="secondary" justify="center">{t.label}</Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>
        {metric === 'members' && <Chart title="Members over the last year" kind="area" points={membersByMonth(data)} />}
        {metric === 'engagement' && (
          <VStack gap={8}>
            <Chart title="Students active each day" kind="line" points={activeByDay(data)} />
            <ActivityGrid />
          </VStack>
        )}
        {metric === 'lessons' && <Chart title="Lessons finished each week" kind="bar" points={perWeek(data.activity.filter(a => a.kind === 'lesson').map(a => a.at))} />}
        {metric === 'wins' && <Chart title="Wins shared each week" kind="bar" points={perWeek(data.wins.map(w => w.createdAt))} />}
      </VStack>

      <Grid columns={{minWidth: 300, max: 2}} gap={8}>
        <VStack gap={3}>
          <Text weight="semibold">Needs a nudge</Text>
          {nudge.length === 0 ? (
            <Text color="secondary">Everyone has been active this week.</Text>
          ) : (
            <List edge="outset">
              {nudge.map(({student, last}) => (
                <Item
                  key={student.id}
                  label={student.name}
                  description={last ? `Last active ${timeAgo(last)}` : 'Not active yet'}
                  startContent={<Nova look={lookOf(student)} isHeadOnly isStill size={32} />}
                />
              ))}
            </List>
          )}
        </VStack>
      </Grid>
      <MonthlyBreakdown />
    </VStack>
  );
}

function Chart({title, kind, points, height = 280}: {title: string; kind: 'area' | 'line' | 'bar'; points: Point[]; height?: number}) {
  const common = {data: points, margin: {top: 8, right: 8, bottom: 0, left: -20}};
  const parts = [
    <CartesianGrid key="g" vertical={false} stroke="var(--color-border)" strokeOpacity={0.6} />,
    <XAxis key="x" dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />,
    <YAxis key="y" allowDecimals={false} tick={axis} tickLine={false} axisLine={false} width={40} />,
    <Tooltip key="t" {...tooltip} formatter={v => [String(v ?? 0), title.split(' ')[0]]} />,
  ];
  return (
    <VStack gap={3}>
      <Text weight="semibold">{title}</Text>
      <ResponsiveContainer width="100%" height={height}>
        {kind === 'area' ? (
          <AreaChart {...common}>
            {parts}
            <Area type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2} fill={ACCENT} fillOpacity={0.12} dot={false} activeDot={{r: 5}} />
          </AreaChart>
        ) : kind === 'line' ? (
          <LineChart {...common}>
            {parts}
            <Line type="linear" dataKey="value" stroke={ACCENT} strokeWidth={2} dot={false} activeDot={{r: 5}} />
          </LineChart>
        ) : (
          <BarChart {...common}>
            {parts}
            <Bar dataKey="value" fill={ACCENT} radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        )}
      </ResponsiveContainer>
      <VisuallyHidden>
        {points.map(p => `${p.label}: ${p.value}`).join(', ')}
      </VisuallyHidden>
    </VStack>
  );
}

/** Last year of activity, one square a day, darker when more happened. */
function ActivityGrid() {
  const {data} = useStore();
  const {weeks, max} = dailyGrid(data);
  const cell = 12;
  const gap = 3;
  const days = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];
  const level = (n: number) => (n === 0 ? 0.08 : 0.25 + 0.75 * Math.min(1, n / max));
  return (
    <VStack gap={3}>
      <HStack hAlign="between">
        <Text weight="semibold">Daily activity</Text>
        <Text type="supporting" color="secondary">Last 12 months</Text>
      </HStack>
      <svg viewBox={`0 0 ${32 + weeks.length * (cell + gap)} ${7 * (cell + gap)}`} width="100%" role="img" aria-label="Daily activity over the last year">
        {days.map((d, i) => (
          <text key={i} x={0} y={i * (cell + gap) + cell - 2} fontSize="10" fill="var(--color-text-secondary)">{d}</text>
        ))}
        {weeks.map((week, w) =>
          week.map((c, d) =>
            c.count == null ? null : (
              <rect key={`${w}-${d}`} x={32 + w * (cell + gap)} y={d * (cell + gap)} width={cell} height={cell} rx={3} fill={ACCENT} fillOpacity={level(c.count)}>
                <title>{`${new Date(c.day).toLocaleDateString(undefined, {weekday: 'short', day: 'numeric', month: 'short'})}: ${c.count} ${c.count === 1 ? 'action' : 'actions'}`}</title>
              </rect>
            ),
          ),
        )}
      </svg>
    </VStack>
  );
}

export {firstName};
