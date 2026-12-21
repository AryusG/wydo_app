import {Heading} from '@astryxdesign/core/Heading';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {folderOf} from '../data/access';
import type {Course, Lesson, Student} from '../data/types';
import {BlocksView} from './Blocks';
import {RichTextView} from './RichText';
import {VideoPlayer} from './VideoPlayer';

/**
 * A lesson exactly as the student sees it: title, the video if there is one,
 * then the written lesson. `parent` marks it as a sub-topic.
 */
export function LessonView({course, lesson, parent, onEnded, onPassed, student}: {course: Course; lesson: Lesson; parent?: Lesson; onEnded?: () => void; onPassed?: (ids: string[]) => void; student?: Student}) {
  const folder = folderOf(course, lesson.id);
  return (
    <VStack gap={5}>
      <VStack gap={1}>
        <Text type="supporting" color={parent ? 'accent' : 'secondary'} weight="semibold">
          {parent ? `Going deeper · ${parent.title}` : [course.title, folder?.title].filter(Boolean).join(' · ')}
        </Text>
        <Heading level={1}>{lesson.title || 'Untitled'}</Heading>
      </VStack>
      {lesson.videoUrl && <VideoPlayer url={lesson.videoUrl} title={lesson.title} onEnded={onEnded} />}
      {lesson.body && <RichTextView html={lesson.body} />}
      <BlocksView key={lesson.id} blocks={lesson.blocks} onPassed={onPassed} who={student ? {student, lessonId: lesson.id} : undefined} />
    </VStack>
  );
}
