import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {useStore} from '../data/store';
import type {Student} from '../data/types';
import {canJoin, countdown, downloadIcs, eventsFor, isOver, kindLabel, whenText} from '../shared/calendar';

/** The next call, big, then what's after it. Times are in the student's own time zone. */
export function CalendarTab({student}: {student: Student}) {
  const {data} = useStore();
  const upcoming = eventsFor(data, student.cohortId).filter(e => !isOver(e));
  const [next, ...later] = upcoming;

  return (
    <VStack gap={6} paddingBlockStart={2} className="wydo-stagger">
      <VStack gap={1}>
        <Heading level={1}>Calendar</Heading>
        <Text color="secondary">Live calls with your teacher. Times are in your time zone.</Text>
      </VStack>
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
            <VStack gap={2}>
              <Button
                variant="primary"
                size="lg"
                width="100%"
                label={canJoin(next) ? 'Join now' : next.link ? 'Join opens 15 min before' : 'Link coming soon'}
                isDisabled={!canJoin(next)}
                onClick={() => window.open(next.link, '_blank', 'noopener')}
              />
              <Button variant="ghost" width="100%" label="Add to my calendar" onClick={() => downloadIcs(next)} />
            </VStack>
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
    </VStack>
  );
}
