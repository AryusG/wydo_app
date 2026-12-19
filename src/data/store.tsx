import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {findStudent, isStagePassed} from './access';
import {seedData} from './seed';
import type {AppData, Student} from './types';

const STORAGE_KEY = 'wydo-community-v10';

function load(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return withExample(JSON.parse(raw) as AppData);
  } catch {
    // Storage can be blocked (private mode, sandboxed previews). Fall back to the seed.
  }
  return structuredClone(seedData);
}

/** Saved data from before the example student existed gets one. */
function withExample(data: AppData): AppData {
  if (!data.exampleStudent) data.exampleStudent = structuredClone(seedData.exampleStudent);
  return data;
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

type Store = {
  data: AppData;
  update: (recipe: (draft: AppData) => void) => void;
  updateStudent: (id: string, recipe: (student: Student) => void) => void;
  /** Marks a lesson done and passes the stage when it is complete. */
  completeLesson: (studentId: string, lessonId: string) => void;
  reset: () => void;
};

const StoreContext = createContext<Store | null>(null);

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
        if (!student.completedLessonIds.includes(lessonId)) student.completedLessonIds.push(lessonId);
        if (!student.isExample) draft.activity.push({studentId, at: Date.now(), kind: 'lesson'});
        if (isStagePassed(draft, student) && student.stageIndex < draft.stages.length - 1) {
          student.stageIndex += 1;
          student.justUnlockedStageIndex = student.stageIndex;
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
