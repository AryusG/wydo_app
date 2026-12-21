import {useCallback, useEffect, useState} from 'react';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {cancelInvite, grantAdmin, listAdmins, removeAdmin, type Admin, type AdminList} from '../auth/admins';
import {useAuth} from '../auth/session';

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Settings: who else can run the school, and your own account. */
export function SettingsPage() {
  return (
    <VStack gap={10}>
      <Admins />
      <Account />
    </VStack>
  );
}

function Admins() {
  const auth = useAuth();
  const [list, setList] = useState<AdminList | null>(null);
  const [email, setEmail] = useState('');
  const [note, setNote] = useState<{status: 'success' | 'error'; text: string} | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [removing, setRemoving] = useState<Admin | null>(null);

  const refresh = useCallback(() => {
    listAdmins()
      .then(setList)
      .catch((e: Error) => setNote({status: 'error', text: e.message}));
  }, []);
  useEffect(refresh, [refresh]);

  const add = async () => {
    if (!isEmail(email)) return setNote({status: 'error', text: 'Enter an email address.'});
    setIsBusy(true);
    try {
      const text = await grantAdmin(email, auth.profile?.id ?? '');
      setNote({status: 'success', text});
      setEmail('');
      refresh();
    } catch (e) {
      setNote({status: 'error', text: (e as Error).message});
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={1}>Admins</Heading>
        <Text color="secondary">Admins see the admin view: every student, the Learning Map, sales and the dashboard. Give access only to people you trust.</Text>
      </VStack>

      <HStack gap={2} vAlign="end">
        <StackItem size="fill">
          <TextInput label="Add an admin by email" type="email" value={email} onChange={setEmail} placeholder="name@example.com" autoCapitalize="none" inputMode="email" onEnter={add} />
        </StackItem>
        <Button label="Give access" variant="primary" isLoading={isBusy} onClick={add} />
      </HStack>
      {note && <Banner status={note.status} title={note.text} isDismissable onDismiss={() => setNote(null)} />}

      {list && (
        <List edge="flush">
          {list.admins.map(a => {
            const isMe = a.id === auth.profile?.id;
            return (
              <Item
                key={a.id}
                label={a.name || a.email}
                description={a.email}
                startContent={<Avatar name={a.name || a.email} size="sm" tooltip={false} />}
                endContent={
                  a.isOwner ? (
                    <Badge label="Owner" />
                  ) : isMe ? (
                    <Text type="supporting" color="secondary">You</Text>
                  ) : (
                    <Button size="sm" variant="ghost" label="Remove" onClick={() => setRemoving(a)} />
                  )
                }
              />
            );
          })}
          {list.invites.map(i => (
            <Item
              key={i.email}
              label={i.email}
              description="Invited. Becomes an admin when they create an account."
              startContent={<Avatar name={i.email} size="sm" tooltip={false} />}
              endContent={
                <Button
                  size="sm"
                  variant="ghost"
                  label="Cancel"
                  onClick={() =>
                    cancelInvite(i.email)
                      .then(refresh)
                      .catch((e: Error) => setNote({status: 'error', text: e.message}))
                  }
                />
              }
            />
          ))}
        </List>
      )}

      <Dialog isOpen={removing != null} onOpenChange={open => !open && setRemoving(null)} width={420} padding={5}>
        {removing && (
          <VStack gap={5}>
            <DialogHeader title={`Remove ${removing.name || removing.email}?`} subtitle="They keep their account but lose the admin view straight away. You can add them back any time." onOpenChange={() => setRemoving(null)} />
            <HStack gap={2} hAlign="end">
              <Button variant="ghost" label="Keep" onClick={() => setRemoving(null)} />
              <Button
                variant="destructive"
                label="Remove admin"
                onClick={() => {
                  const who = removing;
                  setRemoving(null);
                  removeAdmin(who.id)
                    .then(() => {
                      setNote({status: 'success', text: `${who.email} is no longer an admin.`});
                      refresh();
                    })
                    .catch((e: Error) => setNote({status: 'error', text: e.message}));
                }}
              />
            </HStack>
          </VStack>
        )}
      </Dialog>
    </VStack>
  );
}

function Account() {
  const auth = useAuth();
  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Heading level={2}>Your account</Heading>
        <Text color="secondary">{auth.mode === 'demo' ? 'Preview: sign-in is pretend and data stays in this browser.' : `Signed in as ${auth.profile?.email}.`}</Text>
      </VStack>
      <HStack>
        <Button label="Sign out" variant="secondary" onClick={() => void auth.signOut()} />
      </HStack>
    </VStack>
  );
}
