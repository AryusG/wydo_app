import {useState} from 'react';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Affiliates} from './Affiliates';
import {Challenge} from './Challenge';
import {Enrol} from './Enrol';
import {Invite} from './Invite';
import {Missions} from './Missions';
import {Plans} from './Plans';
import {Pricing} from './Pricing';

type Section = 'enrol' | 'plans' | 'missions' | 'challenge' | 'invite' | 'pricing' | 'affiliates';
const sections: {id: Section; label: string}[] = [
  {id: 'enrol', label: 'Add student'},
  {id: 'plans', label: 'Plans'},
  {id: 'missions', label: 'Missions'},
  {id: 'challenge', label: 'Challenge'},
  {id: 'invite', label: 'Invite'},
  {id: 'pricing', label: 'Pricing'},
  {id: 'affiliates', label: 'Affiliates'},
];

/** Selling and enrolling: add a student on a call, plans, invite link, pricing and affiliates. A sidebar on wide screens. */
export function AdminPage() {
  const [section, setSection] = useState<Section>('enrol');
  const isWide = useMediaQuery('(min-width: 860px)');
  const body = (
    <>
      {section === 'enrol' && <Enrol />}
      {section === 'plans' && <Plans />}
      {section === 'missions' && <Missions />}
      {section === 'challenge' && <Challenge />}
      {section === 'invite' && <Invite />}
      {section === 'pricing' && <Pricing />}
      {section === 'affiliates' && <Affiliates />}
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
