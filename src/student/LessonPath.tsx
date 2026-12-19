import {Center} from '@astryxdesign/core/Center';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Icon} from '@astryxdesign/core/Icon';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {stageCourses} from '../data/access';
import {useStore} from '../data/store';
import type {Student} from '../data/types';
import {LockIcon, PlayIcon} from '../shared/icons';

/** A gentle sway, like a path down a hill: centre, right, further right, right, centre, left... */
const SWAY = [0, 1, 2, 1, 0, -1, -2, -1];

/**
 * The stage as one narrow trail, Duolingo-style: a banner for each week, then
 * its lessons as small round steps that sway left and right. Only the current
 * step is labelled and alive; done steps are ticked, later ones wait.
 */
export function LessonPath({student, nextId, onStart}: {student: Student; nextId: string | null; onStart: (lessonId: string) => void}) {
  const {data} = useStore();
  const courses = stageCourses(data, student, student.stageIndex);
  let n = 0;
  return (
    <VStack gap={6} hAlign="center" width="100%">
      {courses.flatMap(course =>
        course.folders
          .filter(f => f.lessons.length > 0)
          .map(folder => (
            <VStack key={folder.id} gap={5} hAlign="center" width="100%">
              <Stack className="path-unit" paddingBlock={3} paddingInline={4} width="100%">
                <VStack gap={0.5}>
                  <Text type="supporting" weight="semibold" color="inherit">{course.title}</Text>
                  <Text weight="semibold" type="large" color="inherit">{folder.title}</Text>
                </VStack>
              </Stack>
              {folder.lessons.map(lesson => {
                const sway = SWAY[n++ % SWAY.length];
                const isDone = student.completedLessonIds.includes(lesson.id);
                const isCurrent = nextId === lesson.id;
                const isLocked = !isDone && !isCurrent;
                return (
                  <HStack key={lesson.id} gap={3} vAlign="center" hAlign="center" className={`path-sway path-sway-${sway < 0 ? 'l' : 'r'}${Math.abs(sway)}`}>
                    <VStack gap={2} hAlign="center">
                      {isCurrent && (
                        <Stack className="path-callout" paddingBlock={1} paddingInline={3}>
                          <Text type="supporting" weight="semibold" color="accent">Start</Text>
                        </Stack>
                      )}
                      <ClickableCard
                        label={isCurrent ? `Start ${lesson.title}` : isDone ? `Review ${lesson.title}` : `${lesson.title}, locked`}
                        className={isCurrent ? 'path-step path-step-current' : isDone ? 'path-step path-step-done' : 'path-step'}
                        padding={0}
                        width={isCurrent ? 68 : 56}
                        height={isCurrent ? 68 : 56}
                        isDisabled={isLocked}
                        onClick={() => onStart(lesson.id)}
                      >
                        <Center height="100%">
                          <Icon icon={isDone ? 'check' : isCurrent ? PlayIcon : LockIcon} size={isCurrent ? 'lg' : 'md'} color={isLocked ? 'disabled' : 'inherit'} />
                        </Center>
                      </ClickableCard>
                      {isCurrent && <Text type="supporting" weight="semibold" justify="center">{lesson.title}</Text>}
                    </VStack>
                  </HStack>
                );
              })}
            </VStack>
          )),
      )}
    </VStack>
  );
}
