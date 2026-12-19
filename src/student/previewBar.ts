import {createContext, useContext, type ReactNode} from 'react';

/**
 * The teacher's preview bar. Each full student screen puts it at the top of
 * its own header, so the student layout keeps the whole viewport height.
 */
export const PreviewBarContext = createContext<ReactNode>(null);

export function usePreviewBar(): ReactNode {
  return useContext(PreviewBarContext);
}
