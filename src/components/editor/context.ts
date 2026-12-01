import { createContext } from 'react';
import type { Block, Page } from '@/types/models';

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

/** Editor actions the block menus need, provided by the editor component. */
export interface EditorActionsContextValue {
  turnIntoPage: (blockId: string) => void;
  moveBlockToPage: (pageId: string, block: Block) => void;
}

export const EditorActionsContext = createContext<EditorActionsContextValue>({
  turnIntoPage: () => {},
  moveBlockToPage: () => {},
});
