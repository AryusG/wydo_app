import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import {
  CheckboxList,
  CheckboxListItem,
} from "@astryxdesign/core/CheckboxList";
import { Dialog } from "@astryxdesign/core/Dialog";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Item } from "@astryxdesign/core/Item";
import { List } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { HStack, VStack } from "@astryxdesign/core/Stack";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { CoursesPage } from "./CoursesPage";
import { findLesson, lessonsOf } from "../data/access";
import { below, easierOf, nodeById } from "../data/skills";
import { newId, useStore } from "../data/store";
import type { AppData, Lesson, MapNode } from "../data/types";
import { MapGraph } from "./MapGraph";

/** Every lesson in every course, sub-topics included, with where it lives. */
function allLessons(data: AppData): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const walk = (trail: string, list: Lesson[]) => {
    for (const l of list) {
      out.push({ value: l.id, label: `${trail} › ${l.title}` });
      walk(`${trail} › ${l.title}`, l.children ?? []);
    }
  };
  for (const c of data.courses) walk(c.title, lessonsOf(c));
  return out;
}

/** Which course a node's lesson belongs to, if any. */
export function courseOfNode(data: AppData, n: MapNode): string | null {
  return n.lessonId
    ? (findLesson(data.courses, n.lessonId)?.course.id ?? null)
    : null;
}

/**
 * The Learning Map: the outcome at the top, the steps to it in order, and
 * easier concepts connected underneath, so the guide can drill down when a
 * student struggles. Course toggles light up the nodes each course covers.
 */
export function MapPage() {
  const { data, update } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isOutcomeOpen, setIsOutcomeOpen] = useState(false);
  const [isLessons, setIsLessons] = useState(false);
  const [shown, setShown] = useState<string[]>([]);
  const steps = data.map.steps
    .map((id) => nodeById(data, id))
    .filter((n): n is MapNode => n != null);

  const add = (onPath: boolean, under?: string) => {
    const id = newId("n");
    update((d) => {
      d.map.nodes.push({
        id,
        title: onPath ? `Step ${d.map.steps.length + 1}` : "New concept",
        note: "",
        lessonId: null,
        easierIds: [],
      });
      if (onPath) d.map.steps.push(id);
      if (under) d.map.nodes.find((n) => n.id === under)?.easierIds.push(id);
    });
    setEditingId(id);
  };
  const move = (from: number, to: number) =>
    update((d) => {
      const [id] = d.map.steps.splice(from, 1);
      d.map.steps.splice(to, 0, id);
    });

  if (isLessons)
    return (
      <VStack gap={4}>
        <HStack>
          <Button
            variant="ghost"
            label="Back to the map"
            icon={<Icon icon="chevronLeft" />}
            onClick={() => setIsLessons(false)}
          />
        </HStack>
        <CoursesPage />
      </VStack>
    );

  const inCount = (courseId: string) =>
    data.map.nodes.filter((n) => courseOfNode(data, n) === courseId).length;
  const highlight = shown.length
    ? new Set(
        data.map.nodes
          .filter((n) => shown.includes(courseOfNode(data, n) ?? ""))
          .map((n) => n.id),
      )
    : null;

  return (
    <VStack gap={6}>
      <HStack hAlign="between" vAlign="end" gap={4} wrap="wrap">
        <VStack gap={1}>
          <Heading level={1}>Learning Map</Heading>
          <Text color="secondary">
            Start with the steps to the outcome in order, then connect easier
            concepts underneath. The guide drills down through them when a
            student struggles.
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button label="Add step" onClick={() => add(true)} />
          <Button label="Add concept" onClick={() => add(false)} />
          <Button
            variant="ghost"
            label="Courses and lessons"
            onClick={() => setIsLessons(true)}
          />
        </HStack>
      </HStack>

      <VStack gap={2}>
        <Text weight="semibold">Show what each course covers</Text>
        <HStack gap={2} wrap="wrap">
          {data.courses.map((c) => (
            <ToggleButton
              key={c.id}
              size="sm"
              label={`${c.title} · ${inCount(c.id)}`}
              isPressed={shown.includes(c.id)}
              onPressedChange={(on) =>
                setShown((list) =>
                  on ? [...list, c.id] : list.filter((x) => x !== c.id),
                )
              }
            />
          ))}
        </HStack>
      </VStack>

      <MapGraph
        onOpen={setEditingId}
        onOpenOutcome={() => setIsOutcomeOpen(true)}
        highlight={highlight}
      />

      <VStack gap={3}>
        <VStack gap={0.5}>
          <Heading level={2}>Path order</Heading>
          <Text color="secondary">
            The steps in the order you'd teach them. Students don't have to
            follow it.
          </Text>
        </VStack>
        <List edge="outset">
          {steps.map((n, i) => (
            <Item
              key={n.id}
              label={`${i + 1}. ${n.title}`}
              description={`${easierOf(data, n).length} easier underneath`}
              onClick={() => setEditingId(n.id)}
              endContent={
                <HStack gap={1}>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={`Move ${n.title} up`}
                    icon={<Icon icon="arrowUp" />}
                    isDisabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  />
                  <IconButton
                    variant="ghost"
                    size="sm"
                    label={`Move ${n.title} down`}
                    icon={<Icon icon="arrowDown" />}
                    isDisabled={i === steps.length - 1}
                    onClick={() => move(i, i + 1)}
                  />
                </HStack>
              }
            />
          ))}
        </List>
      </VStack>

      <Dialog
        isOpen={isOutcomeOpen}
        onOpenChange={setIsOutcomeOpen}
        width={520}
        padding={5}
        purpose="form"
      >
        <VStack gap={4}>
          <Heading level={3}>Final destination</Heading>
          <TextInput
            label="What they'll be able to do"
            value={data.outcome.title}
            onChange={(v) => update((d) => void (d.outcome.title = v))}
          />
          <TextArea
            label="Description"
            value={data.outcome.description}
            onChange={(v) => update((d) => void (d.outcome.description = v))}
            rows={3}
          />
          <HStack hAlign="end">
            <Button
              variant="primary"
              label="Done"
              onClick={() => setIsOutcomeOpen(false)}
            />
          </HStack>
        </VStack>
      </Dialog>

      <NodeEditor
        id={editingId}
        onClose={() => setEditingId(null)}
        onAddUnder={(id) => add(false, id)}
      />
    </VStack>
  );
}

function NodeEditor({
  id,
  onClose,
  onAddUnder,
}: {
  id: string | null;
  onClose: () => void;
  onAddUnder: (id: string) => void;
}) {
  const { data, update } = useStore();
  const node = id ? nodeById(data, id) : undefined;
  const edit = (recipe: (n: MapNode) => void) =>
    update((d) => {
      const n = d.map.nodes.find((x) => x.id === id);
      if (n) recipe(n);
    });
  // Anything already above this node can't go under it, or the map would loop.
  const above = node
    ? new Set(
        data.map.nodes
          .filter((n) => below(data, n).some((b) => b.id === node.id))
          .map((n) => n.id),
      )
    : new Set<string>();
  const choices = node
    ? data.map.nodes.filter(
        (n) =>
          n.id !== node.id &&
          !above.has(n.id) &&
          !data.map.steps.includes(n.id),
      )
    : [];
  const onPath = node ? data.map.steps.includes(node.id) : false;

  return (
    <Dialog
      isOpen={node != null}
      onOpenChange={(open) => !open && onClose()}
      width={520}
      padding={0}
      purpose="form"
    >
      {node && (
        <VStack className="dialog-frame">
          {/* The form scrolls; Delete and Done stay pinned at the bottom. */}
          <VStack gap={4} padding={5} className="dialog-scroll">
            <Heading level={3}>{onPath ? "Step" : "Concept"}</Heading>
            <TextInput
              label="Name"
              value={node.title}
              onChange={(v) => edit((n) => void (n.title = v))}
            />
            <TextArea
              label="Note"
              description="Optional. Students see it when the guide asks about this."
              value={node.note}
              onChange={(v) => edit((n) => void (n.note = v))}
              rows={2}
            />
            <Selector
              label="Lesson that teaches it"
              value={node.lessonId ?? ""}
              onChange={(v) => edit((n) => void (n.lessonId = v || null))}
              options={[{ value: "", label: "None yet" }, ...allLessons(data)]}
            />
            <Switch
              label="On the path"
              description="Steps on the path are part of the outcome itself. Turn off for a supporting concept."
              value={onPath}
              onChange={(on) =>
                update((d) => {
                  d.map.steps = on
                    ? [...d.map.steps, node.id]
                    : d.map.steps.filter((s) => s !== node.id);
                })
              }
            />
            <CheckboxList
              label="Easier concepts underneath"
              description="Where the guide drills down to from here."
              value={node.easierIds}
              onChange={(v) => edit((n) => void (n.easierIds = v))}
            >
              {choices.map((c) => (
                <CheckboxListItem
                  key={c.id}
                  value={c.id}
                  label={c.title}
                  description={
                    easierOf(data, c).length
                      ? `Has ${easierOf(data, c).length} easier underneath`
                      : undefined
                  }
                />
              ))}
            </CheckboxList>
            <HStack>
              <Button
                size="sm"
                label="Add a new easier concept"
                onClick={() => onAddUnder(node.id)}
              />
            </HStack>
          </VStack>
          <HStack hAlign="between" padding={4} className="dialog-footer">
            <Button
              variant="ghost"
              label="Delete"
              onClick={() => {
                update((d) => {
                  d.map.nodes = d.map.nodes.filter((n) => n.id !== node.id);
                  d.map.steps = d.map.steps.filter((s) => s !== node.id);
                  for (const n of d.map.nodes)
                    n.easierIds = n.easierIds.filter((e) => e !== node.id);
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
