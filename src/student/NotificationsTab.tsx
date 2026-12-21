import {useEffect, useState} from 'react';
import {Center} from '@astryxdesign/core/Center';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {lookOf} from '../data/access';
import {noticesFor, type Notice} from '../data/notifications';
import {useStore} from '../data/store';
import type {Student} from '../data/types';
import {Nova, guideLook} from '../guide/Nova';
import {useEmailSettings, type useServerNotifications} from '../notifications/api';
import {timeAgo} from '../shared/format';

/**
 * What's new, newest first: what the demo data works out (calls, replies,
 * wins) plus anything stored for the signed-in user (welcome, receipts,
 * reviewed videos, reminders). Opening the tab marks it all as seen, but this
 * visit still shows what was new.
 */
export function NotificationsTab({student, server, onGo}: {student: Student; server: ReturnType<typeof useServerNotifications>; onGo: (target: Notice['target']) => void}) {
  const {data, updateStudent} = useStore();
  const [seenBefore] = useState(student.notificationsReadAt ?? 0);
  // Stored ones that were unread when they reached this screen stay marked New for this visit.
  const [unreadIds] = useState(() => new Set<string>());
  const notices = [...noticesFor(data, student), ...server.notices].sort((a, b) => b.at - a.at);
  const {markAllRead, unread} = server;

  useEffect(() => {
    updateStudent(student.id, s => void (s.notificationsReadAt = Date.now()));
  }, [student.id, updateStudent]);

  useEffect(() => {
    if (unread === 0) return;
    for (const n of server.notices) if (!n.isRead) unreadIds.add(n.id);
    void markAllRead();
  }, [unread, server.notices, unreadIds, markAllRead]);

  const isNew = (n: Notice) => (n.id.startsWith('db-') ? unreadIds.has(n.id) : n.at > seenBefore);

  return (
    <VStack gap={8} paddingBlockStart={2}>
      <Heading level={1}>Notifications</Heading>
      {notices.length === 0 ? (
        <Text color="secondary">Nothing new yet. Replies, reviewed videos, wins in your stage and upcoming calls show up here.</Text>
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
                endContent={isNew(n) ? <StatusDot variant="accent" label="New" /> : undefined}
                onClick={() => onGo(n.target)}
              />
            );
          })}
        </List>
      )}
      {server.isSignedIn && <EmailChoices />}
    </VStack>
  );
}

/** Which emails to get. Receipts and account emails always go. */
function EmailChoices() {
  const {settings, change} = useEmailSettings();
  if (!settings) return null;
  return (
    <VStack gap={4}>
      <Heading level={2}>Emails</Heading>
      <Switch label="Reviewed videos" description="When your teacher passes a recording or sends it back with a note." value={settings.email_updates} onChange={v => void change({email_updates: v})} />
      <Switch label="Reminders" description="Practice nudges and calls coming up." value={settings.email_reminders} onChange={v => void change({email_reminders: v})} />
      <Text type="supporting" color="secondary">Receipts and account emails always come through.</Text>
    </VStack>
  );
}
