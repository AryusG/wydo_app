import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {useStore} from '../data/store';
import {MonthView} from '../shared/MonthView';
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
        <MonthView
          events={all}
          renderDay={(date, dayEvents) => (
            <VStack gap={3}>
              <Text weight="semibold">{date.toLocaleDateString(undefined, {weekday: 'long', day: 'numeric', month: 'long'})}</Text>
              {dayEvents.length === 0 ? (
                <Text color="secondary">No calls this day.</Text>
              ) : (
                dayEvents.map(e => (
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
        />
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
