import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {challenge} from '../../challenge/config';
import {CopyButton} from './Invite';

export const CHALLENGE_URL = 'https://app.wydo.uk/challenge';

/** The public sign-up challenge: its link for the landing page, and a way to try it. */
export function Challenge() {
  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={1}>Sign-up challenge</Heading>
        <Text color="secondary">
          A sight-reading challenge anyone can take, no login. {challenge.count} notes, {challenge.secondsPerNote} seconds each, and every one must be right to pass.
        </Text>
      </VStack>
      <Card variant="muted" padding={3}>
        <HStack gap={3} vAlign="center">
          <StackItem size="fill">
            <Text weight="semibold" color="accent" maxLines={1}>{CHALLENGE_URL}</Text>
          </StackItem>
          <CopyButton text={CHALLENGE_URL} />
        </HStack>
      </Card>
      <HStack>
        <Button variant="primary" label="Try the challenge" onClick={() => (window.location.hash = '/challenge')} />
      </HStack>
      <Text type="supporting" color="secondary">
        Link to it from your landing page. The notes, count and time per note are set in the app's challenge settings (src/challenge/config.ts).
      </Text>
    </VStack>
  );
}
