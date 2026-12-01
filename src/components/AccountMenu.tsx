import { useState } from 'react';
import { Check, ChevronsUpDown, LogOut, Plus, Settings } from 'lucide-react';
import { Profile } from '@/hooks/useAuth';
import { DbWorkspace } from '@/hooks/useWorkspaces';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { workspaceEmoji } from '@/lib/workspace';

type WorkspaceType = 'personal' | 'school' | 'office';

const WORKSPACE_TYPE_LABELS: Record<WorkspaceType, string> = {
  personal: 'Personal',
  school: 'School',
  office: 'Work',
};

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';
}

export function Avatar({ profile, size = 'sm' }: { profile: Profile | null; size?: 'sm' | 'lg' }) {
  const name = profile?.name || 'User';
  const box = size === 'sm' ? 'w-[22px] h-[22px] text-[10px]' : 'w-9 h-9 text-sm';
  if (profile?.avatar_url) {
    return <img src={profile.avatar_url} alt="" className={cn(box, 'rounded-md object-cover flex-shrink-0')} />;
  }
  return (
    <div className={cn(box, 'rounded-md bg-primary/15 text-primary font-semibold flex items-center justify-center flex-shrink-0')}>
      {initials(name)}
    </div>
  );
}

interface AccountMenuProps {
  profile: Profile | null;
  workspaces: DbWorkspace[];
  currentWorkspace: DbWorkspace | null;
  onSelectWorkspace: (workspaceId: string) => void;
  onAddWorkspace: (name: string, type: string, icon?: string, institutionIcon?: string) => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

/**
 * The account switcher at the top of the sidebar: shows who is signed in and
 * holds the workspace list, settings and sign-out.
 */
export function AccountMenu({
  profile,
  workspaces,
  currentWorkspace,
  onSelectWorkspace,
  onAddWorkspace,
  onOpenSettings,
  onSignOut,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<WorkspaceType>('school');

  const displayName = profile?.name || 'Your account';

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    const icon = newType === 'personal' ? '🏠' : undefined;
    const institutionIcon = newType === 'school' ? '🎓' : newType === 'office' ? '🏢' : undefined;
    onAddWorkspace(name, newType, icon, institutionIcon);
    setNewName('');
    setNewType('school');
    setShowAddDialog(false);
  };

  const menuItem = 'w-full flex items-center gap-2.5 px-2 h-8 rounded-md text-sm text-foreground hover:bg-[hsl(var(--notion-hover))] transition-colors';

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            className="flex-1 min-w-0 flex items-center gap-2 h-8 px-1.5 rounded-md hover:bg-[hsl(var(--notion-hover))] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            aria-label="Account and workspaces"
          >
            <Avatar profile={profile} />
            <span className="text-sm font-semibold text-foreground truncate">{displayName}</span>
            <ChevronsUpDown className="w-3.5 h-3.5 text-[hsl(var(--notion-icon))] flex-shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-1.5" align="start" sideOffset={6}>
          {/* Who is signed in */}
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Avatar profile={profile} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
              {profile?.email && <p className="text-xs text-muted-foreground truncate">{profile.email}</p>}
            </div>
          </div>

          <div className="my-1 border-t border-[hsl(var(--notion-divider))]" />

          {/* Workspaces */}
          <p className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">Workspaces</p>
          <div className="max-h-56 overflow-y-auto custom-scrollbar">
            {workspaces.map(ws => (
              <button
                key={ws.id}
                className={menuItem}
                onClick={() => {
                  onSelectWorkspace(ws.id);
                  setOpen(false);
                }}
              >
                <span className="w-5 text-center text-base leading-none">{workspaceEmoji(ws)}</span>
                <span className="flex-1 text-left truncate">{ws.name}</span>
                {currentWorkspace?.id === ws.id && <Check className="w-4 h-4 text-foreground" />}
              </button>
            ))}
          </div>
          <button
            className={cn(menuItem, 'text-muted-foreground')}
            onClick={() => {
              setOpen(false);
              setShowAddDialog(true);
            }}
          >
            <Plus className="w-4 h-4 mx-0.5" />
            <span>New workspace</span>
          </button>

          <div className="my-1 border-t border-[hsl(var(--notion-divider))]" />

          <button
            className={menuItem}
            onClick={() => {
              setOpen(false);
              onOpenSettings();
            }}
          >
            <Settings className="w-4 h-4 mx-0.5 text-[hsl(var(--notion-icon))]" />
            <span>Settings</span>
          </button>
          <button
            className={menuItem}
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            <LogOut className="w-4 h-4 mx-0.5 text-[hsl(var(--notion-icon))]" />
            <span>Sign out</span>
          </button>
        </PopoverContent>
      </Popover>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New workspace</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4 py-2"
            onSubmit={e => {
              e.preventDefault();
              handleCreate();
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="workspace-name" className="text-sm font-medium">Name</label>
              <Input
                id="workspace-name"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="e.g. Year 12, University, Work"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Type</span>
              <div className="flex gap-2">
                {(Object.keys(WORKSPACE_TYPE_LABELS) as WorkspaceType[]).map(type => (
                  <button
                    type="button"
                    key={type}
                    onClick={() => setNewType(type)}
                    className={cn(
                      'flex-1 h-9 rounded-md border text-sm transition-colors',
                      newType === type
                        ? 'border-foreground/30 bg-[hsl(var(--notion-selected))] text-foreground font-medium'
                        : 'border-border text-muted-foreground hover:bg-[hsl(var(--notion-hover))]'
                    )}
                  >
                    {WORKSPACE_TYPE_LABELS[type]}
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={!newName.trim()}>Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
