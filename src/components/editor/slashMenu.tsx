import { useEffect, useRef } from 'react';
import type { SuggestionMenuProps } from '@blocknote/react';
import { cn } from '@/lib/utils';
import type { NotionSlashItem } from './slashItems';

/** Notion-looking menu: groups, icon tiles, and the Markdown hint on the right. */
export function NotionSlashMenu({ items, selectedIndex, onItemClick, loadingState }: SuggestionMenuProps<NotionSlashItem>) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  if (loadingState === 'loaded' && items.length === 0) {
    return (
      <div className="notion-menu w-[324px] px-3 py-2.5 text-sm text-muted-foreground">No results</div>
    );
  }

  let lastGroup: string | undefined;
  return (
    <div className="notion-menu w-[324px] flex flex-col max-h-[min(40vh,380px)]" role="listbox">
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar py-1.5">
        {items.map((item, index) => {
          const header = item.group !== lastGroup ? item.group : undefined;
          lastGroup = item.group;
          const Tile = item.tile;
          const selected = index === selectedIndex;
          return (
            <div key={item.id}>
              {header && <div className="px-3.5 pt-2 pb-1 text-xs font-medium text-muted-foreground">{header}</div>}
              <button
                data-selected={selected}
                role="option"
                aria-selected={selected}
                onMouseDown={e => e.preventDefault()}
                onClick={() => onItemClick?.(item)}
                className={cn(
                  'w-[calc(100%-8px)] mx-1 flex items-center gap-2.5 px-2.5 h-[46px] rounded-md text-left',
                  selected && 'bg-[hsl(var(--notion-hover))]'
                )}
              >
                <span className="notion-menu-tile">
                  {item.colorSwatch ? (
                    <span
                      className={cn('notion-color-swatch', item.colorSwatch.background && 'is-background')}
                      data-text-color={item.colorSwatch.background ? undefined : item.colorSwatch.color}
                      data-background-color={item.colorSwatch.background ? item.colorSwatch.color : undefined}
                    >
                      A
                    </span>
                  ) : (
                    Tile && <Tile className="w-5 h-5" />
                  )}
                </span>
                <span className="flex-1 truncate text-sm text-foreground">{item.title}</span>
                {item.badge && <span className="text-xs text-muted-foreground font-mono">{item.badge}</span>}
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex-shrink-0 flex items-center justify-between px-3.5 h-9 border-t border-[hsl(var(--notion-divider))] text-xs text-muted-foreground">
        <span>Type '/' on the page</span>
        <span>esc</span>
      </div>
    </div>
  );
}
