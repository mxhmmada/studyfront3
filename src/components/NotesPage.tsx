import { FileText, Plus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Page } from '@/types/models';

interface NotesPageProps {
  pages: Page[];
  firstName: string | null;
  workspaceName: string | null;
  onSelectPage: (id: string) => void;
  onNewPage: () => void;
}

function editedAgo(timestamp: number) {
  if (Date.now() - timestamp < 60_000) return 'Just now';
  return formatDistanceToNow(timestamp, { addSuffix: true }).replace('about ', '');
}

function greeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** The home screen for notes: a greeting and the pages edited most recently. */
export function NotesPage({ pages, firstName, workspaceName, onSelectPage, onNewPage }: NotesPageProps) {
  const recent = [...pages].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 8);

  return (
    <div className="h-full overflow-y-auto custom-scrollbar bg-background">
      <div className="max-w-3xl mx-auto px-6 md:px-12 pt-20 pb-16">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          {greeting(new Date())}{firstName ? `, ${firstName}` : ''}
        </h1>
        {workspaceName && <p className="mt-1.5 text-sm text-muted-foreground">{workspaceName}</p>}

        <div className="mt-10 flex items-center justify-between">
          <h2 className="text-xs font-medium text-muted-foreground">Recently edited</h2>
          <button
            onClick={onNewPage}
            className="flex items-center gap-1.5 h-7 px-2 rounded-md text-sm text-muted-foreground hover:bg-[hsl(var(--notion-hover))] hover:text-foreground transition-colors"
          >
            <Plus className="w-4 h-4" />
            New page
          </button>
        </div>

        {recent.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <p className="text-sm text-foreground">No notes yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Create a page for each subject, topic or class.</p>
            <button
              onClick={onNewPage}
              className="mt-4 inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New page
            </button>
          </div>
        ) : (
          <ul className="mt-2 border-t border-[hsl(var(--notion-divider))]">
            {recent.map(page => (
              <li key={page.id}>
                <button
                  onClick={() => onSelectPage(page.id)}
                  className="w-full flex items-center gap-3 h-10 px-2 -mx-2 rounded-md text-left hover:bg-[hsl(var(--notion-hover))] transition-colors"
                >
                  <span className="w-5 flex justify-center text-base leading-none flex-shrink-0">
                    {page.icon || <FileText className="w-4 h-4 text-[hsl(var(--notion-icon))]" />}
                  </span>
                  <span className="flex-1 truncate text-sm text-foreground">{page.title || 'Untitled'}</span>
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {editedAgo(page.updatedAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
