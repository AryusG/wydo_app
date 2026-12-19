import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Center} from '@astryxdesign/core/Center';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Text} from '@astryxdesign/core/Text';
import {useStore} from '../data/store';
import type {CallEvent, Student} from '../data/types';
import {canJoin, countdown, downloadIcs, eventsFor, isOver, joinLabel, kindLabel, whenText} from '../shared/calendar';

/** The next call, big, then what's after it, or a month at a glance. Times are in the student's own time zone. */
export function CalendarTab({student}: {student: Student}) {
  const {data} = useStore();
  const [view, setView] = useState<'upcoming' | 'month'>('upcoming');
  const all = eventsFor(data, student.cohortId);
  const upcoming = all.filter(e => !isOver(e));
  const [next, ...later] = upcoming;

  return (
    <VStack gap={8} paddingBlockStart={2} className="wydo-stagger">
      <VStack gap={1}>
        <Heading level={1}>Calendar</Heading>
        <Text color="secondary">Live calls on Google Meet. Times are in your time zone.</Text>
      </VStack>
      <SegmentedControl label="View" layout="fill" value={view} onChange={v => setView(v as 'upcoming' | 'month')}>
        <SegmentedControlItem value="upcoming" label="Upcoming" />
        <SegmentedControlItem value="month" label="Month" />
      </SegmentedControl>
      {view === 'month' ? (
        <MonthView events={all} />
      ) : (
        <>
          {next ? (
            <Card elevation="med" padding={5}>
              <VStack gap={4}>
                <VStack gap={1}>
                  <HStack hAlign="between" gap={2}>
                    <Text type="supporting" weight="semibold" color="accent">{kindLabel[next.kind]}</Text>
                    <Text type="supporting" weight="semibold">{countdown(next)}</Text>
                  </HStack>
                  <Heading level={2}>{next.title}</Heading>
                  <Text color="secondary">{whenText(next)}</Text>
                </VStack>
                {next.description && <Text>{next.description}</Text>}
                <CallButtons e={next} />
              </VStack>
            </Card>
          ) : (
            <Text color="secondary">No calls planned right now. Your teacher will add the next one here.</Text>
          )}
          {later.length > 0 && (
            <VStack gap={2}>
              <Text weight="semibold">Coming up</Text>
              <List edge="flush">
                {later.map(e => (
                  <Item key={e.id} label={e.title} description={`${kindLabel[e.kind]} · ${whenText(e)}`} onClick={() => downloadIcs(e)} endContent={<Text type="supporting" color="secondary">{countdown(e)}</Text>} />
                ))}
              </List>
            </VStack>
          )}
        </>
      )}
    </VStack>
  );
}

function CallButtons({e}: {e: CallEvent}) {
  return (
    <VStack gap={2}>
      <Button
        variant="primary"
        size="lg"
        width="100%"
        label={canJoin(e) ? joinLabel(e) : e.link ? 'Join opens 15 min before' : 'Link coming soon'}
        isDisabled={!canJoin(e)}
        onClick={() => window.open(e.link, '_blank', 'noopener')}
      />
      {!isOver(e) && <Button variant="ghost" width="100%" label="Add to my calendar" onClick={() => downloadIcs(e)} />}
    </VStack>
  );
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A month grid. Days with a call get a dot; tap a day to see its calls underneath. */
function MonthView({events}: {events: CallEvent[]}) {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(dayKey(today));
  const byDay = new Map<string, CallEvent[]>();
  for (const e of events) {
    const k = dayKey(new Date(e.startsAt));
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  // Weeks start on Monday.
  const lead = (month.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({length: days}, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const shift = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const pickedEvents = byDay.get(picked) ?? [];
  const pickedDate = cells.find(d => d && dayKey(d) === picked);

  return (
    <VStack gap={5}>
      <HStack hAlign="between" vAlign="center">
        <IconButton label="Previous month" variant="ghost" icon={<Icon icon="chevronLeft" />} onClick={() => shift(-1)} />
        <Text weight="semibold">{month.toLocaleDateString(undefined, {month: 'long', year: 'numeric'})}</Text>
        <IconButton label="Next month" variant="ghost" icon={<Icon icon="chevronRight" />} onClick={() => shift(1)} />
      </HStack>
      <Grid columns={7} gap={1}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Center key={i} height={24}>
            <Text type="supporting" color="secondary">{d}</Text>
          </Center>
        ))}
        {cells.map((d, i) => {
          if (!d) return <Stack key={`x${i}`} />;
          const k = dayKey(d);
          const has = byDay.has(k);
          const isPicked = k === picked;
          const isToday = k === dayKey(today);
          return (
            <ClickableCard
              key={k}
              label={`${d.toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})}${has ? ', has a call' : ''}`}
              variant={has ? 'muted' : 'default'}
              elevation={isPicked ? 'low' : 'none'}
              className={isPicked ? 'month-day month-day-picked' : 'month-day'}
              padding={0}
              height={48}
              onClick={() => setPicked(k)}
            >
              <VStack hAlign="center" vAlign="center" gap={0.5} height="100%">
                <Text weight={isToday || isPicked ? 'semibold' : 'normal'} color={isToday ? 'accent' : 'primary'}>{d.getDate()}</Text>
                {has ? <StatusDot variant="accent" label="Call" /> : <Stack height={8} />}
              </VStack>
            </ClickableCard>
          );
        })}
      </Grid>
      {pickedDate && (
        <VStack gap={3}>
          <Text weight="semibold">{pickedDate.toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})}</Text>
          {pickedEvents.length === 0 ? (
            <Text color="secondary">No calls this day.</Text>
          ) : (
            pickedEvents.map(e => (
              <Card key={e.id} variant="muted" padding={4}>
                <VStack gap={3}>
                  <VStack gap={0.5}>
                    <Text type="supporting" weight="semibold" color="accent">{kindLabel[e.kind]}</Text>
                    <Text weight="semibold">{e.title}</Text>
                    <Text type="supporting" color="secondary">{whenText(e)} · {countdown(e)}</Text>
                  </VStack>
                  {!isOver(e) && <CallButtons e={e} />}
                </VStack>
              </Card>
            ))
          )}
        </VStack>
      )}
    </VStack>
  );
}
