import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {hasCommunity, stageCourses} from '../data/access';
import {useStore} from '../data/store';
import type {Student} from '../data/types';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import {voice} from '../guide/voice';
import {BookIcon, ChatIcon} from '../shared/icons';
import {FocusScreen} from './FocusScreen';

/** The moment a stage opens: a celebration, what's new, and nothing else. */
export function UnlockScreen({student, onDone}: {student: Student; onDone: () => void}) {
  const {data} = useStore();
  const index = student.justUnlockedStageIndex ?? student.stageIndex;
  const stage = data.stages[index];
  const newCourses = stageCourses(data, student, index);
  const opensCommunity = stage?.unlocksCommunity && hasCommunity(data, student);

  return (
    <FocusScreen screenKey="unlock" direction="up" primaryLabel="Let's go" onPrimary={onDone}>
      <Confetti count={90} />
      <VStack gap={6} vAlign="center" minHeight="58dvh">
        <VStack gap={1} hAlign="center">
          <Text color="accent" weight="semibold">Unlocked</Text>
          <Heading level={1} type="display-3" justify="center">{stage?.title ?? 'Next stage'}</Heading>
          {stage?.goal && <Text color="secondary" justify="center">{stage.goal}</Text>}
        </VStack>
        <Guide layout="stage" mood="cheer" line={voice.unlock} size={140} />
        {(newCourses.length > 0 || opensCommunity) && (
          <List edge="flush" header={<Text weight="semibold">New for you</Text>}>
            {newCourses.map(c => (
              <Item key={c.id} label={c.title} startContent={<Icon icon={BookIcon} color="accent" />} />
            ))}
            {opensCommunity && <Item label="Community" startContent={<Icon icon={ChatIcon} color="accent" />} />}
          </List>
        )}
      </VStack>
    </FocusScreen>
  );
}
