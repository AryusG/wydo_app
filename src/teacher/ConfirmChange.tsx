import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';

export const CONFIRM_WORD = 'CHANGE';

/** A change waiting for the admin to type CHANGE. */
export type PendingChange = {title: string; lines: string[]; actionLabel: string; isDestructive?: boolean; apply: () => void};

/**
 * Guards changes to real students. The admin sees exactly what will change and
 * has to type CHANGE before it happens, so a stray click never moves anyone.
 */
export function ConfirmChange({change, onClose}: {change: PendingChange | null; onClose: () => void}) {
  const [typed, setTyped] = useState('');
  const isReady = typed.trim() === CONFIRM_WORD;
  const close = () => {
    setTyped('');
    onClose();
  };
  const confirm = () => {
    if (!change || !isReady) return;
    change.apply();
    close();
  };
  return (
    <Dialog isOpen={change != null} onOpenChange={open => !open && close()} width={440} padding={5} purpose="form">
      {change && (
        <VStack gap={5}>
          <DialogHeader title={change.title} subtitle="This changes what a real student can see." onOpenChange={open => !open && close()} />
          <VStack gap={2}>
            {change.lines.map(line => (
              <Text key={line}>{line}</Text>
            ))}
          </VStack>
          <TextInput
            label={`Type ${CONFIRM_WORD} to confirm`}
            placeholder={CONFIRM_WORD}
            value={typed}
            onChange={setTyped}
            hasAutoFocus
          />
          <HStack gap={2} hAlign="end">
            <Button variant="ghost" label="Cancel" onClick={close} />
            <Button variant={change.isDestructive ? 'destructive' : 'primary'} label={change.actionLabel} isDisabled={!isReady} onClick={confirm} />
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}
