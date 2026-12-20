import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Selector} from '@astryxdesign/core/Selector';
import {HStack, Stack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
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
  const [isOutcomeOpen, setIsOutcomeOpen] = useState(false);
  const [isLessons, setIsLessons] = useState(false);
  const [shown, setShown] = useState<string[]>([]);

  const add = (onPath: boolean, under?: string, pos?: {x: number; y: number}) => {
    const id = newId('n');
    update(d => {
      d.map.nodes.push({id, title: onPath ? `Step ${d.map.steps.length + 1}` : 'New concept', note: '', lessonId: null, easierIds: [], ...(pos ? {pos} : {})});
      if (onPath) d.map.steps.push(id);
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
              <HStack>
                <Button variant="ghost" label="Back to the map" icon={<Icon icon="chevronLeft" />} onClick={() => setIsLessons(false)} />
              </HStack>
              <CoursesPage />
            </VStack>
          </LayoutContent>
        }
      />
    );

  const inCount = (courseId: string) => data.map.nodes.filter(n => courseOfNode(data, n) === courseId).length;
  const highlight = shown.length ? new Set(data.map.nodes.filter(n => shown.includes(courseOfNode(data, n) ?? '')).map(n => n.id)) : null;

  return (
    <Stack className="map-stage">
      <MapCanvas
        onOpen={setEditingId}
        onOpenOutcome={() => setIsOutcomeOpen(true)}
        onAddAt={pos => add(false, undefined, pos)}
        onAddUnder={id => add(false, id)}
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
            <Card padding={2} elevation="med" className="map-panel map-panel-tools">
              <HStack gap={1} wrap="wrap">
                <Button size="sm" variant="primary" label="Add step" icon={<PlusIcon />} onClick={() => add(true)} />
                <Button size="sm" label="Add concept" icon={<PlusIcon />} onClick={() => add(false)} />
                <Button size="sm" variant="ghost" label="Courses and lessons" onClick={() => setIsLessons(true)} />
              </HStack>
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
                Click empty space to add a concept. Hover a node for + to add one under it. Drag to move, pinch to zoom.
              </Text>
            </Card>
          </>
        )}
      />

      <Dialog isOpen={isOutcomeOpen} onOpenChange={setIsOutcomeOpen} width={520} padding={5} purpose="info">
        <VStack gap={4}>
          <DialogHeader title="Final destination" onOpenChange={setIsOutcomeOpen} />
          <TextInput label="What they'll be able to do" value={data.outcome.title} onChange={v => update(d => void (d.outcome.title = v))} />
          <TextArea label="Description" value={data.outcome.description} onChange={v => update(d => void (d.outcome.description = v))} rows={3} />
          <HStack hAlign="end">
            <Button variant="primary" label="Done" onClick={() => setIsOutcomeOpen(false)} />
          </HStack>
        </VStack>
      </Dialog>

      <NodeEditor id={editingId} onClose={() => setEditingId(null)} onAddUnder={id => add(false, id)} />
    </Stack>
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
  const choices = node ? data.map.nodes.filter(n => n.id !== node.id && !above.has(n.id) && !data.map.steps.includes(n.id)) : [];
  const onPath = node ? data.map.steps.includes(node.id) : false;
  const index = node ? data.map.steps.indexOf(node.id) : -1;
  const moveTo = (to: number) =>
    update(d => {
      const [moved] = d.map.steps.splice(index, 1);
      d.map.steps.splice(to, 0, moved);
    });

  return (
    <Dialog isOpen={node != null} onOpenChange={open => !open && onClose()} width={520} padding={0} purpose="info">
      {node && (
        <VStack className="dialog-frame">
          {/* The form scrolls; Delete and Done stay pinned at the bottom. */}
          <VStack gap={4} padding={5} className="dialog-scroll">
            <DialogHeader title={onPath ? 'Step' : 'Concept'} onOpenChange={open => !open && onClose()} />
            <TextInput label="Name" value={node.title} onChange={v => edit(n => void (n.title = v))} />
            <TextArea label="Note" description="Optional. Students see it when the guide asks about this." value={node.note} onChange={v => edit(n => void (n.note = v))} rows={2} />
            <Selector
              label="Lesson that teaches it"
              value={node.lessonId ?? ''}
              onChange={v => edit(n => void (n.lessonId = v || null))}
              options={[{value: '', label: 'None yet'}, ...allLessons(data)]}
            />
            <Switch
              label="On the path"
              description="Steps on the path are part of the outcome itself. Turn off for a supporting concept."
              value={onPath}
              onChange={on =>
                update(d => {
                  d.map.steps = on ? [...d.map.steps, node.id] : d.map.steps.filter(s => s !== node.id);
                })
              }
            />
            {onPath && (
              <HStack gap={2} vAlign="center">
                <Text color="secondary">{`Step ${index + 1} of ${data.map.steps.length} on the path`}</Text>
                <Button size="sm" label="Move earlier" isDisabled={index <= 0} onClick={() => moveTo(index - 1)} />
                <Button size="sm" label="Move later" isDisabled={index >= data.map.steps.length - 1} onClick={() => moveTo(index + 1)} />
              </HStack>
            )}
            <CheckboxList label="Easier concepts underneath" description="Where the guide drills down to from here." value={node.easierIds} onChange={v => edit(n => void (n.easierIds = v))}>
              {choices.map(c => (
                <CheckboxListItem key={c.id} value={c.id} label={c.title} description={easierOf(data, c).length ? `Has ${easierOf(data, c).length} easier underneath` : undefined} />
              ))}
            </CheckboxList>
            <HStack>
              <Button size="sm" label="Add a new easier concept" onClick={() => onAddUnder(node.id)} />
            </HStack>
          </VStack>
          <HStack hAlign="between" padding={4} className="dialog-footer">
            <Button
              variant="ghost"
              label="Delete"
              onClick={() => {
                update(d => {
                  d.map.nodes = d.map.nodes.filter(n => n.id !== node.id);
                  d.map.steps = d.map.steps.filter(s => s !== node.id);
                  for (const n of d.map.nodes) n.easierIds = n.easierIds.filter(e => e !== node.id);
                });
                onClose();
              }}
            />
            <Button variant="primary" label="Done" onClick={onClose} />
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}
