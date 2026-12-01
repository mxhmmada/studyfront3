// This module defines the editor schema (not a component module), so fast refresh doesn't apply.
/* eslint-disable react-refresh/only-export-components */
import { useContext, useMemo, useState } from 'react';
import { BlockNoteSchema, createHeadingBlockSpec, defaultBlockSpecs, defaultProps } from '@blocknote/core';
import { createReactBlockSpec } from '@blocknote/react';
import { FileText, Search } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { IconPicker } from './IconPicker';
import { EditorPagesContext } from './context';

function PageLinkPicker({ onPick }: { onPick: (pageId: string) => void }) {
  const { pages, currentPageId } = useContext(EditorPagesContext);
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages
      .filter(p => p.id !== currentPageId)
      .filter(p => !q || (p.title || 'Untitled').toLowerCase().includes(q))
      .slice(0, 8);
  }, [pages, currentPageId, query]);

  return (
    <div className="notion-link-picker" contentEditable={false}>
      <div className="flex items-center gap-2 px-2 h-9 border-b border-[hsl(var(--notion-divider))]">
        <Search className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
        <input
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search for a page…"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <div className="py-1 max-h-60 overflow-y-auto">
        {results.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">No pages found</p>}
        {results.map(p => (
          <button
            key={p.id}
            onClick={() => onPick(p.id)}
            className="w-full flex items-center gap-2 px-3 h-8 text-sm text-left hover:bg-[hsl(var(--notion-hover))]"
          >
            <span className="w-5 text-center">{p.icon || <FileText className="w-4 h-4 inline text-[hsl(var(--notion-icon))]" />}</span>
            <span className="truncate">{p.title || 'Untitled'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A link to a sub-page or another page, shown like Notion: icon + underlined title. */
export const PageLinkBlock = createReactBlockSpec(
  {
    type: 'page',
    propSchema: {
      pageId: { default: '' },
    },
    content: 'none',
  },
  {
    render: function PageLinkRender({ block, editor }) {
      const { pages, onOpenPage } = useContext(EditorPagesContext);
      const target = pages.find(p => p.id === block.props.pageId);

      if (!block.props.pageId) {
        return <PageLinkPicker onPick={pageId => editor.updateBlock(block, { props: { pageId } })} />;
      }

      return (
        <div
          className="notion-page-link"
          role="link"
          tabIndex={0}
          contentEditable={false}
          onClick={() => target && onOpenPage(target.id)}
          onKeyDown={e => {
            if (e.key === 'Enter' && target) onOpenPage(target.id);
          }}
        >
          <span className="notion-page-link-icon">
            {target?.icon ? target.icon : <FileText className="w-[18px] h-[18px]" strokeWidth={1.6} />}
          </span>
          <span className={target ? 'notion-page-link-title' : 'notion-page-link-title notion-page-link-missing'}>
            {target ? target.title || 'Untitled' : 'Page not found'}
          </span>
        </div>
      );
    },
  }
);

/** Boxed text with an emoji, for tips, warnings and key points. */
export const CalloutBlock = createReactBlockSpec(
  {
    type: 'callout',
    propSchema: {
      textColor: defaultProps.textColor,
      backgroundColor: { default: 'gray' as const },
      emoji: { default: '💡' },
    },
    content: 'inline',
  },
  {
    render: function CalloutRender({ block, editor, contentRef }) {
      const [open, setOpen] = useState(false);
      return (
        <div className="notion-callout">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button className="notion-callout-icon" contentEditable={false} aria-label="Change icon">
                {block.props.emoji || '💡'}
              </button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-auto" align="start">
              <IconPicker
                onSelect={emoji => {
                  editor.updateBlock(block, { props: { emoji } });
                  setOpen(false);
                }}
                onRemove={() => {
                  editor.updateBlock(block, { props: { emoji: '' } });
                  setOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
          <div className="notion-callout-content" ref={contentRef} />
        </div>
      );
    },
  }
);

// Notion's blocks. Headings stop at H3, like Notion.
const { heading: _heading, ...baseBlocks } = defaultBlockSpecs;

export const notionSchema = BlockNoteSchema.create({
  blockSpecs: {
    ...baseBlocks,
    heading: createHeadingBlockSpec({ levels: [1, 2, 3], allowToggleHeadings: true }),
    page: PageLinkBlock(),
    callout: CalloutBlock(),
  },
});

export type NotionEditor = typeof notionSchema.BlockNoteEditor;
export type NotionBlock = typeof notionSchema.Block;
export type NotionPartialBlock = typeof notionSchema.PartialBlock;
