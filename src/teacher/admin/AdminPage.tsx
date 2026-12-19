import {useState} from 'react';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Affiliates} from './Affiliates';
import {Dashboard} from './Dashboard';
import {Invite} from './Invite';
import {Pricing} from './Pricing';
import {Records} from './Records';

type Section = 'dashboard' | 'records' | 'invite' | 'pricing' | 'affiliates';
const sections: {id: Section; label: string}[] = [
  {id: 'dashboard', label: 'Dashboard'},
  {id: 'records', label: 'Records'},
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
      {section === 'records' && <Records />}
      {section === 'invite' && <Invite />}
      {section === 'pricing' && <Pricing />}
      {section === 'affiliates' && <Affiliates />}
    </>
  );
  if (!isWide) {
    return (
      <VStack gap={6}>
        <SegmentedControl label="Admin section" layout="fill" size="sm" value={section} onChange={v => setSection(v as Section)}>
          {sections.map(s => (
            <SegmentedControlItem key={s.id} value={s.id} label={s.label} />
          ))}
        </SegmentedControl>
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
