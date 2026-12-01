import { Page } from '@/types/models';

export const getPageChildren = (pages: Page[], parentId: string): Page[] => {
  return pages.filter(page => page.parentId === parentId);
};

export const buildPageTree = (pages: Page[]): Page[] => {
  return pages.filter(page => !page.parentId);
};

/** The chain of pages from the top level down to `pageId` (inclusive). */
export const getPageAncestors = (pages: Page[], pageId: string): Page[] => {
  const byId = new Map(pages.map(p => [p.id, p]));
  const chain: Page[] = [];
  const seen = new Set<string>();
  let current = byId.get(pageId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain;
};
