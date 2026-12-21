import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import '../../shared/prose.css';
import {render, SAMPLE_DATA, TEMPLATE_INFO, type TemplateId} from '../../notifications/templates';

const settingText = {always: 'Always sent', updates: 'Students can turn off', reminders: 'Students can turn off'} as const;

/**
 * Every email the app sends, with a preview using example data. The app
 * also shows each one as an in-app notification. Test mode: nothing is sent
 * until an email provider is set up.
 */
export function Emails() {
  const ids = Object.keys(TEMPLATE_INFO) as TemplateId[];
  const [selected, setSelected] = useState<TemplateId>('welcome');
  const email = render(selected, SAMPLE_DATA[selected] as never);

  return (
    <VStack gap={8}>
      <VStack gap={1}>
        <Heading level={1}>Emails</Heading>
        <Text color="secondary">What students get, and when. Each one also shows in their notifications. Test mode: emails are written but not sent yet.</Text>
      </VStack>
      <List edge="flush">
        {ids.map(id => (
          <Item key={id} label={TEMPLATE_INFO[id].label} description={`${TEMPLATE_INFO[id].when} ${settingText[TEMPLATE_INFO[id].setting]}.`} isSelected={selected === id} onClick={() => setSelected(id)} />
        ))}
      </List>
      <VStack gap={3}>
        <Text type="supporting" color="secondary">Subject</Text>
        <Text weight="semibold">{email.subject}</Text>
        <Card variant="muted" padding={0}>
          <iframe title={`${TEMPLATE_INFO[selected].label} email preview`} sandbox="" srcDoc={email.html} className="wydo-embed wydo-email-preview" />
        </Card>
      </VStack>
    </VStack>
  );
}
