import {useState, type ReactNode} from 'react';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Grid} from '@astryxdesign/core/Grid';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Center} from '@astryxdesign/core/Center';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Text} from '@astryxdesign/core/Text';
import type {CallEvent} from '../data/types';

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * A month grid, weeks starting Monday. Days with a call get a dot; tap a day
 * to see what's on it underneath. Each view decides how a day's calls show.
 */
export function MonthView({events, renderDay}: {events: CallEvent[]; renderDay: (date: Date, events: CallEvent[]) => ReactNode}) {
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
      {pickedDate && renderDay(pickedDate, pickedEvents)}
    </VStack>
  );
}
