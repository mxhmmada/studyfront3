import { describe, it, expect } from 'vitest';
import {
  appendPageLink,
  blocksToPlainText,
  countWords,
  hasPageLink,
  linkedPageIds,
  normalizeBlocks,
  removePageLinks,
} from './blocks';
import type { Block } from '@/types/models';

describe('normalizeBlocks', () => {
  it('converts pages written with the old editor', () => {
    const blocks = normalizeBlocks([
      { id: 'a', type: 'heading1', content: 'Cells' },
      { id: 'b', type: 'text', content: 'The membrane controls entry.' },
      { id: 'c', type: 'page', content: 'child-1' },
      { id: 'd', type: 'divider', content: '' },
      { id: 'e', type: 'image', content: 'storage://page-images/u/x.png', metadata: '{"width":320}' },
      { id: 'f', type: 'quote', content: 'To be or not to be' },
    ]);
    expect(blocks.map(b => b.type)).toEqual(['heading', 'paragraph', 'page', 'divider', 'image', 'quote']);
    expect(blocks[0].props).toEqual({ level: 1 });
    expect(blocks[2].props).toEqual({ pageId: 'child-1' });
    expect(blocks[4].props).toEqual({ url: 'storage://page-images/u/x.png', previewWidth: 320 });
    expect(blocksToPlainText(blocks)).toBe('Cells\nThe membrane controls entry.\nTo be or not to be');
  });

  it('leaves blocks that are already in the new format alone', () => {
    const block: Block = { id: 'x', type: 'paragraph', props: {}, content: [{ type: 'text', text: 'hi', styles: {} }], children: [] };
    expect(normalizeBlocks([block])).toEqual([block]);
  });
});

describe('page links', () => {
  const nested: Block[] = [
    { id: '1', type: 'paragraph', props: {}, content: [], children: [] },
    {
      id: '2',
      type: 'toggleListItem',
      props: {},
      content: [{ type: 'text', text: 'More', styles: {} }],
      children: [{ id: '3', type: 'page', props: { pageId: 'deep' }, children: [] }],
    },
  ];

  it('finds and removes links at any depth', () => {
    expect(linkedPageIds(nested)).toEqual(['deep']);
    const cleaned = removePageLinks(nested, ['deep']);
    expect(hasPageLink(cleaned, 'deep')).toBe(false);
    expect(cleaned[1].children).toEqual([]);
  });

  it('adds a link before the trailing empty line, only once', () => {
    const withLink = appendPageLink(nested, 'new');
    expect(withLink.map(b => b.type)).toEqual(['paragraph', 'toggleListItem', 'page']);
    const trailing: Block[] = [...nested, { id: '9', type: 'paragraph', props: {}, content: [], children: [] }];
    const linked = appendPageLink(trailing, 'new');
    expect(linked[linked.length - 1].id).toBe('9');
    expect(linked[linked.length - 2].props).toEqual({ pageId: 'new' });
    expect(appendPageLink(linked, 'new')).toBe(linked);
  });
});

describe('countWords', () => {
  it('counts words across lines', () => {
    expect(countWords('one two\nthree')).toBe(3);
    expect(countWords('   ')).toBe(0);
  });
});
