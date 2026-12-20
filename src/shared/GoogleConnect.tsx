import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {useStore} from '../data/store';
import {connectGoogle, isGoogleConnected} from './meet';

/** Connect Google once, and every call gets its own Meet link automatically. */
export function GoogleConnect({isCompact = false}: {isCompact?: boolean}) {
  const {data, update} = useStore();
  const isOn = isGoogleConnected(data);
  if (isCompact)
    return isOn ? (
      <Button variant="ghost" label="Google Meet connected" onClick={() => update(d => void (d.google = {isConnected: false}))} tooltip="Disconnect" />
    ) : (
      <Button label="Connect Google Meet" onClick={() => update(connectGoogle)} />
    );
  return (
    <Card padding={4} elevation="none" className="post-card">
      <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
        <VStack gap={1}>
          <Text weight="semibold">{isOn ? 'Google Meet is connected' : 'Connect Google Meet'}</Text>
          <Text size="sm" color="secondary">
            {isOn ? 'Every call gets its own Meet link automatically.' : 'Connect once and every call gets a Meet link automatically. No pasting.'}
          </Text>
        </VStack>
        {isOn ? (
          <Button size="sm" variant="ghost" label="Disconnect" onClick={() => update(d => void (d.google = {isConnected: false}))} />
        ) : (
          <Button size="sm" variant="primary" label="Connect" onClick={() => update(connectGoogle)} />
        )}
      </HStack>
    </Card>
  );
}
