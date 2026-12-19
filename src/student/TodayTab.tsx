import {Button} from '@astryxdesign/core/Button';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {firstName, nextStep, stageCourses, stageProgress, lessonsOf} from '../data/access';
import {useStore} from '../data/store';
import type {Lesson, Student} from '../data/types';
import {Guide} from '../guide/Guide';
import {pick, voice} from '../guide/voice';
import {ExtraHelp} from './ExtraHelp';
import {JourneyStrip} from './Journey';
import {LessonPath} from './LessonPath';

/**
 * Home: Nova says one thing, and the path for this stage shows where you are.
 * Only the current step is big and alive; done steps are calm, later ones wait.
 */
export function TodayTab({student, isWide = false, onStart, onOpenJourney}: {student: Student; isWide?: boolean; onStart: (lessonId: string) => void; onOpenJourney: () => void}) {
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

  const intro = (
    <>
      <Guide mood={struggled ? 'believe' : next ? 'happy' : 'proud'} line={line} />
      <JourneyStrip student={student} onOpen={onOpenJourney} />
      <VStack gap={2}>
        <Text color="secondary">Hi {firstName(student.name)}</Text>
        <Heading level={1}>{stage?.title ?? 'Your path'}</Heading>
        {stage?.goal && <Text color="secondary">{stage.goal}</Text>}
        {total > 0 && <ProgressBar label={`${done} of ${total} steps`} value={Math.round((done / total) * 100)} />}
      </VStack>
    </>
  );
  const startButton = (
    <>
      {next && (
        <Button variant="primary" size="lg" width="100%" label={done === 0 ? `Start: ${next.lesson.title}` : `Continue: ${next.lesson.title}`} onClick={() => onStart(next.lesson.id)} />
      )}
      <ExtraHelp student={student} />
    </>
  );
  const pathView = path.length > 0 ? <LessonPath student={student} nextId={next?.lesson.id ?? null} onStart={onStart} /> : null;

  if (isWide) {
    return (
      <Grid columns={2} gap={10}>
        <VStack gap={8} paddingBlockStart={2} className="wydo-stagger">
          {intro}
          {startButton}
        </VStack>
        <VStack gap={4} paddingBlockStart={2}>
          {pathView}
        </VStack>
      </Grid>
    );
  }

  return (
    <VStack gap={8} paddingBlockStart={2} className="wydo-stagger">
      {intro}
      {pathView}
      {startButton}
    </VStack>
  );
}
