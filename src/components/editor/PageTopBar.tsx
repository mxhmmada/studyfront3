import { Fragment, useMemo } from 'react';
import { format, formatDistanceToNow, isToday, isYesterday } from 'date-fns';
import { ArrowRightLeft, Copy, FileText, Link2, MoreHorizontal, Trash2 } from 'lucide-react';
import { Page } from '@/types/models';
import { getPageAncestors } from '@/utils/pageHelpers';
import { Switch } from '@/components/ui/switch';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export type PageFont = 'default' | 'serif' | 'mono';

export interface PageAppearance {
  font: PageFont;
  smallText: boolean;
  fullWidth: boolean;
}

interface PageTopBarProps {
  page: Page;
  pages: Page[];
  appearance: PageAppearance;
  wordCount: number;
  editorName: string | null;
  onChangeAppearance: (next: Partial<PageAppearance>) => void;
  onNavigate: (pageId: string) => void;
  onCopyLink: () => void;
  onDuplicate: () => void;
  onMove: (parentId: string | null) => void;
  onDelete: () => void;
}

const FONTS: { id: PageFont; label: string; family: string }[] = [
  { id: 'default', label: 'Default', family: 'ui-sans-serif, -apple-system, "Segoe UI", Helvetica, sans-serif' },
  { id: 'serif', label: 'Serif', family: 'Lyon-Text, Georgia, ui-serif, serif' },
  { id: 'mono', label: 'Mono', family: 'iawriter-mono, Nitti, Menlo, Courier, monospace' },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? '⌘' : 'Ctrl+';

function editedLabel(ts: number) {
  if (Date.now() - ts < 60_000) return 'Edited just now';
  return `Edited ${formatDistanceToNow(ts, { addSuffix: true }).replace('about ', '')}`;
}

function lastEditedAt(ts: number) {
  const d = new Date(ts);
  if (isToday(d)) return `Today at ${format(d, 'h:mm a')}`;
  if (isYesterday(d)) return `Yesterday at ${format(d, 'h:mm a')}`;
  return format(d, "MMM d, yyyy 'at' h:mm a");
}

/** Notion's page bar: breadcrumbs on the left, "Edited …" and ••• on the right. */
export function PageTopBar({
  page,
  pages,
  appearance,
  wordCount,
  editorName,
  onChangeAppearance,
  onNavigate,
  onCopyLink,
  onDuplicate,
  onMove,
  onDelete,
}: PageTopBarProps) {
  const crumbs = useMemo(() => getPageAncestors(pages, page.id), [pages, page.id]);

  // Pages this one can move under: anything that isn't itself or inside it.
  const moveTargets = useMemo(() => {
    const blocked = new Set<string>([page.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const p of pages) {
        if (p.parentId && blocked.has(p.parentId) && !blocked.has(p.id)) {
          blocked.add(p.id);
          changed = true;
        }
      }
    }
    return pages.filter(p => !blocked.has(p.id));
  }, [pages, page.id]);

  return (
    <div className="flex items-center justify-between gap-3 h-[45px] px-3 shrink-0">
      <nav aria-label="Breadcrumb" className="flex items-center min-w-0 text-sm">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1;
          // Notion shortens long trails to: first / … / parent / current
          if (crumbs.length > 4 && i > 0 && i < crumbs.length - 2) {
            return i === 1 ? (
              <Fragment key="ellipsis">
                <span className="px-0.5 text-muted-foreground/60">/</span>
                <span className="px-1.5 text-muted-foreground">…</span>
              </Fragment>
            ) : null;
          }
          return (
            <Fragment key={crumb.id}>
              {i > 0 && <span className="px-0.5 text-muted-foreground/60">/</span>}
              <button
                onClick={() => !last && onNavigate(crumb.id)}
                className={cn(
                  'flex items-center gap-1.5 h-6 px-1.5 rounded-md max-w-[180px] min-w-0 hover:bg-[hsl(var(--notion-hover))] transition-colors',
                  last ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                <span className="flex-shrink-0 leading-none">
                  {crumb.icon || <FileText className="w-4 h-4 text-[hsl(var(--notion-icon))]" />}
                </span>
                <span className="truncate">{crumb.title || 'Untitled'}</span>
              </button>
            </Fragment>
          );
        })}
      </nav>

      <div className="flex items-center gap-1 flex-shrink-0">
        <span className="hidden sm:inline text-sm text-muted-foreground px-1.5">{editedLabel(page.updatedAt)}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="Page options"
              className="w-7 h-7 flex items-center justify-center rounded-md text-foreground/80 hover:bg-[hsl(var(--notion-hover))] transition-colors"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[260px] p-1">
            {/* Style */}
            <DropdownMenuLabel className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">Style</DropdownMenuLabel>
            <div className="grid grid-cols-3 gap-1 px-1 pb-1">
              {FONTS.map(f => {
                const active = appearance.font === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => onChangeAppearance({ font: f.id })}
                    className="flex flex-col items-center gap-0.5 py-1.5 rounded-md hover:bg-[hsl(var(--notion-hover))]"
                  >
                    <span className={cn('text-2xl leading-8', active ? 'text-[#2383e2]' : 'text-foreground')} style={{ fontFamily: f.family }}>
                      Ag
                    </span>
                    <span className={cn('text-xs', active ? 'text-[#2383e2]' : 'text-muted-foreground')}>{f.label}</span>
                  </button>
                );
              })}
            </div>
            <DropdownMenuSeparator />
            <label className="flex items-center justify-between px-2 h-8 rounded-sm text-sm cursor-pointer hover:bg-[hsl(var(--notion-hover))]">
              Small text
              <Switch checked={appearance.smallText} onCheckedChange={v => onChangeAppearance({ smallText: v })} className="scale-75 origin-right" />
            </label>
            <label className="flex items-center justify-between px-2 h-8 rounded-sm text-sm cursor-pointer hover:bg-[hsl(var(--notion-hover))]">
              Full width
              <Switch checked={appearance.fullWidth} onCheckedChange={v => onChangeAppearance({ fullWidth: v })} className="scale-75 origin-right" />
            </label>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onCopyLink} className="gap-2">
              <Link2 className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
              Copy link
              <DropdownMenuShortcut>{mod}L</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate} className="gap-2">
              <Copy className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="gap-2">
                <ArrowRightLeft className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
                Move to
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-64 max-h-80 overflow-y-auto">
                <DropdownMenuItem disabled={!page.parentId} onSelect={() => onMove(null)}>
                  Top level (no parent page)
                </DropdownMenuItem>
                {moveTargets.length > 0 && <DropdownMenuSeparator />}
                {moveTargets.map(p => (
                  <DropdownMenuItem key={p.id} disabled={p.id === page.parentId} onSelect={() => onMove(p.id)} className="gap-2">
                    <span className="w-5 text-center">{p.icon || '📄'}</span>
                    <span className="truncate">{p.title || 'Untitled'}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem onSelect={onDelete} className="gap-2 focus:text-destructive">
              <Trash2 className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
              Move to Trash
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5 text-xs leading-5 text-muted-foreground">
              <div>Word count: {wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}</div>
              <div>Last edited{editorName ? ` by ${editorName}` : ''}</div>
              <div>{lastEditedAt(page.updatedAt)}</div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
