import type { DbWorkspace } from '@/hooks/useWorkspaces';

/** The emoji shown next to a workspace's name. */
export function workspaceEmoji(workspace: DbWorkspace): string {
  if (workspace.institution_icon) return workspace.institution_icon;
  if (workspace.icon) return workspace.icon;
  if (workspace.type === 'school') return '🎓';
  if (workspace.type === 'office') return '🏢';
  return '🏠';
}
