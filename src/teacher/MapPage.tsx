import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {IconButton} from '@astryxdesign/core/IconButton';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {CoursesPage} from './CoursesPage';
import {findLesson, lessonsOf} from '../data/access';
import {below, easierOf, nodeById} from '../data/skills';
import {newId, useStore} from '../data/store';
import type {AppData, Lesson, MapNode} from '../data/types';
import {MapCanvas} from './MapGraph';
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

/** Which course a node's lesson belongs to, if any. */
export function courseOfNode(data: AppData, n: MapNode): string | null {
  return n.lessonId ? (findLesson(data.courses, n.lessonId)?.course.id ?? null) : null;
}

/**
 * The Learning Map: the outcome at the top, the steps to it in order, and
 * easier concepts connected underneath, so the guide can drill down when a
 * student struggles. Course toggles light up the nodes each course covers.
 */
export function MapPage() {
  const {data, update} = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLessons, setIsLessons] = useState(false);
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
                <ViewSwitch isLessons onChange={setIsLessons} />
              </HStack>
              <CoursesPage />
            </VStack>
          </LayoutContent>
        }
      />
    );

  const inCount = (courseId: string) => data.map.nodes.filter(n => courseOfNode(data, n) === courseId).length;
  // A course sets its own order: the order of its lessons, nested ones included.
  const order = shown.length
    ? shown.flatMap(courseId => {
        const course = data.courses.find(c => c.id === courseId);
        if (!course) return [];
        const walk = (list: Lesson[]): string[] => list.flatMap(l => [...data.map.nodes.filter(n => n.lessonId === l.id).map(n => n.id), ...walk(l.children ?? [])]);
        return walk(lessonsOf(course));
      })
    : null;
  const highlight = shown.length ? new Set(data.map.nodes.filter(n => shown.includes(courseOfNode(data, n) ?? '')).map(n => n.id)) : null;
  // Each toggled course shows where it ends. Nothing is a final destination until a course is on.
  const destinations = new Set(
    shown.flatMap(courseId => {
      const course = data.courses.find(c => c.id === courseId);
      if (course?.destinationId && nodeById(data, course.destinationId)) return [course.destinationId];
      const mine = data.map.nodes.filter(n => courseOfNode(data, n) === courseId);
      const top = mine.find(n => !mine.some(m => m.easierIds.includes(n.id)));
      return top ? [top.id] : [];
    }),
  );
  destinations.forEach(d => highlight?.add(d));

  return (
    <Stack className="map-stage">
      <MapCanvas
        onOpen={setEditingId}
        order={order}
        onAddAt={pos => add(undefined, pos)}
        onAddUnder={id => add(id)}
        highlight={highlight}
        destinations={destinations}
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
                Click empty space to add a node. Hover a node for + to add one under it. Pick a course to see where it ends and its order.
              </Text>
            </Card>
          </>
        )}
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
  // Anything already above this node can't go under it, or the map would loop.
  const above = node ? new Set(data.map.nodes.filter(n => below(data, n).some(b => b.id === node.id)).map(n => n.id)) : new Set<string>();
  const isRoot = node?.id === data.map.rootId;
  const choices = node ? data.map.nodes.filter(n => n.id !== node.id && n.id !== data.map.rootId && !above.has(n.id)) : [];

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
            <Selector
              label="Lesson that teaches it"
              value={node.lessonId ?? ''}
              onChange={v => edit(n => void (n.lessonId = v || null))}
              options={[{value: '', label: 'None yet'}, ...allLessons(data)]}
            />
            <CheckboxList label="Easier concepts underneath" description="Where the guide drills down to from here." value={node.easierIds} onChange={v => edit(n => void (n.easierIds = v))}>
              {choices.map(c => (
                <CheckboxListItem key={c.id} value={c.id} label={c.title} description={easierOf(data, c).length ? `Has ${easierOf(data, c).length} easier underneath` : undefined} />
              ))}
            </CheckboxList>
            <HStack>
              <Button size="sm" label="Add a new easier concept" onClick={() => onAddUnder(node.id)} />
            </HStack>
            <CheckboxList
              label="Final destination of"
              description="When you toggle one of these courses on, this node shows as where it ends."
              value={data.courses.filter(c => c.destinationId === node.id).map(c => c.id)}
              onChange={v =>
                update(d => {
                  d.courses.forEach(c => {
                    if (v.includes(c.id)) c.destinationId = node.id;
                    else if (c.destinationId === node.id) c.destinationId = undefined;
                  });
                })
              }
            >
              {data.courses.map(c => (
                <CheckboxListItem key={c.id} value={c.id} label={c.title} />
              ))}
            </CheckboxList>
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
