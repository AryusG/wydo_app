import {useState} from 'react';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Avatar} from '@astryxdesign/core/Avatar';
import {AvatarGroup} from '@astryxdesign/core/AvatarGroup';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Item} from '@astryxdesign/core/Item';
import {List} from '@astryxdesign/core/List';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {HStack, Stack, StackItem, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {courseProgress, findLesson, lessonsOf, siblingsOf, visibleCourses} from '../data/access';
import {newId, useStore} from '../data/store';
import type {Block,Course, Lesson} from '../data/types';
import {PencilIcon, PlusIcon} from '../shared/icons';
import {BlocksEditor, BlocksView} from '../shared/Blocks';
import {RichTextEditor, RichTextView} from '../shared/RichText';
import {isEmptyHtml, sanitizeHtml} from '../shared/richText';
import {VideoPlayer} from '../shared/VideoPlayer';
import '../shared/prose.css';

/** Courses as cards, like a classroom shelf. Open one to see its folders and lessons. */
/** `open` jumps straight to one lesson, as from the Learning Map's "Open lesson". */
export function CoursesPage({open}: {open?: {courseId: string; lessonId: string}} = {}) {
  const {data, update} = useStore();
  const [courseId, setCourseId] = useState<string | null>(open?.courseId ?? null);
  const course = data.courses.find(c => c.id === courseId);

  if (course) return <CourseView course={course} initialLessonId={course.id === open?.courseId ? open.lessonId : undefined} onBack={() => setCourseId(null)} />;

  return (
    <VStack gap={5}>
      <Heading level={1}>Courses</Heading>
      <Grid columns={{minWidth: 240, max: 3}} gap={5}>
        {data.courses.map(c => {
          const inside = data.students.filter(s => visibleCourses(data, s).some(x => x.id === c.id));
          const count = lessonsOf(c).length;
          return (
            <ClickableCard key={c.id} label={`Open ${c.title}`} padding={0} onClick={() => setCourseId(c.id)}>
              <VStack>
                <AspectRatio ratio={16 / 8}>
                  <Stack className="course-cover" height="100%" padding={4} vAlign="end">
                  </Stack>
                </AspectRatio>
                <VStack gap={3} padding={4}>
                  <VStack gap={1}>
                    <Heading level={3}>{c.title}</Heading>
                    <Text color="secondary" maxLines={2}>{c.summary || `${count} lessons`}</Text>
                  </VStack>
                  <HStack gap={2} vAlign="center" minHeight={24}>
                    {inside.length > 0 && (
                      <AvatarGroup size="sm">
                        {inside.map(s => <Avatar key={s.id} name={s.name} tooltip={s.name} />)}
                      </AvatarGroup>
                    )}
                    <Text type="supporting" color="secondary">
                      {inside.length === 0 ? 'No students yet' : inside.length === 1 ? '1 student' : `${inside.length} students`} · {count} lesson{count === 1 ? '' : 's'}
                    </Text>
                  </HStack>
                </VStack>
              </VStack>
            </ClickableCard>
          );
        })}
        <ClickableCard
          label="New course"
          variant="transparent"
          className="course-new"
          onClick={() => {
            const id = newId('c');
            update(draft => void draft.courses.push({id, title: 'Untitled course', summary: '', folders: [{id: newId('f'), title: 'Week 1', lessons: []}]}));
            setCourseId(id);
          }}
        >
          <Center minHeight={200}>
            <VStack gap={2} hAlign="center">
              <Icon icon={PlusIcon} color="secondary" />
              <Text color="secondary">New course</Text>
            </VStack>
          </Center>
        </ClickableCard>
      </Grid>
    </VStack>
  );
}

/** Sidebar of folders and lessons beside the open lesson, like a classroom. */
function CourseView({course, initialLessonId, onBack}: {course: Course; initialLessonId?: string; onBack: () => void}) {
  const {data, update} = useStore();
  const isWide = useMediaQuery('(min-width: 860px)');
  const first = lessonsOf(course)[0]?.id ?? null;
  const [lessonId, setLessonId] = useState<string | null>(initialLessonId ?? (isWide ? first : null));
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const edit = (recipe: (c: Course) => void) =>
    update(draft => {
      const c = draft.courses.find(x => x.id === course.id);
      if (c) recipe(c);
    });
  const moveIn = <T extends {id: string}>(list: T[], id: string, by: number) => {
    const i = list.findIndex(x => x.id === id);
    const to = i + by;
    if (i < 0 || to < 0 || to >= list.length) return;
    const [x] = list.splice(i, 1);
    list.splice(to, 0, x);
  };
  const newLesson = (title: string): Lesson => ({id: newId('l'), title, videoUrl: '', body: '', children: []});
  const addLesson = (folderId: string) => {
    const l = newLesson('New lesson');
    edit(c => c.folders.find(f => f.id === folderId)?.lessons.push(l));
    setLessonId(l.id);
    setEditingId(l.id);
  };
  const addSubTopic = (parentId: string) => {
    const l = newLesson('New sub-topic');
    edit(c => {
      const parent = findLesson([c], parentId)?.lesson;
      if (parent) (parent.children = parent.children ?? []).push(l);
    });
    setLessonId(l.id);
    setEditingId(l.id);
  };

  const found = lessonId ? findLesson([course], lessonId) : null;
  const inside = data.students.filter(s => visibleCourses(data, s).some(c => c.id === course.id));
  const selectedPath = new Set([...(found?.ancestors.map(a => a.id) ?? []), found?.lesson.id]);

  const lessonItems = (list: Lesson[], depth: number) =>
    list.map(l => (
      <VStack key={l.id}>
        <Item
          label={l.title || 'Untitled'}
          isSelected={l.id === lessonId}
          onClick={() => {
            setLessonId(l.id);
            setEditingId(null);
          }}
          style={depth > 0 ? {paddingInlineStart: `calc(var(--spacing-5) + var(--spacing-4) * ${depth})`} : undefined}
        />
        {selectedPath.has(l.id) && (l.children ?? []).length > 0 && lessonItems(l.children ?? [], depth + 1)}
      </VStack>
    ));

  const sidebar = (
    <VStack gap={5}>
      <HStack>
        <Button variant="ghost" size="sm" icon={<Icon icon="chevronLeft" />} label="Courses" onClick={onBack} />
      </HStack>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" hAlign="between">
          <Heading level={2}>{course.title}</Heading>
          <MoreMenu
            label="Course options"
            size="sm"
            items={[
              {label: 'Edit course details', onClick: () => setIsDetailsOpen(true)},
              {
                label: 'Add folder',
                onClick: () => {
                  const id = newId('f');
                  edit(c => void c.folders.push({id, title: `Week ${c.folders.length + 1}`, lessons: []}));
                  setRenamingFolder(id);
                },
              },
            ]}
          />
        </HStack>
        <HStack gap={2} vAlign="center">
          {inside.length > 0 && (
            <AvatarGroup size="sm">
              {inside.map(s => <Avatar key={s.id} name={s.name} tooltip={`${s.name}: ${courseProgress(course, s).done} of ${courseProgress(course, s).total} done`} />)}
            </AvatarGroup>
          )}
          <Text type="supporting" color="secondary">{inside.length === 0 ? 'No students in this course yet' : inside.length === 1 ? '1 student in this course' : `${inside.length} students in this course`}</Text>
        </HStack>
      </VStack>
      {course.folders.map((folder, fi) => (
        <VStack key={folder.id} gap={1}>
          {renamingFolder === folder.id ? (
            <TextInput
              label="Folder name"
              isLabelHidden
              value={folder.title}
              hasAutoFocus
              onChange={v => edit(c => void (c.folders.find(f => f.id === folder.id)!.title = v))}
              onBlur={() => setRenamingFolder(null)}
              onKeyDown={e => e.key === 'Enter' && setRenamingFolder(null)}
            />
          ) : (
            <HStack hAlign="between" vAlign="center">
              <Text weight="semibold" color="secondary">{folder.title}</Text>
              <MoreMenu
                label={`${folder.title} options`}
                size="sm"
                items={[
                  {label: 'Add lesson', onClick: () => addLesson(folder.id)},
                  {label: 'Rename', onClick: () => setRenamingFolder(folder.id)},
                  {label: 'Move up', isDisabled: fi === 0, onClick: () => edit(c => moveIn(c.folders, folder.id, -1))},
                  {label: 'Move down', isDisabled: fi === course.folders.length - 1, onClick: () => edit(c => moveIn(c.folders, folder.id, 1))},
                  {type: 'divider'},
                  {label: 'Delete folder', variant: 'destructive', onClick: () => edit(c => void (c.folders = c.folders.filter(f => f.id !== folder.id)))},
                ]}
              />
            </HStack>
          )}
          {/* Lessons sit indented under their folder. */}
          <VStack gap={1} paddingInlineStart={5}>
            <List edge="flush" density="compact">
              {lessonItems(folder.lessons, 0)}
            </List>
            <HStack>
              <Button variant="ghost" size="sm" icon={<Icon icon={PlusIcon} />} label="New lesson" onClick={() => addLesson(folder.id)} />
            </HStack>
          </VStack>
        </VStack>
      ))}
    </VStack>
  );

  const panel = found ? (
    <LessonPanel
      key={found.lesson.id}
      course={course}
      lesson={found.lesson}
      parent={found.ancestors[found.ancestors.length - 1]}
      isEditing={editingId === found.lesson.id}
      onEdit={() => setEditingId(found.lesson.id)}
      onDoneEditing={() => setEditingId(null)}
      onBack={isWide ? undefined : () => setLessonId(null)}
      onOpen={id => setLessonId(id)}
      onSave={(title, body, videoUrl, blocks) =>
        edit(c => {
          const l = findLesson([c], found.lesson.id)?.lesson;
          if (!l) return;
          l.title = title.trim() || 'Untitled';
          l.body = sanitizeHtml(body);
          l.videoUrl = videoUrl;
          l.blocks = blocks;
        })
      }
      onAddSubTopic={() => addSubTopic(found.lesson.id)}
      onMove={by => edit(c => {
        const list = siblingsOf(c, found.lesson.id);
        if (list) moveIn(list, found.lesson.id, by);
      })}
      onDelete={() => {
        const parent = found.ancestors[found.ancestors.length - 1];
        edit(c => {
          const list = siblingsOf(c, found.lesson.id);
          if (list) list.splice(list.findIndex(l => l.id === found.lesson.id), 1);
        });
        setLessonId(parent?.id ?? null);
      }}
    />
  ) : (
    <Card padding={6}>
      <Text color="secondary">Pick a lesson on the left, or add a new one.</Text>
    </Card>
  );

  const details = (
    <Dialog isOpen={isDetailsOpen} onOpenChange={setIsDetailsOpen} width={480} padding={5}>
      <VStack gap={4}>
        <Heading level={2}>Course details</Heading>
        <TextInput label="Course title" value={course.title} onChange={v => edit(c => void (c.title = v))} />
        <TextArea label="Short description" value={course.summary} onChange={v => edit(c => void (c.summary = v))} rows={3} />
        <HStack hAlign="between">
          <Button
            variant="ghost"
            label="Delete course"
            onClick={() => {
              update(draft => {
                draft.courses = draft.courses.filter(c => c.id !== course.id);
                draft.stages.forEach(s => void (s.courseIds = s.courseIds.filter(id => id !== course.id)));
              });
              onBack();
            }}
          />
          <Button variant="primary" label="Done" onClick={() => setIsDetailsOpen(false)} />
        </HStack>
      </VStack>
    </Dialog>
  );

  if (!isWide) return <>{lessonId && found ? panel : sidebar}{details}</>;
  return (
    <HStack gap={8} vAlign="start">
      <Stack width={280}>{sidebar}</Stack>
      <StackItem size="fill">{panel}</StackItem>
      {details}
    </HStack>
  );
}

type PanelProps = {
  course: Course;
  lesson: Lesson;
  parent?: Lesson;
  isEditing: boolean;
  onEdit: () => void;
  onDoneEditing: () => void;
  onBack?: () => void;
  onOpen: (id: string) => void;
  onSave: (title: string, body: string, videoUrl: string, blocks: Block[]) => void;
  onAddSubTopic: () => void;
  onMove: (by: number) => void;
  onDelete: () => void;
};

/** The lesson as students see it. The pencil turns the same card into a place to write. */
function LessonPanel({lesson, parent, isEditing, onEdit, onDoneEditing, onBack, onOpen, onSave, onAddSubTopic, onMove, onDelete}: PanelProps) {
  const [title, setTitle] = useState(lesson.title);
  const [body, setBody] = useState(lesson.body);
  const [videoUrl, setVideoUrl] = useState(lesson.videoUrl);
  const [blocks, setBlocks] = useState<Block[]>(lesson.blocks ?? []);
  const subTopics = lesson.children ?? [];

  const back = onBack ? (
    <HStack>
      <Button variant="ghost" size="sm" icon={<Icon icon="chevronLeft" />} label="Lessons" onClick={onBack} />
    </HStack>
  ) : null;

  if (isEditing) {
    return (
      <VStack gap={3}>
        {back}
        <Card padding={6} elevation="low">
          <VStack gap={4}>
            <TextInput label="Lesson title" isLabelHidden size="lg" placeholder="Lesson title" value={title} onChange={setTitle} />
            {videoUrl && <VideoPlayer url={videoUrl} title={title} />}
            <RichTextEditor html={body} onChange={setBody} videoUrl={videoUrl} onVideoUrlChange={setVideoUrl} />
            <BlocksEditor blocks={blocks} onChange={setBlocks} />
            <HStack hAlign="end" gap={2} paddingBlockStart={2}>
              <Button
                variant="ghost"
                label="Cancel"
                onClick={() => {
                  setTitle(lesson.title);
                  setBody(lesson.body);
                  setVideoUrl(lesson.videoUrl);
                  setBlocks(lesson.blocks ?? []);
                  onDoneEditing();
                }}
              />
              <Button
                variant="primary"
                label="Save"
                onClick={() => {
                  onSave(title, body, videoUrl, blocks);
                  onDoneEditing();
                }}
              />
            </HStack>
          </VStack>
        </Card>
      </VStack>
    );
  }

  return (
    <VStack gap={3}>
      {back}
      <Card padding={6} elevation="low">
        <VStack gap={5}>
          <HStack gap={2} vAlign="start" hAlign="between">
            <VStack gap={1}>
              {parent && <Text type="supporting" color="accent" weight="semibold">Sub-topic of {parent.title}</Text>}
              <Heading level={1}>{lesson.title || 'Untitled'}</Heading>
            </VStack>
            <HStack gap={1}>
              <IconButton variant="ghost" label="Edit lesson" tooltip="Edit" icon={<Icon icon={PencilIcon} />} onClick={onEdit} />
              <MoreMenu
                label="Lesson options"
                alignment="end"
                items={[
                  {label: 'Add sub-topic', onClick: onAddSubTopic},
                  {label: 'Move up', onClick: () => onMove(-1)},
                  {label: 'Move down', onClick: () => onMove(1)},
                  {type: 'divider'},
                  {label: parent ? 'Delete sub-topic' : 'Delete lesson', variant: 'destructive', onClick: onDelete},
                ]}
              />
            </HStack>
          </HStack>
          {lesson.videoUrl && <VideoPlayer url={lesson.videoUrl} title={lesson.title} />}
          {isEmptyHtml(lesson.body) ? (
            <Text color="secondary">Nothing here yet. Tap the pencil to write this lesson.</Text>
          ) : (
            <RichTextView html={lesson.body} />
          )}
          <BlocksView key={lesson.id} blocks={lesson.blocks} />
          {subTopics.length > 0 && (
            <VStack gap={2} paddingBlockStart={2}>
              <Text type="supporting" color="secondary" weight="semibold">If a student is stuck, they can go deeper into</Text>
              <HStack gap={2} wrap="wrap">
                {subTopics.map(s => (
                  <Button key={s.id} size="sm" label={s.title} onClick={() => onOpen(s.id)} />
                ))}
              </HStack>
            </VStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
