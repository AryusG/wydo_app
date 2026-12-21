import {findLesson} from './access';
import type {AppData, Feel, MapNode, Student, TechniqueTag} from './types';

/**
 * The learning map as the student sees it, built from what the admin drew:
 * the outcome, its steps in order, and easier concepts connected underneath.
 * Students don't go through it in order. The guide picks what to work on
 * from how their last try went, drilling down to easier concepts as needed.
 */
export type Skill = MapNode;

export const nodeById = (data: AppData, id: string) => data.map.nodes.find(n => n.id === id);
/** The top of the map: a node like the others. It's only where the layout starts; any node can be a building block for something bigger. */
export const rootOf = (data: AppData) => nodeById(data, data.map.rootId);
/** The big parts right under the destination (what the guide asks about after a try). */
export const stepsOf = (data: AppData): Skill[] => (rootOf(data)?.easierIds ?? []).map(id => nodeById(data, id)).filter((n): n is Skill => n != null);
export const easierOf = (data: AppData, node: Skill): Skill[] => node.easierIds.map(id => nodeById(data, id)).filter((n): n is Skill => n != null);
export const isStep = (data: AppData, id: string) => rootOf(data)?.easierIds.includes(id) ?? false;

/** Everything on the map that has a lesson to learn it with. */
export const learnable = (data: AppData) => data.map.nodes.filter(n => n.lessonId && n.id !== data.map.rootId);
export const isLearned = (student: Student, node: Skill) => !!node.lessonId && student.completedLessonIds.includes(node.lessonId);
export const learnedCount = (data: AppData, student: Student) => learnable(data).filter(n => isLearned(student, n)).length;

/** The step a node sits under (itself, if it's a step). */
export function stepOf(data: AppData, id: string): Skill | undefined {
  if (isStep(data, id)) return nodeById(data, id);
  return stepsOf(data).find(step => below(data, step).some(n => n.id === id));
}

/** Every node under one, nearest first, each once. */
export function below(data: AppData, node: Skill): Skill[] {
  const seen = new Set<string>([node.id]);
  const out: Skill[] = [];
  const queue = [...easierOf(data, node)];
  while (queue.length) {
    const n = queue.shift()!;
    if (seen.has(n.id)) continue;
    seen.add(n.id);
    out.push(n);
    queue.push(...easierOf(data, n));
  }
  return out;
}

/**
 * Drill down: the easiest thing still to learn under a node. Go down while
 * something underneath isn't learned yet; stop at the first node whose
 * easier concepts are all learned (or that has none).
 */
function drillDown(data: AppData, student: Student, node: Skill, seen = new Set<string>()): Skill | null {
  if (seen.has(node.id)) return null;
  seen.add(node.id);
  for (const easier of easierOf(data, node)) {
    if (isLearned(student, easier)) continue;
    return drillDown(data, student, easier, seen) ?? easier;
  }
  return isLearned(student, node) || !node.lessonId ? null : node;
}

/**
 * The guide's suggestions, at most three. After a try: steps that felt hard
 * first, then okay ones. Step by step (or no try yet): the path in order.
 */
export function suggestPlan(data: AppData, student: Student, answers?: Record<string, Feel>): string[] {
  const steps = stepsOf(data);
  const order = answers ? [...steps.filter(s => answers[s.id] === 'hard'), ...steps.filter(s => answers[s.id] === 'okay')] : steps;
  const picks: string[] = [];
  for (const step of order) {
    const next = drillDown(data, student, step);
    if (next && !picks.includes(next.id)) picks.push(next.id);
    if (picks.length === 3) break;
  }
  return picks;
}

/** The student's current plan, dropping anything they've since learned. */
export function currentPlan(data: AppData, student: Student): string[] {
  const plan = (student.plan ?? suggestPlan(data, student)).filter(id => {
    const n = nodeById(data, id);
    return n && !isLearned(student, n);
  });
  return plan.length ? plan : suggestPlan(data, student, student.tries?.at(-1)?.answers);
}

export const lastTry = (student: Student) => student.tries?.at(-1);

/** The tags a node carries, in the order the admin set them up. */
export function tagsOf(data: AppData, node: Skill): TechniqueTag[] {
  return (data.techniqueTags ?? []).filter(t => node.tags?.includes(t.id));
}

/** What a node is built out of: the techniques of everything underneath it, minus its own. */
export function builtFrom(data: AppData, node: Skill): TechniqueTag[] {
  const ids = new Set(below(data, node).flatMap(n => n.tags ?? []));
  for (const t of node.tags ?? []) ids.delete(t);
  return (data.techniqueTags ?? []).filter(t => ids.has(t.id));
}

/** Every lesson that teaches a node. */
export function lessonIdsOf(node: Skill): string[] {
  return node.lessonIds?.length ? node.lessonIds : node.lessonId ? [node.lessonId] : [];
}

/** Every course that teaches a node, through any of its lessons. */
export function coursesOfNode(data: AppData, n: Skill): string[] {
  return [...new Set(lessonIdsOf(n).map(id => findLesson(data.courses, id)?.course.id).filter((c): c is string => c != null))];
}

/**
 * The map with only some nodes on it. A hidden node's links pass through to
 * the shown nodes under it, so the map stays joined up. The top node always stays.
 */
export function mapWithOnly(data: AppData, keep: Set<string>): AppData {
  const shown = new Set([...keep, data.map.rootId]);
  const reach = (id: string, seen = new Set<string>()): string[] => {
    if (seen.has(id)) return [];
    seen.add(id);
    if (shown.has(id)) return [id];
    const n = nodeById(data, id);
    return n ? n.easierIds.flatMap(e => reach(e, seen)) : [];
  };
  const nodes = data.map.nodes
    .filter(n => shown.has(n.id))
    .map(n => ({...n, easierIds: [...new Set(n.easierIds.flatMap(e => reach(e)))]}));
  return {...data, map: {...data.map, nodes}};
}
