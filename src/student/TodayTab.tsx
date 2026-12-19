import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {firstName, nextStep, stageCourses, stageProgress, lessonsOf} from '../data/access';
import {useStore} from '../data/store';
import type {Lesson, Student} from '../data/types';
import {Guide} from '../guide/Guide';
import {pick, voice} from '../guide/voice';
import {LockIcon, PlayIcon} from '../shared/icons';
import {ExtraHelp} from './ExtraHelp';
import {JourneyStrip} from './Journey';

/**
 * Home: Nova says one thing, and the path for this stage shows where you are.
 * Only the current step is big and alive; done steps are calm, later ones wait.
 */
export function TodayTab({student, onStart, onOpenJourney}: {student: Student; onStart: (lessonId: string) => void; onOpenJourney: () => void}) {
  const {data} = useStore();
  const stage = data.stages[student.stageIndex];
  const next = nextStep(data, student);
  const {done, total} = stageProgress(data, student);
  const isLastStage = student.stageIndex >= data.stages.length - 1;
  const isFinished = isLastStage && total > 0 && done === total;
  const path: Lesson[] = stageCourses(data, student, student.stageIndex).flatMap(c => lessonsOf(c));
  const struggled = next && (student.struggledLessonIds ?? []).includes(next.lesson.id);
  const today = new Date().toDateString();

  const line = !next
    ? isFinished ? voice.finished : voice.caughtUp
    : struggled ? voice.todayAfterStruggle(next.lesson.title) : pick(voice.today, `${student.id}${today}${done}`);

  return (
    <VStack gap={8} paddingBlockStart={2} className="wydo-stagger">
      <Guide mood={struggled ? 'believe' : next ? 'happy' : 'proud'} line={line} />
      <JourneyStrip student={student} onOpen={onOpenJourney} />
      <VStack gap={2}>
        <Text color="secondary">Hi {firstName(student.name)}</Text>
        <Heading level={1}>{stage?.title ?? 'Your path'}</Heading>
        {stage?.goal && <Text color="secondary">{stage.goal}</Text>}
        {total > 0 && <ProgressBar label={`${done} of ${total} steps`} value={Math.round((done / total) * 100)} />}
      </VStack>
      {path.length > 0 && (
        <VStack gap={4}>
          {path.map((lesson, i) => {
            const isDone = student.completedLessonIds.includes(lesson.id);
            const isCurrent = next?.lesson.id === lesson.id;
            const align = (['start', 'center', 'end', 'center'] as const)[i % 4];
            return (
              <HStack key={lesson.id} hAlign={align}>
                <VStack gap={2} hAlign="center">
                  <ClickableCard
                    label={isCurrent ? `Start ${lesson.title}` : lesson.title}
                    className={isCurrent ? 'path-node path-node-current' : isDone ? 'path-node path-node-done' : 'path-node'}
                    variant={isDone || isCurrent ? 'default' : 'muted'}
                    width={isCurrent ? 88 : 64}
                    height={isCurrent ? 88 : 64}
                    padding={0}
                    elevation={isCurrent ? 'med' : 'none'}
                    isDisabled={!isDone && !isCurrent}
                    onClick={() => onStart(lesson.id)}
                  >
                    <Center height="100%">
                      <Icon
                        icon={isDone ? 'check' : isCurrent ? PlayIcon : LockIcon}
                        size={isCurrent ? 'lg' : 'md'}
                        color={isCurrent ? 'inherit' : isDone ? 'accent' : 'disabled'}
                      />
                    </Center>
                  </ClickableCard>
                  <Text type="supporting" weight={isCurrent ? 'semibold' : 'normal'} color={isCurrent ? 'primary' : 'secondary'} justify="center">
                    {lesson.title}
                  </Text>
                </VStack>
              </HStack>
            );
          })}
        </VStack>
      )}
      {next && (
        <Button variant="primary" size="lg" width="100%" label={done === 0 ? `Start: ${next.lesson.title}` : `Continue: ${next.lesson.title}`} onClick={() => onStart(next.lesson.id)} />
      )}
      <ExtraHelp student={student} />
    </VStack>
  );
}
