import {useState} from 'react';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Affiliates} from './Affiliates';
import {Dashboard} from './Dashboard';
import {Enrol} from './Enrol';
import {Invite} from './Invite';
import {Plans} from './Plans';
import {Pricing} from './Pricing';

type Section = 'dashboard' | 'enrol' | 'plans' | 'invite' | 'pricing' | 'affiliates';
const sections: {id: Section; label: string}[] = [
  {id: 'dashboard', label: 'Dashboard'},
  {id: 'enrol', label: 'Add student'},
  {id: 'plans', label: 'Plans'},
  {id: 'invite', label: 'Invite'},
  {id: 'pricing', label: 'Pricing'},
  {id: 'affiliates', label: 'Affiliates'},
];

/** Running the school: numbers, invite link, pricing and affiliates. A sidebar on wide screens. */
export function AdminPage() {
  const [section, setSection] = useState<Section>('dashboard');
  const isWide = useMediaQuery('(min-width: 860px)');
  const body = (
    <>
      {section === 'dashboard' && <Dashboard />}
      {section === 'enrol' && <Enrol />}
      {section === 'plans' && <Plans />}
      {section === 'invite' && <Invite />}
      {section === 'pricing' && <Pricing />}
      {section === 'affiliates' && <Affiliates />}
    </>
  );
  if (!isWide) {
    return (
      <VStack gap={6}>
        <Selector label="Admin section" isLabelHidden value={section} onChange={v => v && setSection(v as Section)} options={sections.map(s => ({value: s.id, label: s.label}))} />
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
