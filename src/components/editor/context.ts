import { createContext } from 'react';
import type { Page } from '@/types/models';

/** What the custom blocks need from the page around the editor. */
export interface EditorPagesContextValue {
  pages: Page[];
  currentPageId: string;
  onOpenPage: (pageId: string) => void;
}

export const EditorPagesContext = createContext<EditorPagesContextValue>({
  pages: [],
  currentPageId: '',
  onOpenPage: () => {},
});
