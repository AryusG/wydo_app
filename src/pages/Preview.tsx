import {useState} from 'react';
import {Layout, LayoutContent} from '@astryxdesign/core';
import {Theme} from '@astryxdesign/core/theme';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {HStack, Stack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {themes, defaultThemeSlug} from '../astryx-themes';

/** One sample of the theme: a node card from the student roadmap. */
function Sample() {
  const [note, setNote] = useState('');
  const [last, setLast] = useState('');
  return (
    <Stack gap={4} padding={6}>
      <Heading level={2}>Bow hold basics</Heading>
      <Text color="secondary">
        Learn a relaxed bow hold so the sound stays even from frog to tip.
      </Text>
      <ProgressBar label="Roadmap progress" value={40} hasValueLabel />
      <Card>
        <Stack gap={3}>
          <Heading level={3}>Check: spot the right bow hold</Heading>
          <Text>Watch four short clips and pick the ones that are correct.</Text>
          <TextInput label="Note to your teacher" value={note} onChange={setNote} placeholder="Optional" />
          <HStack gap={2}>
            <Button variant="primary" label="Start check" onClick={() => setLast('Start check')} />
            <Button label="Drill down" onClick={() => setLast('Drill down')} />
            <Button variant="ghost" label="Zoom in" onClick={() => setLast('Zoom in')} />
          </HStack>
          {last && <Text type="supporting" color="secondary">You pressed {last}.</Text>}
        </Stack>
      </Card>
      <Banner status="success" title="Check passed at 100%" collapsible={false} />
      <Banner status="error" title="Not quite. Retry, or drill down to an easier node." collapsible={false} />
    </Stack>
  );
}

export default function Page() {
  const initialMode = new URLSearchParams(window.location.search).get('mode') === 'dark' ? 'dark' : 'light';
  const [mode, setMode] = useState<'light' | 'dark'>(initialMode);
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      <Layout
        content={
          <LayoutContent role="main">
            <Stack maxWidth={560}>
              <HStack paddingInline={6} paddingBlockStart={6}>
                <Button
                  size="sm"
                  label={mode === 'light' ? 'Show dark mode' : 'Show light mode'}
                  onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}
                />
              </HStack>
              <Sample />
            </Stack>
          </LayoutContent>
        }
      />
    </Theme>
  );
}
