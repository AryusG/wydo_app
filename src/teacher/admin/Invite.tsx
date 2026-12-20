import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

export const JOIN_URL = 'https://wydo.app/join';

/** Copies text and briefly says so on the button. */
export function CopyButton({text, label = 'Copy', variant = 'primary'}: {text: string; label?: string; variant?: 'primary' | 'secondary'}) {
  const [isCopied, setIsCopied] = useState(false);
  return (
    <Button
      variant={variant}
      label={isCopied ? 'Copied' : label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).catch(() => undefined);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 1500);
      }}
    />
  );
}

export function Invite() {
  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={1}>Invite</Heading>
        <Text color="secondary">Your join page. Put it in your bio, your videos, everywhere.</Text>
      </VStack>
      <Card variant="muted" padding={3}>
        <HStack gap={3} vAlign="center">
          <StackItem size="fill">
            <Text weight="semibold" color="accent" maxLines={1}>{JOIN_URL}</Text>
          </StackItem>
          <CopyButton text={JOIN_URL} />
        </HStack>
      </Card>
      <Text type="supporting" color="secondary">Prototype: this link is a placeholder until the app is live.</Text>
    </VStack>
  );
}
