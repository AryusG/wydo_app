import {useState} from 'react';
import {Center} from '@astryxdesign/core/Center';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {countLessons, lookOf} from '../data/access';
import {presenceOn} from '../data/presence';
import {useStore} from '../data/store';
import type {Lesson, Student} from '../data/types';
import {Nova} from '../guide/Nova';
import {FlagIcon} from '../shared/icons';

/**
 * Underlying knowledge: the tree of what this lesson stands on. Each branch is
 * a smaller idea (and can have its own). Students dig down until it clicks,
 * then work their way back up.
 */
export function KnowledgeTree({lesson, student, onOpen}: {lesson: Lesson; student: Student; onOpen: (path: string[]) => void}) {
  const children = lesson.children ?? [];
  return (
    <VStack gap={4}>
      <Text color="secondary">
        {children.length ? 'What this lesson is built on. Tap one to learn it, open a branch to dig deeper.' : 'This lesson stands on its own. Nothing underneath yet.'}
      </Text>
      <HStack gap={3} vAlign="center">
        <Center width={40} height={40} className="knowledge-node knowledge-node-root">
          <Icon icon={FlagIcon} size="sm" color="inherit" />
        </Center>
        <VStack gap={0}>
          <Text weight="semibold">{lesson.title}</Text>
          <Text type="supporting" color="secondary">{countLessons(children)} underneath</Text>
        </VStack>
      </HStack>
      {children.length > 0 && (
        <VStack gap={2} className="knowledge-branch">
          {children.map(c => (
            <Branch key={c.id} lesson={c} student={student} path={[c.id]} depth={1} onOpen={onOpen} />
          ))}
        </VStack>
      )}
    </VStack>
  );
}

function Branch({lesson, student, path, depth, onOpen}: {lesson: Lesson; student: Student; path: string[]; depth: number; onOpen: (path: string[]) => void}) {
  const [isOpen, setIsOpen] = useState(depth === 1);
  const children = lesson.children ?? [];
  const isDone = student.completedLessonIds.includes(lesson.id);
  return (
    <VStack gap={2}>
      <HStack gap={1} vAlign="center">
        <StackItem size="fill">
          <ClickableCard label={`Learn ${lesson.title}`} variant="muted" padding={3} className="stage-open" onClick={() => onOpen(path)}>
            <HStack gap={3} vAlign="center">
              <Center width={28} height={28} className={isDone ? 'knowledge-node knowledge-node-done' : 'knowledge-node'}>
                {isDone && <Icon icon="check" size="sm" color="inherit" />}
              </Center>
              <StackItem size="fill">
                <VStack gap={0}>
                  <Text weight="semibold">{lesson.title}</Text>
                  {children.length > 0 && <Text type="supporting" color="secondary">{countLessons(children)} underneath</Text>}
                </VStack>
              </StackItem>
            </HStack>
          </ClickableCard>
        </StackItem>
        {children.length > 0 ? (
          <IconButton
            variant="ghost"
            label={isOpen ? `Hide what's under ${lesson.title}` : `Show what's under ${lesson.title}`}
            icon={<Icon icon={isOpen ? 'chevronDown' : 'chevronRight'} />}
            onClick={() => setIsOpen(o => !o)}
          />
        ) : (
          <Stack width={40} />
        )}
      </HStack>
      {isOpen && children.length > 0 && (
        <VStack gap={2} className="knowledge-branch">
          {children.map(c => (
            <Branch key={c.id} lesson={c} student={student} path={[...path, c.id]} depth={depth + 1} onOpen={onOpen} />
          ))}
        </VStack>
      )}
    </VStack>
  );
}

/** Who else is on this lesson, with a ring around whoever has it open right now. */
export function LessonPresence({lessonId, student}: {lessonId: string; student: Student}) {
  const {data} = useStore();
  const {onLesson, hereNow} = presenceOn(data, lessonId, student);
  const faces = [student, ...[...onLesson].sort((a, b) => Number(hereNow.has(b.id)) - Number(hereNow.has(a.id)))].slice(0, 6);
  const live = hereNow.size;
  const line =
    onLesson.length === 0
      ? "You're the first one here"
      : `${onLesson.length} ${onLesson.length === 1 ? 'other is' : 'others are'} on this lesson${live ? ` · ${live} here now` : ''}`;
  return (
    <HStack gap={3} vAlign="center">
      <HStack className="face-stack">
        {faces.map(s => (
          <Center key={s.id} className={s.id === student.id || hereNow.has(s.id) ? 'face-stack-item face-live' : 'face-stack-item'}>
            <Nova look={lookOf(s)} isHeadOnly isStill size={30} />
          </Center>
        ))}
      </HStack>
      <Text type="supporting" color="secondary">{line}</Text>
    </HStack>
  );
}
