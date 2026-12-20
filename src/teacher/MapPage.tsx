import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {MultiSelector} from '@astryxdesign/core/MultiSelector';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {CoursesPage} from './CoursesPage';
import {findLesson, lessonsOf} from '../data/access';
import {easierOf, lessonIdsOf, nodeById} from '../data/skills';
import {newId, useStore} from '../data/store';
import type {AppData, Lesson, MapNode} from '../data/types';
import {MapCanvas} from './MapGraph';
import {NodePreview} from '../shared/NodePreview';
import {Token} from '@astryxdesign/core/Token';
import type {TechniqueTag} from '../data/types';
import {FitIcon, MinusIcon, PlusIcon} from '../shared/icons';
import {Card} from '@astryxdesign/core/Card';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';

/** Every lesson in every course, sub-topics included, with where it lives. */
function allLessons(data: AppData): {value: string; label: string}[] {
  const out: {value: string; label: string}[] = [];
  const walk = (trail: string, list: Lesson[]) => {
    for (const l of list) {
      out.push({value: l.id, label: `${trail} › ${l.title}`});
      walk(`${trail} › ${l.title}`, l.children ?? []);
    }
  };
  for (const c of data.courses) walk(c.title, lessonsOf(c));
  return out;
}

/** Every course that teaches a node, through any of its lessons. */
export function coursesOfNode(data: AppData, n: MapNode): string[] {
  return [...new Set(lessonIdsOf(n).map(id => findLesson(data.courses, id)?.course.id).filter((c): c is string => c != null))];
}

/**
 * The Learning Map: the outcome at the top, the steps to it in order, and
 * easier concepts connected underneath, so the guide can drill down when a
 * student struggles. Course toggles light up the nodes each course covers.
 */
export function MapPage() {
  const {data, update} = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [isLessons, setIsLessons] = useState(false);
  const [openLesson, setOpenLesson] = useState<{courseId: string; lessonId: string} | undefined>();
  const [shown, setShown] = useState<string[]>([]);

  const add = (under?: string, pos?: {x: number; y: number}) => {
    const id = newId('n');
    update(d => {
      d.map.nodes.push({id, title: under === d.map.rootId ? 'New part' : 'New concept', note: '', lessonId: null, easierIds: [], ...(pos ? {pos} : {})});
      if (under) d.map.nodes.find(n => n.id === under)?.easierIds.push(id);
    });
    setEditingId(id);
  };

  if (isLessons)
    return (
      <Layout
        contentWidth={1040}
        content={
          <LayoutContent padding={5}>
            <VStack gap={4}>
              <HStack hAlign="end">
                <ViewSwitch
                  isLessons
                  onChange={v => {
                    setIsLessons(v);
                    setOpenLesson(undefined);
                  }}
                />
              </HStack>
              <CoursesPage open={openLesson} />
            </VStack>
          </LayoutContent>
        }
      />
    );

  const inCount = (courseId: string) => data.map.nodes.filter(n => coursesOfNode(data, n).includes(courseId)).length;
  // A course sets its own order: the order of its lessons, nested ones included.
  const order = shown.length
    ? shown.flatMap(courseId => {
        const course = data.courses.find(c => c.id === courseId);
        if (!course) return [];
        const walk = (list: Lesson[]): string[] => list.flatMap(l => [...data.map.nodes.filter(n => lessonIdsOf(n).includes(l.id)).map(n => n.id), ...walk(l.children ?? [])]);
        return walk(lessonsOf(course));
      }).filter((id, i, all) => all.indexOf(id) === i)
    : null;
  const highlight = shown.length ? new Set(data.map.nodes.filter(n => coursesOfNode(data, n).some(c => shown.includes(c))).map(n => n.id)) : null;

  return (
    <Stack className="map-stage">
      <MapCanvas
        onOpen={setPreviewId}
        order={order}
        onAddAt={pos => add(undefined, pos)}
        onAddUnder={id => add(id)}
        highlight={highlight}
        overlay={({zoom, fit}) => (
          <>
            {/* Course pills: tap one to light up what that course covers. */}
            <HStack gap={1} wrap="wrap" className="map-panel map-panel-courses">
              {data.courses.map(c => (
                <ToggleButton
                  key={c.id}
                  size="sm"
                  label={`${c.title} · ${inCount(c.id)}`}
                  isPressed={shown.includes(c.id)}
                  onPressedChange={on => setShown(list => (on ? [...list, c.id] : list.filter(x => x !== c.id)))}
                />
              ))}
            </HStack>
            {/* Switch between the map and the courses built on it. */}
            <Card padding={1} elevation="med" className="map-panel map-panel-tools">
              <ViewSwitch isLessons={false} onChange={setIsLessons} />
            </Card>
            <Card padding={1} elevation="med" className="map-panel map-panel-zoom">
              <VStack gap={1}>
                <IconButton variant="ghost" label="Zoom in" icon={<PlusIcon />} onClick={() => zoom(1.25)} />
                <IconButton variant="ghost" label="Zoom out" icon={<MinusIcon />} onClick={() => zoom(0.8)} />
                <IconButton variant="ghost" label="Fit the whole map" icon={<FitIcon />} onClick={fit} />
              </VStack>
            </Card>
            <Card padding={2} elevation="low" className="map-panel map-panel-legend">
              <Text size="sm" color="secondary">
                Click empty space to add a node. Hover a node: click + to add one under it, or drag + onto another node to link it underneath. Pick a course to see its nodes in order.
              </Text>
            </Card>
          </>
        )}
      />


      <NodePreview
        node={previewId ? nodeById(data, previewId) : undefined}
        onClose={() => setPreviewId(null)}
        actions={(() => {
          const n = previewId ? nodeById(data, previewId) : undefined;
          const found = n ? lessonIdsOf(n).map(id => findLesson(data.courses, id)).find(f => f != null) ?? null : null;
          return (
            <>
              <Button
                label="Edit"
                onClick={() => {
                  setEditingId(previewId);
                  setPreviewId(null);
                }}
              />
              {found && (
                <Button
                  variant="primary"
                  label="Open lesson"
                  onClick={() => {
                    setOpenLesson({courseId: found.course.id, lessonId: found.lesson.id});
                    setIsLessons(true);
                    setPreviewId(null);
                  }}
                />
              )}
            </>
          );
        })()}
      />
      <NodeEditor id={editingId} onClose={() => setEditingId(null)} onAddUnder={id => add(id)} />
    </Stack>
  );
}

function ViewSwitch({isLessons, onChange}: {isLessons: boolean; onChange: (isLessons: boolean) => void}) {
  return (
    <SegmentedControl label="View" size="sm" value={isLessons ? 'courses' : 'map'} onChange={v => onChange(v === 'courses')}>
      <SegmentedControlItem value="map" label="Map" />
      <SegmentedControlItem value="courses" label="Courses" />
    </SegmentedControl>
  );
}

function NodeEditor({id, onClose, onAddUnder}: {id: string | null; onClose: () => void; onAddUnder: (id: string) => void}) {
  const {data, update} = useStore();
  const node = id ? nodeById(data, id) : undefined;
  const edit = (recipe: (n: MapNode) => void) =>
    update(d => {
      const n = d.map.nodes.find(x => x.id === id);
      if (n) recipe(n);
    });
  const isRoot = node?.id === data.map.rootId;

  return (
    <Dialog isOpen={node != null} onOpenChange={open => !open && onClose()} width={520} padding={0} purpose="info">
      {node && (
        <VStack className="dialog-frame">
          {/* The form scrolls; Delete and Done stay pinned at the bottom. */}
          <VStack gap={4} padding={5} className="dialog-scroll">
            <DialogHeader title="Node" onOpenChange={open => !open && onClose()} />
            <TextInput
              label="Name"
              value={node.title}
              onChange={v =>
                update(d => {
                  const n = d.map.nodes.find(x => x.id === node.id);
                  if (n) n.title = v;
                  if (isRoot) d.outcome.title = v;
                })
              }
            />
            <TextArea
              label="Note"
              description="Optional. Students see it when the guide asks about this."
              value={node.note}
              onChange={v =>
                update(d => {
                  const n = d.map.nodes.find(x => x.id === node.id);
                  if (n) n.note = v;
                  if (isRoot) d.outcome.description = v;
                })
              }
              rows={2}
            />
            <TagPicker value={node.tags ?? []} onChange={tags => edit(n => void (n.tags = tags))} />
            <MultiSelector
              label="Lessons that teach it"
              description="Pick one in each course that teaches it. The first is the one students start with."
              placeholder="None yet"
              hasSearch
              triggerDisplay="count"
              formatValue={items => (items.length === 1 ? items[0].label : `${items.length} lessons`)}
              value={lessonIdsOf(node)}
              onChange={v =>
                edit(n => {
                  n.lessonIds = v;
                  n.lessonId = v[0] ?? null;
                })
              }
              options={allLessons(data)}
            />
            {lessonIdsOf(node).length > 0 && (
              <VStack gap={1}>
                {lessonIdsOf(node).map(id => {
                  const f = findLesson(data.courses, id);
                  return f ? (
                    <Text key={id} type="supporting" color="secondary">
                      {f.course.title} › {f.lesson.title}
                    </Text>
                  ) : null;
                })}
              </VStack>
            )}
            <VStack gap={2}>
              <VStack gap={0}>
                <Text weight="semibold">Built out of</Text>
                <Text type="supporting" color="secondary">The easier nodes under it, as on the map. To link another, drag this node's + onto it on the map.</Text>
              </VStack>
              <HStack gap={1} wrap="wrap">
                {easierOf(data, node).map(c => (
                  <Token key={c.id} label={c.title} onRemove={() => edit(n => void (n.easierIds = n.easierIds.filter(e => e !== c.id)))} />
                ))}
                <Button size="sm" variant="ghost" label="New node under it" onClick={() => onAddUnder(node.id)} />
              </HStack>
            </VStack>
          </VStack>
          <HStack hAlign="between" padding={4} className="dialog-footer">
            {isRoot ? (
              <Text type="supporting" color="secondary">The top of the map can't be deleted.</Text>
            ) : (
            <Button
              variant="ghost"
              label="Delete"
              onClick={() => {
                update(d => {
                  d.map.nodes = d.map.nodes.filter(n => n.id !== node.id);
                  for (const n of d.map.nodes) n.easierIds = n.easierIds.filter(e => e !== node.id);
                });
                onClose();
              }}
            />
            )}
            <Button variant="primary" label="Done" onClick={onClose} />
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}

const TAG_COLORS: TechniqueTag['color'][] = ['blue', 'orange', 'green', 'purple', 'pink', 'teal', 'red', 'cyan', 'yellow', 'gray'];

/** Pick the techniques a node trains. Tap a tag to put it on or take it off; add new ones underneath. */
function TagPicker({value, onChange}: {value: string[]; onChange: (tags: string[]) => void}) {
  const {data, update} = useStore();
  const [name, setName] = useState('');
  const addTag = () => {
    const label = name.trim();
    if (!label) return;
    const id = newId('t');
    update(d => {
      d.techniqueTags.push({id, label, color: TAG_COLORS[d.techniqueTags.length % TAG_COLORS.length]});
    });
    onChange([...value, id]);
    setName('');
  };
  return (
    <VStack gap={2}>
      <VStack gap={0}>
        <Text weight="semibold">Techniques</Text>
        <Text type="supporting" color="secondary">What this trains. Tap to put a tag on or take it off.</Text>
      </VStack>
      <HStack gap={1} wrap="wrap">
        {data.techniqueTags.map(t => {
          const isOn = value.includes(t.id);
          return (
            <Token
              key={t.id}
              label={t.label}
              color={isOn ? t.color : 'default'}
              icon={isOn ? <Icon icon="check" size="sm" color="inherit" /> : undefined}
              description={isOn ? 'On this node. Tap to take it off.' : 'Not on this node. Tap to add it.'}
              onClick={() => onChange(isOn ? value.filter(x => x !== t.id) : [...value, t.id])}
            />
          );
        })}
      </HStack>
      <HStack gap={2} vAlign="end">
        <TextInput label="New technique" isLabelHidden placeholder="New technique, such as Shifting" value={name} onChange={setName} onKeyDown={e => e.key === 'Enter' && addTag()} />
        <Button size="md" label="Add" onClick={addTag} isDisabled={!name.trim()} />
      </HStack>
    </VStack>
  );
}
