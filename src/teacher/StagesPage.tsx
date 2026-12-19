import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {newId, useStore} from '../data/store';
import type {Stage} from '../data/types';

/**
 * Stages are the gates. A new student starts in the first one and sees only
 * what it opens. Finishing every lesson in a stage opens the next.
 */
export function StagesPage() {
  const {data, update} = useStore();
  const edit = (id: string, recipe: (s: Stage) => void) =>
    update(draft => {
      const s = draft.stages.find(x => x.id === id);
      if (s) recipe(s);
    });
  const move = (from: number, to: number) =>
    update(draft => {
      const [s] = draft.stages.splice(from, 1);
      draft.stages.splice(to, 0, s);
    });

  return (
    <VStack gap={5}>
      <HStack hAlign="between" vAlign="center">
        <Heading level={1}>Stages</Heading>
        <Button
          variant="primary"
          label="Add stage"
          onClick={() =>
            update(draft =>
              void draft.stages.push({id: newId('s'), title: `Stage ${draft.stages.length + 1}`, goal: '', courseIds: [], unlocksCommunity: false}),
            )
          }
        />
      </HStack>
      <Text color="secondary">
        New students start in the first stage and see only what it opens. When they finish every lesson in a stage, the next one opens with a short celebration.
      </Text>
      {data.stages.map((stage, index) => (
        <Card key={stage.id} padding={5}>
          <VStack gap={4}>
            <HStack hAlign="between" vAlign="center">
              <Text type="supporting" color="secondary" weight="semibold">Step {index + 1}</Text>
              <HStack gap={1}>
                <IconButton variant="ghost" size="sm" label="Move up" icon={<Icon icon="arrowUp" />} isDisabled={index === 0} onClick={() => move(index, index - 1)} />
                <IconButton variant="ghost" size="sm" label="Move down" icon={<Icon icon="arrowDown" />} isDisabled={index === data.stages.length - 1} onClick={() => move(index, index + 1)} />
                <IconButton
                  variant="ghost"
                  size="sm"
                  label="Remove stage"
                  icon={<Icon icon="close" />}
                  isDisabled={data.stages.length === 1}
                  onClick={() =>
                    update(draft => {
                      draft.stages.splice(index, 1);
                      draft.students.forEach(s => void (s.stageIndex = Math.min(s.stageIndex, draft.stages.length - 1)));
                    })
                  }
                />
              </HStack>
            </HStack>
            <TextInput label="Stage name" value={stage.title} onChange={v => edit(stage.id, s => void (s.title = v))} />
            <TextInput label="Goal the student sees" placeholder="One short line" value={stage.goal} onChange={v => edit(stage.id, s => void (s.goal = v))} />
            <VStack gap={2}>
              <Text weight="semibold">Opens these courses</Text>
              {data.courses.map(course => (
                <CheckboxInput
                  key={course.id}
                  label={course.title}
                  value={stage.courseIds.includes(course.id)}
                  onChange={checked =>
                    update(draft => {
                      // A course opens in one stage only, so ticking it here moves it.
                      draft.stages.forEach(s => void (s.courseIds = s.courseIds.filter(id => id !== course.id)));
                      if (checked) draft.stages.find(s => s.id === stage.id)?.courseIds.push(course.id);
                    })
                  }
                />
              ))}
            </VStack>
            <Switch label="Opens the community board" value={stage.unlocksCommunity} onChange={checked => edit(stage.id, s => void (s.unlocksCommunity = checked))} />
          </VStack>
        </Card>
      ))}
      <Card padding={5}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Text type="supporting" weight="semibold" color="accent">The outcome</Text>
            <Text color="secondary">Where every stage leads. Students see this at the end of their journey, even before the stages open.</Text>
          </VStack>
          <TextInput label="Outcome" value={data.outcome.title} onChange={v => update(d => void (d.outcome.title = v))} />
          <TextArea label="What it looks like when they get there" value={data.outcome.description} onChange={v => update(d => void (d.outcome.description = v))} rows={3} />
          <VStack gap={2}>
            <Text weight="semibold">Before and afters</Text>
            <Text type="supporting" color="secondary">Students send these in. They show under the outcome only once you switch them on.</Text>
            <List edge="outset">
              {data.transformations.map(t => (
                <Item
                  key={t.id}
                  label={t.name}
                  description={t.note || (t.isShown ? 'Shown to students' : 'Waiting for you')}
                  endContent={
                    <HStack gap={2} vAlign="center">
                      <Switch label="Show" isLabelHidden value={t.isShown} onChange={on => update(d => void (d.transformations.find(x => x.id === t.id)!.isShown = on))} />
                      <IconButton variant="ghost" size="sm" label={`Delete ${t.name}`} icon={<Icon icon="close" />} onClick={() => update(d => void (d.transformations = d.transformations.filter(x => x.id !== t.id)))} />
                    </HStack>
                  }
                />
              ))}
            </List>
          </VStack>
        </VStack>
      </Card>
    </VStack>
  );
}