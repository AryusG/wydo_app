import {useState} from 'react';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Affiliates} from './Affiliates';
import {Challenge} from './Challenge';
import {Emails} from './Emails';
import {Enrol} from './Enrol';
import {Invite} from './Invite';
import {Plans} from './Plans';
import {Pricing} from './Pricing';

type Section = 'enrol' | 'plans' | 'challenge' | 'invite' | 'pricing' | 'affiliates' | 'emails';
const sections: {id: Section; label: string}[] = [
  {id: 'enrol', label: 'Add student'},
  {id: 'plans', label: 'Plans'},
  {id: 'challenge', label: 'Challenge'},
  {id: 'invite', label: 'Invite'},
  {id: 'pricing', label: 'Pricing'},
  {id: 'affiliates', label: 'Affiliates'},
  {id: 'emails', label: 'Emails'},
];

/** Selling and enrolling: add a student on a call, plans, invite link, pricing and affiliates. A sidebar on wide screens. */
export function AdminPage() {
  const [section, setSection] = useState<Section>('enrol');
  const isWide = useMediaQuery('(min-width: 860px)');
  const body = (
    <>
      {section === 'enrol' && <Enrol />}
      {section === 'plans' && <Plans />}
      {section === 'challenge' && <Challenge />}
      {section === 'invite' && <Invite />}
      {section === 'pricing' && <Pricing />}
      {section === 'affiliates' && <Affiliates />}
      {section === 'emails' && <Emails />}
    </>
  );
  if (!isWide) {
    return (
      <VStack gap={6}>
        <Selector label="Sales section" isLabelHidden value={section} onChange={v => v && setSection(v as Section)} options={sections.map(s => ({value: s.id, label: s.label}))} />
        {body}
      </VStack>
    );
  }
  return (
    <HStack gap={10} vAlign="start">
      <Stack width={200} className="no-shrink">
        <List edge="flush">
          {sections.map(s => (
            <Item key={s.id} label={s.label} isSelected={section === s.id} onClick={() => setSection(s.id)} />
          ))}
        </List>
      </Stack>
      <StackItem size="fill">{body}</StackItem>
    </HStack>
  );
}
