import {useEffect, useState} from 'react';
import {Center} from '@astryxdesign/core/Center';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {lookOf} from '../data/access';
import {noticesFor, type Notice} from '../data/notifications';
import {useRecordings} from '../data/RecordingsProvider';
import {useStore} from '../data/store';
import type {Student} from '../data/types';
import {Nova, guideLook} from '../guide/Nova';
import {timeAgo} from '../shared/format';

/** What's new, newest first. Opening the tab marks it all as seen, but this visit still shows what was new. */
export function NotificationsTab({student, onGo}: {student: Student; onGo: (target: Notice['target']) => void}) {
  const {data, updateStudent} = useStore();
  const [seenBefore] = useState(student.notificationsReadAt ?? 0);
  const {list: recordings} = useRecordings();
  const notices = noticesFor(data, student, Date.now(), recordings);

  useEffect(() => {
    updateStudent(student.id, s => void (s.notificationsReadAt = Date.now()));
  }, [student.id, updateStudent]);

  return (
    <VStack gap={8} paddingBlockStart={2}>
      <Heading level={1}>Notifications</Heading>
      {notices.length === 0 ? (
        <Text color="secondary">Nothing new yet. Replies, wins in your stage and upcoming calls show up here.</Text>
      ) : (
        <List edge="flush">
          {notices.map(n => {
            const from = data.students.find(s => s.id === n.fromId);
            return (
              <Item
                key={n.id}
                label={n.text}
                description={timeAgo(n.at)}
                startContent={
                  <Center width={40} height={40}>
                    <Nova look={from ? lookOf(from) : guideLook} isHeadOnly isStill size={36} />
                  </Center>
                }
                endContent={n.at > seenBefore ? <StatusDot variant="accent" label="New" /> : undefined}
                onClick={() => onGo(n.target)}
              />
            );
          })}
        </List>
      )}
    </VStack>
  );
}
