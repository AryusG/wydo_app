import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {courseProgress, lessonsOf, visibleCourses} from '../data/access';
import {useStore} from '../data/store';
import type {Course, Student} from '../data/types';
import {LockIcon, PlayIcon} from '../shared/icons';

/** Only the courses the student has opened, plus one quiet hint at what's next. */
export function CoursesTab({student, onOpenLesson}: {student: Student; onOpenLesson: (lessonId: string) => void}) {
  const {data} = useStore();
  const [courseId, setCourseId] = useState<string | null>(null);
  const courses = visibleCourses(data, student);
  const course = courses.find(c => c.id === courseId);
  const nextStage = data.stages[student.stageIndex + 1];

  if (course) {
    return (
      <VStack gap={6} paddingBlockStart={2}>
        <HStack>
          <Button variant="ghost" size="sm" icon={<Icon icon="chevronLeft" />} label="Courses" onClick={() => setCourseId(null)} />
        </HStack>
        <VStack gap={1}>
          <Heading level={1}>{course.title}</Heading>
          {course.summary && <Text color="secondary">{course.summary}</Text>}
        </VStack>
        <CourseLessons course={course} student={student} onOpenLesson={onOpenLesson} />
      </VStack>
    );
  }

  return (
    <VStack gap={5} paddingBlockStart={2}>
      <Heading level={1}>Courses</Heading>
      <List edge="flush">
        {courses.map(c => {
          const {done, total} = courseProgress(c, student);
          return (
            <Item
              key={c.id}
              label={c.title}
              description={done === total && total > 0 ? 'Finished' : `${done} of ${total} lessons`}
              startContent={done === total && total > 0 ? <Icon icon="success" color="success" /> : undefined}
              endContent={<Icon icon="chevronRight" color="secondary" />}
              onClick={() => setCourseId(c.id)}
            />
          );
        })}
      </List>
      {nextStage && (
        <HStack gap={2} vAlign="center">
          <Icon icon={LockIcon} color="secondary" size="sm" />
          <Text type="supporting" color="secondary">More opens in {nextStage.title}.</Text>
        </HStack>
      )}
    </VStack>
  );
}

/** A course's lessons by folder: done ones ticked, the next one open, later ones locked. */
export function CourseLessons({course, student, onOpenLesson}: {course: Course; student: Student; onOpenLesson: (lessonId: string) => void}) {
  const all = lessonsOf(course);
  const firstOpen = all.findIndex(l => !student.completedLessonIds.includes(l.id));
  return (
    <VStack gap={6}>
        {course.folders.map(folder => (
        <VStack key={folder.id} gap={2}>
          <Text weight="semibold" color="secondary">{folder.title}</Text>
          <Stack paddingInlineStart={3}>
          <List edge="flush">
            {folder.lessons.map(lesson => {
              const index = all.indexOf(lesson);
              const isDone = student.completedLessonIds.includes(lesson.id);
              const isNext = index === firstOpen;
              const isAhead = !isDone && !isNext;
              return (
                <Item
                  key={lesson.id}
                  label={lesson.title}
                  description={lesson.videoUrl ? 'Video' : 'Reading'}
                  startContent={isDone ? <Icon icon="success" color="success" /> : isAhead ? <Icon icon={LockIcon} color="disabled" /> : <Icon icon={PlayIcon} color="accent" />}
                  endContent={isNext ? <Token label="Next" color="purple" size="sm" /> : undefined}
                  isDisabled={isAhead}
                  onClick={isAhead ? undefined : () => onOpenLesson(lesson.id)}
                />
              );
            })}
          </List>
          </Stack>
        </VStack>
      ))}
    </VStack>
  );
}
