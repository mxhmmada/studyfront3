import { v4 as uuidv4 } from 'uuid';
import type { Block, LegacyBlock } from '@/types/models';

/** Type of the block that links to a sub-page (or another page). */
export const PAGE_BLOCK = 'page';

function isLegacyBlock(value: unknown): value is LegacyBlock {
  if (!value || typeof value !== 'object') return false;
  const b = value as Record<string, unknown>;
  return typeof b.content === 'string' && !('props' in b) && !('children' in b);
}

const text = (value: string) => (value ? [{ type: 'text', text: value, styles: {} }] : []);

function fromLegacy(block: LegacyBlock): Block {
  const id = block.id || uuidv4();
  switch (block.type) {
    case 'heading1':
    case 'heading2':
    case 'heading3':
      return { id, type: 'heading', props: { level: Number(block.type.slice(-1)) }, content: text(block.content), children: [] };
    case 'quote':
      return { id, type: 'quote', props: {}, content: text(block.content), children: [] };
    case 'divider':
      return { id, type: 'divider', props: {}, children: [] };
    case 'page':
      return { id, type: PAGE_BLOCK, props: { pageId: block.content }, children: [] };
    case 'image': {
      let width: number | undefined;
      try {
        width = block.metadata ? JSON.parse(block.metadata).width : undefined;
      } catch {
        width = undefined;
      }
      return { id, type: 'image', props: { url: block.content, ...(width ? { previewWidth: width } : {}) }, children: [] };
    }
    default:
      return { id, type: 'paragraph', props: {}, content: text(block.content), children: [] };
  }
}

/**
 * Turns whatever is stored for a page into editor blocks, converting pages
 * written with the old editor. Pages are saved back in the new format on
 * their next edit.
 */
export function normalizeBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(b => b && typeof b === 'object')
    .map(b => (isLegacyBlock(b) ? fromLegacy(b) : (b as Block)));
}

function walk(blocks: Block[], visit: (block: Block) => void) {
  for (const block of blocks) {
    visit(block);
    if (Array.isArray(block.children)) walk(block.children, visit);
  }
}

export function pageBlockTarget(block: Block): string | null {
  if (block.type !== PAGE_BLOCK) return null;
  const id = block.props?.pageId;
  return typeof id === 'string' && id ? id : null;
}

/** Ids of every page linked from these blocks (at any nesting level). */
export function linkedPageIds(blocks: Block[]): string[] {
  const ids: string[] = [];
  walk(blocks, b => {
    const id = pageBlockTarget(b);
    if (id) ids.push(id);
  });
  return ids;
}

export function hasPageLink(blocks: Block[], pageId: string): boolean {
  return linkedPageIds(blocks).includes(pageId);
}

/** Removes links to the given pages, wherever they are nested. */
export function removePageLinks(blocks: Block[], pageIds: string[]): Block[] {
  return blocks
    .filter(b => {
      const id = pageBlockTarget(b);
      return !id || !pageIds.includes(id);
    })
    .map(b => (Array.isArray(b.children) && b.children.length ? { ...b, children: removePageLinks(b.children, pageIds) } : b));
}

export function createPageLinkBlock(pageId: string): Block {
  return { id: uuidv4(), type: PAGE_BLOCK, props: { pageId }, children: [] };
}

/** Adds a link to a page at the end, unless one is already there. */
export function appendPageLink(blocks: Block[], pageId: string): Block[] {
  if (hasPageLink(blocks, pageId)) return blocks;
  // Notion keeps an empty line at the end; insert the link before it.
  const last = blocks[blocks.length - 1];
  const lastIsEmptyText = last && last.type === 'paragraph' && inlineText(last.content).length === 0;
  if (lastIsEmptyText) return [...blocks.slice(0, -1), createPageLinkBlock(pageId), last];
  return [...blocks, createPageLinkBlock(pageId)];
}

/** Plain text of a block's inline content (or table cells). */
export function inlineText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map(item => {
        if (!item || typeof item !== 'object') return '';
        const it = item as Record<string, unknown>;
        if (typeof it.text === 'string') return it.text;
        if (it.content !== undefined) return inlineText(it.content);
        return '';
      })
      .join('');
  }
  if (content && typeof content === 'object') {
    const table = content as { rows?: { cells?: unknown[] }[] };
    if (Array.isArray(table.rows)) {
      return table.rows
        .map(r => (r.cells || []).map(c => inlineText((c as { content?: unknown })?.content ?? c)).join(' '))
        .join(' ');
    }
  }
  return '';
}

/** All the text on a page, one line per block. Used for search and word counts. */
export function blocksToPlainText(blocks: Block[]): string {
  const lines: string[] = [];
  walk(blocks, b => {
    const t = inlineText(b.content).trim();
    if (t) lines.push(t);
  });
  return lines.join('\n');
}

export function countWords(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

export function newPageBlocks(): Block[] {
  return [{ id: uuidv4(), type: 'paragraph', props: {}, content: [], children: [] }];
}
