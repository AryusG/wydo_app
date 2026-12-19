import {useState} from 'react';
import {Center} from '@astryxdesign/core/Center';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import type {Look} from '../data/types';
import {lookColors, Nova} from '../guide/Nova';

const hats: {value: Look['hat']; label: string}[] = [
  {value: 'bandana', label: 'Bandana'},
  {value: 'beanie', label: 'Beanie'},
  {value: 'bow', label: 'Bow'},
  {value: 'crown', label: 'Crown'},
  {value: 'none', label: 'No hat'},
];
const colors: {value: Look['color']; label: string}[] = [
  {value: 'purple', label: 'Purple'},
  {value: 'rose', label: 'Rose'},
  {value: 'green', label: 'Green'},
  {value: 'sky', label: 'Sky'},
  {value: 'sun', label: 'Sun'},
  {value: 'ink', label: 'Ink'},
];
const hairs: {value: Look['hair']; label: string}[] = [
  {value: 'pigtails', label: 'Pigtails'},
  {value: 'none', label: 'Short'},
];

type Part = 'hat' | 'color' | 'hair';

/**
 * Make your own character in the guide's hand-drawn style. One part at a
 * time: pick hat, colour or hair, then choose from a small row of options.
 */
export function CharacterBuilder({look, onChange}: {look: Look; onChange: (look: Look) => void}) {
  const [part, setPart] = useState<Part>('hat');
  const set = <K extends keyof Look>(key: K, value: Look[K]) => onChange({...look, [key]: value});

  return (
    <VStack gap={5}>
      <Center>
        <Nova key={`${look.hat}${look.color}${look.hair}`} mood="cheer" look={look} size={150} />
      </Center>
      <SegmentedControl label="Part" layout="fill" value={part} onChange={v => setPart(v as Part)}>
        <SegmentedControlItem value="hat" label="Hat" />
        <SegmentedControlItem value="color" label="Colour" />
        <SegmentedControlItem value="hair" label="Hair" />
      </SegmentedControl>
      {part === 'hat' && (
        <SelectableCardGroup label="Hat" isLabelHidden value={look.hat} onChange={v => set('hat', v as Look['hat'])}>
          {hats.map(h => (
            <SelectableCard key={h.value} value={h.value} label={h.label} padding={2}>
              <VStack hAlign="center" gap={1}>
                <Nova look={{...look, hat: h.value}} isHeadOnly isStill size={56} />
                <Text type="supporting">{h.label}</Text>
              </VStack>
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      )}
      {part === 'color' && (
        <SelectableCardGroup label="Colour" isLabelHidden value={look.color} onChange={v => set('color', v as Look['color'])}>
          {colors.map(c => (
            <SelectableCard key={c.value} value={c.value} label={c.label} padding={3}>
              <VStack hAlign="center" gap={1}>
                <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
                  <circle cx="18" cy="18" r="15" fill={lookColors[c.value]} stroke="#111" strokeWidth="3" />
                </svg>
                <Text type="supporting">{c.label}</Text>
              </VStack>
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      )}
      {part === 'hair' && (
        <SelectableCardGroup label="Hair" isLabelHidden value={look.hair} onChange={v => set('hair', v as Look['hair'])}>
          {hairs.map(h => (
            <SelectableCard key={h.value} value={h.value} label={h.label} padding={2}>
              <VStack hAlign="center" gap={1}>
                <Nova look={{...look, hair: h.value}} isHeadOnly isStill size={64} />
                <Text type="supporting">{h.label}</Text>
              </VStack>
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      )}
    </VStack>
  );
}
