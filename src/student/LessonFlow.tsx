import {learnable, learnedCount} from '../data/skills';
import {useState} from 'react';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {VStack} from '@astryxdesign/core/Stack';
import {IconButton} from '@astryxdesign/core/IconButton';
import {MapIcon} from '../shared/icons';
import {KnowledgeTree, LessonPresence} from './Knowledge';
import {Text} from '@astryxdesign/core/Text';
import {findLesson, lessonsOf} from '../data/access';
import {useStore} from '../data/store';
import type {Lesson, Student} from '../data/types';
import {Confetti} from '../guide/Confetti';
import {Guide} from '../guide/Guide';
import {pick, voice} from '../guide/voice';
import {LessonView} from '../shared/LessonView';
import {useRecordings} from '../data/RecordingsProvider';
import {checksIn} from '../shared/Blocks';
import {hasPlayableEnd} from '../shared/VideoPlayer';
import {plainText} from '../shared/richText';
import {FocusScreen} from './FocusScreen';

type Phase = 'lesson' | 'reflect' | 'nailed' | 'lost' | 'done';

/**
 * One lesson in focus. Then Nova asks how it went, and an honest "I'm lost"
 * is treated as a good thing: it points to the sub-topics, or another go.
 * A struggling student can go deeper into a sub-topic and come back up.
 */
export function LessonFlow({student, lessonId, isPreview, onExit}: {student: Student; lessonId: string; isPreview: boolean; onExit: () => void}) {
  const {data, completeLesson, updateStudent} = useStore();
  const {list: recordings} = useRecordings();
  const [trail, setTrail] = useState<string[]>([lessonId]);
  const [cameBack, setCameBack] = useState(false);
  const [direction, setDirection] = useState<'forward' | 'back' | 'up'>('forward');
  const [watched, setWatched] = useState<string[]>([]);
  const [passedChecks, setPassedChecks] = useState<string[]>([]);
  const [isDeeperOpen, setIsDeeperOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('lesson');
  const [isMapOpen, setIsMapOpen] = useState(false);

  const currentId = trail[trail.length - 1];
  const found = findLesson(data.courses, currentId);
  if (!found) return null;
  const {course, lesson} = found;
  const parentId = trail.length > 1 ? trail[trail.length - 2] : undefined;
  const parent = parentId ? findLesson(data.courses, parentId)?.lesson : undefined;
  const isSubTopic = parent != null;
  const subTopics: Lesson[] = lesson.children ?? [];
  const courseLessons = lessonsOf(course);
  const index = courseLessons.findIndex(l => l.id === lesson.id);

  const markStruggle = () =>
    updateStudent(student.id, s => {
      const top = trail[0];
      s.struggledLessonIds = [...new Set([...(s.struggledLessonIds ?? []), top])];
    });
  const goTo = (next: Phase, dir: 'forward' | 'back' | 'up' = 'forward') => {
    setDirection(dir);
    setPhase(next);
  };
  const openPath = (path: string[]) => {
    markStruggle();
    setIsMapOpen(false);
    setCameBack(false);
    setDirection('forward');
    setPhase('lesson');
    setTrail(t => [...t, ...path]);
  };
  const goDeeper = (sub: Lesson) => {
    markStruggle();
    setIsMapOpen(false);
    setIsDeeperOpen(false);
    setCameBack(false);
    setDirection('forward');
    setPhase('lesson');
    setTrail(t => [...t, sub.id]);
  };
  const goUp = () => {
    setIsMapOpen(false);
    setDirection('back');
    setCameBack(true);
    setTrail(t => t.slice(0, -1));
  };

  const deeperSheet = (
    <BottomSheet label="Go deeper" isOpen={isDeeperOpen} onOpenChange={setIsDeeperOpen} height="hug" padding={5}>
      <VStack gap={5}>
        <Guide mood="believe" line={voice.goDeeper} />
        <List edge="flush">
          {subTopics.map(sub => (
            <Item
              key={sub.id}
              label={sub.title}
              description={plainText(sub.body) || undefined}
              startContent={student.completedLessonIds.includes(sub.id) ? <Icon icon="success" color="success" /> : undefined}
              endContent={<Icon icon="chevronRight" color="secondary" />}
              onClick={() => goDeeper(sub)}
            />
          ))}
        </List>
      </VStack>
    </BottomSheet>
  );
  const deeperButton = subTopics.length > 0 ? <Button variant="ghost" width="100%" label="Struggling? Go deeper" onClick={() => setIsDeeperOpen(true)} /> : undefined;

  const finish = () => {
    completeLesson(student.id, lesson.id);
    goTo('done', 'up');
  };

  if (phase === 'reflect') {
    return (
      <FocusScreen screenKey="reflect" direction={direction} onBack={() => goTo('lesson', 'back')}>
        <VStack gap={6} vAlign="center" minHeight="58dvh">
          <Guide layout="stage" mood="think" line={voice.reflectAsk} />
          <VStack gap={2} className="wydo-stagger">
            <Button size="lg" width="100%" variant="primary" label="I nailed it" onClick={() => goTo('nailed')} />
            <Button size="lg" width="100%" label="Honestly, I'm lost" onClick={() => { markStruggle(); goTo('lost'); }} />
          </VStack>
        </VStack>
      </FocusScreen>
    );
  }

  if (phase === 'nailed') {
    return (
      <FocusScreen
        screenKey="nailed"
        direction={direction}
        onBack={() => goTo('reflect', 'back')}
        primaryLabel="Complete lesson"
        onPrimary={finish}
        footerExtra={<Button variant="ghost" width="100%" label="Go back" onClick={() => goTo('reflect', 'back')} />}
      >
        <VStack gap={6} vAlign="center" minHeight="58dvh">
          <Guide layout="stage" mood="proud" line={voice.reflect.nailed} />
        </VStack>
      </FocusScreen>
    );
  }

  if (phase === 'lost') {
    // Lost means not passing yet: the guide points at something easier, never "keep going anyway".
    // Easier first from the lesson's own sub-topics, then from what sits under it on the Learning Map.
    const fromMap = data.map.nodes
      .filter(n => n.lessonId === lesson.id)
      .flatMap(n => n.easierIds)
      .map(id => data.map.nodes.find(n => n.id === id)?.lessonId)
      .map(id => (id ? findLesson(data.courses, id)?.lesson : undefined))
      .filter((l): l is Lesson => l != null && l.id !== lesson.id);
    const options = subTopics.length ? subTopics : fromMap;
    const easier = options.find(sub => !student.completedLessonIds.includes(sub.id)) ?? options[0];
    const previous = !isSubTopic && index > 0 ? courseLessons[index - 1] : undefined;
    const goBackALesson = () => {
      if (!previous) return;
      setDirection('back');
      setCameBack(false);
      setPhase('lesson');
      setTrail([previous.id]);
    };
    const line = easier ? voice.lostEasier(easier.title) : previous ? voice.lostBack(previous.title) : voice.lostAgain;
    return (
      <FocusScreen
        screenKey="lost"
        direction={direction}
        onBack={() => goTo('reflect', 'back')}
        primaryLabel={easier ? `Work on ${easier.title}` : previous ? `Go back to ${previous.title}` : 'Try it again, slower'}
        onPrimary={() => (easier ? (subTopics.length ? goDeeper(easier) : openPath([easier.id])) : previous ? goBackALesson() : goTo('lesson', 'back'))}
        footerExtra={
          <VStack gap={1}>
            {subTopics.length > 1 && <Button variant="ghost" width="100%" label="See all the easier parts" onClick={() => setIsDeeperOpen(true)} />}
            {easier && previous && <Button variant="ghost" width="100%" label={`Go back to ${previous.title}`} onClick={goBackALesson} />}
            {(easier || previous) && <Button variant="ghost" width="100%" label="Try this one again" onClick={() => goTo('lesson', 'back')} />}
          </VStack>
        }
      >
        <VStack gap={6} vAlign="center" minHeight="58dvh">
          <Guide layout="stage" mood="believe" line={line} />
        </VStack>
        {deeperSheet}
      </FocusScreen>
    );
  }

  if (phase === 'done') {
    // Once a stage passes, the student is already in the next one; show the stage they just finished as full.
    const mapDone = learnedCount(data, student);
    const mapTotal = learnable(data).length;
    return (
      <FocusScreen screenKey="done" direction="up" primaryLabel="Continue" onPrimary={onExit}>
        <Confetti />
        <VStack gap={5} vAlign="center" hAlign="center" minHeight="58dvh">
          <Heading level={1} justify="center">Lesson complete</Heading>
          <Guide layout="stage" mood="cheer" line={pick(voice.complete, lesson.id)} size={128} />
          <VStack gap={2} width="100%" maxWidth={320}>
            <ProgressBar label="Progress" value={mapTotal ? Math.round((mapDone / mapTotal) * 100) : 100} variant="success" />
            <Text color="secondary" justify="center">{`${mapDone} of ${mapTotal} on your map learned.`}</Text>
          </VStack>
        </VStack>
      </FocusScreen>
    );
  }

  if (isMapOpen) {
    return (
      <FocusScreen screenKey="map" direction="up" onClose={() => setIsMapOpen(false)}>
        <VStack gap={6} paddingBlockStart={2}>
          <VStack gap={1}>
            <Text color="secondary">Map</Text>
            <Heading level={1}>What {lesson.title} is built on</Heading>
          </VStack>
          <KnowledgeTree lesson={lesson} student={student} onOpen={openPath} />
        </VStack>
      </FocusScreen>
    );
  }

  const wasDone = student.completedLessonIds.includes(lesson.id);
  const hasWatched = watched.includes(lesson.id);
  // Sub-topics are help, not homework: never gate the way back up.
  const mustWatch = !isSubTopic && !wasDone && !!lesson.videoUrl && hasPlayableEnd(lesson.videoUrl) && !hasWatched;
  const checks = checksIn(lesson.blocks);
  const mustPass = !isSubTopic && !wasDone && checks.some(id => !passedChecks.includes(id));
  // A recording check is passed by the teacher, later. Say so instead of "pass the check".
  const isWaitingOnTeacher = mustPass && checks.filter(id => !passedChecks.includes(id)).every(id => recordings.some(r => r.studentId === student.id && r.blockId === id && r.status === 'waiting'));
  const guideLine = isSubTopic ? voice.subTopic : cameBack ? voice.backUp : null;

  return (
    <FocusScreen
      screenKey={`lesson-${currentId}`}
      direction={direction}
      progress={isSubTopic || index < 0 ? undefined : (index + (wasDone ? 1 : 0.5)) / Math.max(courseLessons.length, 1)}
      onClose={isSubTopic ? undefined : onExit}
      onBack={isSubTopic ? goUp : undefined}
      primaryLabel={isSubTopic ? `Back to ${parent?.title || 'lesson'}` : mustWatch ? 'Watch to continue' : mustPass ? (isWaitingOnTeacher ? 'Waiting for your teacher' : 'Pass the check to continue') : wasDone ? 'Back' : 'Continue'}
      isPrimaryDisabled={mustWatch || mustPass}
      onPrimary={() => {
        if (isSubTopic) {
          completeLesson(student.id, lesson.id);
          return goUp();
        }
        if (wasDone) return onExit();
        goTo('reflect');
      }}
      secondaryLabel={isPreview && mustWatch ? 'Skip video (preview only)' : undefined}
      onSecondary={() => setWatched(w => [...w, lesson.id])}
      footerExtra={deeperButton}
      headerEnd={subTopics.length > 0 ? <IconButton variant="ghost" label="View map" tooltip="View map" icon={<Icon icon={MapIcon} />} onClick={() => setIsMapOpen(true)} /> : undefined}
    >
      <VStack gap={6} paddingBlockStart={2}>
        {!isSubTopic && <LessonPresence lessonId={lesson.id} student={student} />}
        {guideLine && <Guide mood={isSubTopic ? 'believe' : 'wave'} line={guideLine} />}
        <LessonView course={course} lesson={lesson} parent={parent} onEnded={() => setWatched(w => [...w, lesson.id])} onPassed={setPassedChecks} student={student} />
      </VStack>
      {deeperSheet}
    </FocusScreen>
  );
}
