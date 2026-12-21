import {createContext, useContext, useMemo, type ReactNode} from 'react';
import {StoreContext, useStore, type Store} from './store';

/**
 * Read-only mode, for the parent view: a parent sees exactly what their child
 * sees, but nothing they tap is saved. Every write to the store is dropped
 * here, so no screen can change the student's progress by accident.
 */
const ReadOnlyContext = createContext(false);

export function useIsReadOnly(): boolean {
  return useContext(ReadOnlyContext);
}

const ignore = () => {};

export function ReadOnly({children}: {children: ReactNode}) {
  const store = useStore();
  const readOnlyStore = useMemo<Store>(
    () => ({data: store.data, update: ignore, updateStudent: ignore, completeLesson: ignore, reset: ignore}),
    [store.data],
  );
  return (
    <ReadOnlyContext.Provider value={true}>
      <StoreContext.Provider value={readOnlyStore}>{children}</StoreContext.Provider>
    </ReadOnlyContext.Provider>
  );
}
