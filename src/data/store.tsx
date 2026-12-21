import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {findStudent, isStagePassed} from './access';
import {issueOutcomeCertificate} from './record';
import {seedData} from './seed';
import type {AppData, Student} from './types';

const STORAGE_KEY = 'wydo-community-v18';

function load(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    // Fill in anything added since the data was saved, so older demos keep working.
    if (raw) return {...structuredClone(seedData), ...(JSON.parse(raw) as Partial<AppData>)};
  } catch {
    // Storage can be blocked (private mode, sandboxed previews). Fall back to the seed.
  }
  return structuredClone(seedData);
}

function save(data: AppData) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Same as above: the demo still works, it just forgets on reload.
  }
}

export function newId(prefix: string): string {
  return `${prefix}${Math.random().toString(36).slice(2, 9)}`;
}

export type Store = {
  data: AppData;
  update: (recipe: (draft: AppData) => void) => void;
  updateStudent: (id: string, recipe: (student: Student) => void) => void;
  /** Marks a lesson done and passes the stage when it is complete. */
  completeLesson: (studentId: string, lessonId: string) => void;
  reset: () => void;
};

export const StoreContext = createContext<Store | null>(null);

export function StoreProvider({children}: {children: ReactNode}) {
  const [data, setData] = useState<AppData>(load);

  useEffect(() => save(data), [data]);

  const update = useCallback((recipe: (draft: AppData) => void) => {
    setData(prev => {
      const draft = structuredClone(prev);
      recipe(draft);
      return draft;
    });
  }, []);

  const updateStudent = useCallback(
    (id: string, recipe: (student: Student) => void) =>
      update(draft => {
        const student = findStudent(draft, id);
        if (student) recipe(student);
      }),
    [update],
  );

  const completeLesson = useCallback(
    (studentId: string, lessonId: string) =>
      update(draft => {
        const student = findStudent(draft, studentId);
        if (!student) return;
        const now = Date.now();
        if (!student.completedLessonIds.includes(lessonId)) {
          student.completedLessonIds.push(lessonId);
          student.completedAt = {...student.completedAt, [lessonId]: now};
        }
        if (!student.isExample) draft.activity.push({studentId, at: now, kind: 'lesson'});
        if (!isStagePassed(draft, student)) return;
        const stage = draft.stages[student.stageIndex];
        if (stage && !student.stagePassedAt?.[stage.id]) student.stagePassedAt = {...student.stagePassedAt, [stage.id]: now};
        if (student.stageIndex < draft.stages.length - 1) {
          student.stageIndex += 1;
          student.justUnlockedStageIndex = student.stageIndex;
        } else {
          // The last stage is done: they've reached the outcome.
          issueOutcomeCertificate(draft, student, now);
        }
      }),
    [update],
  );

  const reset = useCallback(() => setData(structuredClone(seedData)), []);

  const value = useMemo(
    () => ({data, update, updateStudent, completeLesson, reset}),
    [data, update, updateStudent, completeLesson, reset],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}

/**
 * After a Stripe checkout comes back paid, record it in this browser's saved
 * data (the app has no database yet). Marks the student's waiting enrolment
 * for that plan as paid, or logs a bought extra. Returns true if anything changed.
 */
export function recordStripePayment(p: {studentId: string | null; item: 'plan' | 'extra'; itemId: string; amount: number; sessionId: string}): boolean {
  if (!p.studentId) return false;
  const data = load();
  if (!data.sales || !findStudent(data, p.studentId)) return false;
  if (p.item === 'plan') {
    const e = [...data.sales.enrolments].reverse().find(x => x.studentId === p.studentId && x.planId === p.itemId);
    if (!e || e.status === 'paid') return false;
    Object.assign(e, {status: 'paid', paidAt: Date.now()});
  } else {
    const id = `pu-${p.sessionId.slice(-12)}`;
    if (data.sales.purchases.some(x => x.id === id)) return false;
    data.sales.purchases.push({id, studentId: p.studentId, extraId: p.itemId, price: p.amount, isFree: false, createdAt: Date.now()});
  }
  save(data);
  return true;
}
