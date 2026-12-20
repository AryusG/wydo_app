import type {ReactNode} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {findLesson} from '../data/access';
import {builtFrom, easierOf, lessonIdsOf, tagsOf} from '../data/skills';
import {useStore} from '../data/store';
import type {MapNode, TechniqueTag} from '../data/types';

/** A node's technique tags: small coloured tokens under its title. */
export function TagRow({tags, size = 'sm'}: {tags: TechniqueTag[]; size?: 'sm' | 'md'}) {
  if (!tags.length) return null;
  return (
    <HStack gap={1} wrap="wrap">
      {tags.map(t => (
        <Token key={t.id} label={t.label} color={t.color} size={size} />
      ))}
    </HStack>
  );
}

/** The lesson's written text as plain words, cut to a short preview. */
function plain(html: string, max = 180) {
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * What shows when someone clicks a node: its title, its technique tags, what
 * it's built out of, and a preview of the lesson. `actions` holds the buttons
 * (open the lesson, edit), which differ for the admin and the student.
 */
export function NodePreview({node, onClose, actions}: {node: MapNode | undefined; onClose: () => void; actions: ReactNode}) {
  const {data} = useStore();
  const tags = node ? tagsOf(data, node) : [];
  const from = node ? builtFrom(data, node) : [];
  const under = node ? easierOf(data, node) : [];
  const lessons = node ? lessonIdsOf(node).map(id => findLesson(data.courses, id)).filter(f => f != null) : [];
  return (
    <Dialog isOpen={node != null} onOpenChange={open => !open && onClose()} width={460} purpose="info">
      {node && (
        <VStack gap={5}>
          <VStack gap={2}>
            <DialogHeader title={node.title} onOpenChange={open => !open && onClose()} />
            <TagRow tags={tags} size="md" />
          </VStack>
          {node.note && <Text color="secondary">{node.note}</Text>}
          {(from.length > 0 || under.length > 0) && (
            <VStack gap={2}>
              <Text weight="semibold">Built out of</Text>
              {under.length > 0 && <Text color="secondary">{under.map(n => n.title).join(', ')}</Text>}
              <TagRow tags={from} />
            </VStack>
          )}
          <VStack gap={2}>
            <Text weight="semibold">{lessons.length > 1 ? 'Lessons' : 'Lesson'}</Text>
            {lessons.length === 0 && <Text color="secondary">No lesson yet.</Text>}
            {lessons.map(({course, lesson}) => {
              const blocks = lesson.blocks?.length ?? 0;
              return (
                <VStack key={lesson.id} gap={1}>
                  <Text>{lesson.title}</Text>
                  <Text type="supporting" color="secondary">
                    {[course.title, lesson.videoUrl ? 'Video' : null, blocks ? `${blocks} ${blocks === 1 ? 'exercise' : 'exercises'}` : null].filter(Boolean).join(' · ')}
                  </Text>
                  {lessons.length === 1 && plain(lesson.body) && <Text color="secondary">{plain(lesson.body)}</Text>}
                </VStack>
              );
            })}
          </VStack>
          <HStack gap={2} hAlign="end" wrap="wrap">
            {actions}
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}
