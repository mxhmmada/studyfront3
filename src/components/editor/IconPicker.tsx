import { useEffect, useMemo, useRef, useState } from 'react';
import { Shuffle } from 'lucide-react';
import type { FrimousseEmoji, FrimousseEmojiData } from '@blocknote/core/emoji-data';
import { loadEmojiData, pushRecent, QUICK_EMOJIS, randomEmoji, readRecent } from './emoji';
import { cn } from '@/lib/utils';

interface IconPickerProps {
  onSelect: (emoji: string) => void;
  onRemove?: () => void;
  className?: string;
}

/** Notion-style emoji picker: Emoji tab, Filter… search, Random and Remove. */
export function IconPicker({ onSelect, onRemove, className }: IconPickerProps) {
  const [data, setData] = useState<FrimousseEmojiData | null>(null);
  const [query, setQuery] = useState('');
  const [recent] = useState(readRecent);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    loadEmojiData().then(d => {
      if (!cancelled) setData(d);
    });
    inputRef.current?.focus();
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = (emoji: string) => {
    pushRecent(emoji);
    onSelect(emoji);
  };

  const sections = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (q) {
      const matches = data.emojis.filter(
        e => e.label.toLowerCase().includes(q) || e.tags.some(t => t.toLowerCase().includes(q))
      );
      return [{ label: 'Results', emojis: matches.map(e => e.emoji) }];
    }
    const byCategory = new Map<number, FrimousseEmoji[]>();
    for (const e of data.emojis) {
      if (!byCategory.has(e.category)) byCategory.set(e.category, []);
      byCategory.get(e.category)!.push(e);
    }
    const list = data.categories.map(c => ({ label: c.label, emojis: (byCategory.get(c.index) || []).map(e => e.emoji) }));
    return recent.length ? [{ label: 'Recent', emojis: recent }, ...list] : list;
  }, [data, query, recent]);

  return (
    <div className={cn('w-[408px] max-w-[calc(100vw-24px)] flex flex-col', className)}>
      <div className="flex items-center justify-between px-2 border-b border-[hsl(var(--notion-divider))]">
        <div className="flex">
          <span className="relative px-2 py-2 text-sm font-medium text-foreground">
            Emoji
            <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded bg-foreground" />
          </span>
        </div>
        {onRemove && (
          <button
            onClick={onRemove}
            className="px-2 h-7 rounded-md text-sm text-muted-foreground hover:bg-[hsl(var(--notion-hover))]"
          >
            Remove
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 p-2">
        <input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Filter…"
          className="flex-1 h-7 px-2 rounded-md bg-[hsl(var(--notion-hover))] border border-[hsl(var(--notion-divider))] text-sm outline-none focus:border-ring/50 placeholder:text-muted-foreground"
        />
        <button
          onClick={async () => choose(await randomEmoji())}
          title="Random"
          aria-label="Random"
          className="w-7 h-7 flex items-center justify-center rounded-md border border-[hsl(var(--notion-divider))] text-[hsl(var(--notion-icon))] hover:bg-[hsl(var(--notion-hover))]"
        >
          <Shuffle className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-[280px] overflow-y-auto custom-scrollbar px-2 pb-2">
        {!data && (
          <div className="grid grid-cols-12">
            {QUICK_EMOJIS.map(e => (
              <EmojiButton key={e} emoji={e} onClick={() => choose(e)} />
            ))}
          </div>
        )}
        {sections.map(section => (
          <div key={section.label}>
            <div className="px-1 pt-2 pb-1 text-xs font-medium text-muted-foreground">{section.label}</div>
            {section.emojis.length === 0 ? (
              <p className="px-1 py-6 text-center text-sm text-muted-foreground">No results</p>
            ) : (
              <div className="grid grid-cols-12">
                {section.emojis.map((e, i) => (
                  <EmojiButton key={`${e}-${i}`} emoji={e} onClick={() => choose(e)} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmojiButton({ emoji, onClick }: { emoji: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-8 h-8 flex items-center justify-center rounded text-[22px] leading-none hover:bg-[hsl(var(--notion-hover))]"
    >
      {emoji}
    </button>
  );
}
