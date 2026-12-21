import {useState, type ReactNode} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {findStudent, firstName} from '../data/access';
import {ReadOnly} from '../data/readOnly';
import {useStore} from '../data/store';
import {PreviewBarContext} from '../student/previewBar';
import {StudentApp} from '../student/StudentApp';

/**
 * What a parent sees when they sign in: their child's own student view, read
 * only. Nothing they tap is saved, and the community is hidden because it
 * holds other students' posts. With more than one child, a switch at the top.
 *
 * The caller (the signed-in app) passes the children this parent is linked to,
 * and anything extra for the bar, such as a sign-out button.
 */
export function ParentApp({childIds, endContent}: {childIds: string[]; endContent?: ReactNode}) {
  const {data} = useStore();
  const children = childIds.map(id => findStudent(data, id)).filter(s => s != null);
  const [activeId, setActiveId] = useState(children[0]?.id ?? null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const child = children.find(c => c.id === activeId) ?? children[0];

  if (!child) {
    return (
      <Stack padding={8}>
        <VStack gap={3}>
          <Text weight="semibold">No student is linked to your account yet.</Text>
          <Text color="secondary">Ask the school to link your child, then sign in again.</Text>
          {endContent}
        </VStack>
      </Stack>
    );
  }

  const bar = (
    <Stack className="preview-bar" paddingInline={3} paddingBlockStart={2} paddingBlockEnd={4}>
      <HStack gap={2} vAlign="center">
        <StackItem size="fill">
          <Text type="supporting" weight="semibold" maxLines={1}>
            {`${firstName(child.name)}'s progress. Read only.`}
          </Text>
        </StackItem>
        {children.length > 1 && <Button size="sm" variant="ghost" label="Switch child" onClick={() => setIsPickerOpen(true)} />}
        {endContent}
      </HStack>
    </Stack>
  );

  return (
    <PreviewBarContext.Provider value={bar}>
      <ReadOnly>
        <StudentApp key={child.id} studentId={child.id} isPreview={false} />
      </ReadOnly>
      <Dialog isOpen={isPickerOpen} onOpenChange={setIsPickerOpen} width={420} padding={5}>
        <VStack gap={4}>
          <DialogHeader title="Switch child" onOpenChange={setIsPickerOpen} />
          <List edge="flush">
            {children.map(c => (
              <Item
                key={c.id}
                label={c.name}
                isSelected={c.id === child.id}
                startContent={<Avatar name={c.name} size="sm" tooltip={false} />}
                onClick={() => {
                  setActiveId(c.id);
                  setIsPickerOpen(false);
                }}
              />
            ))}
          </List>
        </VStack>
      </Dialog>
    </PreviewBarContext.Provider>
  );
}
