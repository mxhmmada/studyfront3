import { ComponentType, ReactNode } from 'react';
import {
  ChevronsLeft,
  ChevronsRight,
  GraduationCap,
  ListChecks,
  MessagesSquare,
  NotebookPen,
  Plus,
  Search,
  Settings,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { Page } from '@/types/models';
import { DbWorkspace } from '@/hooks/useWorkspaces';
import { Profile } from '@/hooks/useAuth';
import { SidebarTab } from '@/types/tabs';
import { PageTree } from './PageTree';
import { AccountMenu, Avatar } from './AccountMenu';
import { workspaceEmoji } from '@/lib/workspace';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface SidebarProps {
  pages: Page[];
  trashedPages: Page[];
  selectedPageId: string | null;
  onSelectPage: (id: string) => void;
  onAddPage: (parentId?: string) => void;
  onDeletePage: (id: string) => void;
  onMovePage: (pageId: string, targetParentId: string | null) => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenTrash: () => void;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  onNewChat: () => void;
  workspaces: DbWorkspace[];
  currentWorkspace: DbWorkspace | null;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string, type: string, icon?: string, institutionIcon?: string) => void;
  profile: Profile | null;
  onSignOut: () => void;
}

const SIDEBAR_TABS: { id: SidebarTab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'practice', label: 'Practice', icon: ListChecks },
  { id: 'exams', label: 'Exams', icon: GraduationCap },
  { id: 'ai', label: 'AI', icon: MessagesSquare },
];

const iconButton =
  'w-7 h-7 flex items-center justify-center rounded-md text-[hsl(var(--notion-icon))] hover:bg-[hsl(var(--notion-hover))] hover:text-foreground transition-colors flex-shrink-0';

function IconButton({ label, onClick, children, className }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button onClick={onClick} className={cn(iconButton, className)} aria-label={label}>
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="group/label flex items-center justify-between h-7 px-2 mt-2 mb-0.5">
      <span className="text-xs font-medium text-muted-foreground truncate">{children}</span>
      {action && <div className="opacity-0 group-hover/label:opacity-100 focus-within:opacity-100 transition-opacity">{action}</div>}
    </div>
  );
}

function ComingSoonPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="px-2">
      <SectionLabel>{title}</SectionLabel>
      <div className="mx-2 mt-1 rounded-md border border-dashed border-[hsl(var(--notion-divider))] px-3 py-3">
        <p className="text-sm text-foreground">Coming soon</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export function Sidebar({
  pages,
  trashedPages,
  selectedPageId,
  onSelectPage,
  onAddPage,
  onDeletePage,
  onMovePage,
  isCollapsed,
  onToggleCollapsed,
  onOpenSearch,
  onOpenSettings,
  onOpenTrash,
  activeTab,
  onChangeTab,
  onNewChat,
  workspaces,
  currentWorkspace,
  onSelectWorkspace,
  onAddWorkspace,
  profile,
  onSignOut,
}: SidebarProps) {
  // Collapsed: a slim rail that keeps the tabs one click away.
  if (isCollapsed) {
    return (
      <nav className="w-12 h-full bg-sidebar border-r border-sidebar-border flex flex-col items-center py-2 gap-1 shrink-0">
        <IconButton label="Expand sidebar" onClick={onToggleCollapsed}>
          <ChevronsRight className="w-4 h-4" />
        </IconButton>
        <div className="my-1 w-6 border-t border-[hsl(var(--notion-divider))]" />
        {SIDEBAR_TABS.map(({ id, label, icon: Icon }) => (
          <IconButton
            key={id}
            label={label}
            onClick={() => onChangeTab(id)}
            className={cn(activeTab === id && 'bg-[hsl(var(--notion-selected))] text-foreground')}
          >
            <Icon className="w-4 h-4" />
          </IconButton>
        ))}
        <IconButton label="Search (Ctrl+K)" onClick={onOpenSearch}>
          <Search className="w-4 h-4" />
        </IconButton>
        <div className="flex-1" />
        <button onClick={onToggleCollapsed} aria-label="Expand sidebar" className="rounded-md p-1 hover:bg-[hsl(var(--notion-hover))]">
          <Avatar profile={profile} />
        </button>
      </nav>
    );
  }

  return (
    <nav className="w-64 h-full bg-sidebar border-r border-sidebar-border flex flex-col shrink-0">
      {/* Account */}
      <div className="group/header flex items-center gap-0.5 px-2 pt-2">
        <AccountMenu
          profile={profile}
          workspaces={workspaces}
          currentWorkspace={currentWorkspace}
          onSelectWorkspace={onSelectWorkspace}
          onAddWorkspace={onAddWorkspace}
          onOpenSettings={onOpenSettings}
          onSignOut={onSignOut}
        />
        <IconButton label="Collapse sidebar" onClick={onToggleCollapsed} className="opacity-0 group-hover/header:opacity-100 focus:opacity-100">
          <ChevronsLeft className="w-4 h-4" />
        </IconButton>
        <IconButton label="New page" onClick={() => onAddPage()}>
          <SquarePen className="w-4 h-4" />
        </IconButton>
      </div>

      {/* Tabs: the active one shows its name, the others just their icon */}
      <div className="flex items-center gap-0.5 px-2 pt-2 pb-1" role="tablist" aria-label="Sidebar sections">
        {SIDEBAR_TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <Tooltip key={id}>
              <TooltipTrigger asChild>
                <button
                  role="tab"
                  aria-selected={active}
                  aria-label={label}
                  onClick={() => onChangeTab(id)}
                  className={cn(
                    'h-8 flex items-center justify-center gap-1.5 rounded-lg text-sm transition-colors',
                    active
                      ? 'px-2.5 bg-[hsl(var(--notion-selected))] text-foreground font-medium'
                      : 'w-8 text-[hsl(var(--notion-icon))] hover:bg-[hsl(var(--notion-hover))] hover:text-foreground'
                  )}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  {active && <span>{label}</span>}
                </button>
              </TooltipTrigger>
              {!active && <TooltipContent side="bottom">{label}</TooltipContent>}
            </Tooltip>
          );
        })}
        <div className="flex-1" />
        <IconButton label="Search (Ctrl+K)" onClick={onOpenSearch} className="w-8 h-8">
          <Search className="w-4 h-4" />
        </IconButton>
      </div>

      {/* Panel for the selected tab */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pb-2">
        {activeTab === 'notes' && (
          <div className="px-2">
            <SectionLabel
              action={
                <button
                  onClick={() => onAddPage()}
                  className="w-5 h-5 flex items-center justify-center rounded text-[hsl(var(--notion-icon))] hover:bg-[hsl(var(--notion-hover))] hover:text-foreground"
                  aria-label="New page"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              }
            >
              {currentWorkspace ? (
                <span className="flex items-center gap-1.5">
                  <span className="text-sm leading-none">{workspaceEmoji(currentWorkspace)}</span>
                  {currentWorkspace.name}
                </span>
              ) : (
                'Pages'
              )}
            </SectionLabel>
            <PageTree
              pages={pages}
              selectedPageId={selectedPageId}
              onSelect={onSelectPage}
              onAddPage={onAddPage}
              onDelete={onDeletePage}
              onMovePage={onMovePage}
            />
            {pages.length > 0 && (
              <button onClick={() => onAddPage()} className="sidebar-item w-full text-muted-foreground">
                <Plus className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
                <span>New page</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'practice' && (
          <ComingSoonPanel
            title="Practice questions"
            description="Turn your notes into questions and test yourself as you revise."
          />
        )}

        {activeTab === 'exams' && (
          <ComingSoonPanel
            title="Exams"
            description="Keep track of upcoming exams and sit timed practice papers."
          />
        )}

        {activeTab === 'ai' && (
          <div className="px-2 pt-1">
            <button onClick={onNewChat} className="sidebar-item w-full">
              <SquarePen className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
              <span>New chat</span>
            </button>
            <SectionLabel>Chats</SectionLabel>
            <p className="px-2 text-xs text-muted-foreground">Your conversations will show up here.</p>
          </div>
        )}
      </div>

      {/* Always available */}
      <div className="px-2 py-2 border-t border-[hsl(var(--notion-divider))] space-y-px">
        <button onClick={onOpenSettings} className="sidebar-item w-full">
          <Settings className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
          <span>Settings</span>
        </button>
        <button onClick={onOpenTrash} className="sidebar-item w-full">
          <Trash2 className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
          <span className="flex-1 text-left">Trash</span>
          {trashedPages.length > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">{trashedPages.length}</span>
          )}
        </button>
      </div>
    </nav>
  );
}
