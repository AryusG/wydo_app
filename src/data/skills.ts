import type {Feel, Student} from './types';

/**
 * The map: the outcome at the top, the parts it's made of under it, and the
 * foundations under each part. Students don't go through it in order. The
 * guide picks what to work on from how their last try went.
 *
 * Placeholder topics for the demo. Each one opens a lesson (its exercises
 * and check), and it counts as learned once that lesson is done.
 */
export type Skill = {
  id: string;
  title: string;
  /** What the guide asks about this part after a try. Parts only. */
  question?: string;
  lessonId: string;
  foundations?: Skill[];
};

export const skillMap: Skill[] = [
  {
    id: 'notes', title: 'Reading the notes', question: 'How was reading the notes?', lessonId: 'c1l1',
    foundations: [
      {id: 'note-names', title: 'Note names', lessonId: 'c1l1a'},
      {id: 'ledger-lines', title: 'Notes above and below the staff', lessonId: 'c1l1a1'},
    ],
  },
  {
    id: 'rhythm', title: 'Rhythm', question: 'How was the rhythm? Did you stay in time?', lessonId: 'c1l3',
    foundations: [
      {id: 'counting', title: 'Counting the beat', lessonId: 'c1l1b'},
      {id: 'fractions', title: 'Halves and quarters of a beat', lessonId: 'c1l1b1'},
    ],
  },
  {
    id: 'bowing', title: 'Bowing', question: 'How did the bow feel?', lessonId: 'c1l2',
    foundations: [
      {id: 'bow-hold', title: 'Bow hold', lessonId: 'c1l1b2'},
      {id: 'straight-bow', title: 'A straight bow', lessonId: 'c1l1b2a'},
    ],
  },
  {
    id: 'shifting', title: 'Shifting', question: 'How were the shifts up and down the neck?', lessonId: 'c2l1',
    foundations: [
      {id: 'finger-patterns', title: 'Finger patterns', lessonId: 'c3l1'},
    ],
  },
  {
    id: 'intonation', title: 'Playing in tune', question: 'Did it sound in tune?', lessonId: 'c2l2',
    foundations: [
      {id: 'listening', title: 'Hearing high and low', lessonId: 'c3l2'},
    ],
  },
];

export const allSkills = (): Skill[] => skillMap.flatMap(p => [p, ...(p.foundations ?? [])]);
export const skillById = (id: string) => allSkills().find(s => s.id === id);
export const partOf = (id: string) => skillMap.find(p => p.id === id || p.foundations?.some(f => f.id === id));
export const isLearned = (student: Student, skill: Skill) => student.completedLessonIds.includes(skill.lessonId);

/** The next thing to learn in one part: its first unlearned foundation, then the part itself. */
function nextIn(student: Student, part: Skill): Skill | null {
  return [...(part.foundations ?? []), part].find(s => !isLearned(student, s)) ?? null;
}

/**
 * The guide's suggestions, at most three. After a try: the parts that felt
 * hard first, then okay ones. Step by step (or no try yet): from the bottom up,
 * part by part.
 */
export function suggestPlan(student: Student, answers?: Record<string, Feel>): string[] {
  const order = answers
    ? [...skillMap.filter(p => answers[p.id] === 'hard'), ...skillMap.filter(p => answers[p.id] === 'okay')]
    : skillMap;
  const picks: string[] = [];
  for (const part of order) {
    const next = nextIn(student, part);
    if (next) picks.push(next.id);
    if (picks.length === 3) break;
  }
  return picks;
}

/** The student's current plan, dropping anything they've since learned. */
export function currentPlan(student: Student): string[] {
  const plan = (student.plan ?? suggestPlan(student)).filter(id => {
    const s = skillById(id);
    return s && !isLearned(student, s);
  });
  return plan.length ? plan : suggestPlan(student, student.tries?.at(-1)?.answers);
}

export const learnedCount = (student: Student) => allSkills().filter(s => isLearned(student, s)).length;
export const lastTry = (student: Student) => student.tries?.at(-1);
