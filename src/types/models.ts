/**
 * A block of page content, stored in the format of the editor (BlockNote).
 * Kept loose on purpose: the editor owns the exact shape of props/content.
 */
export interface Block {
  id: string;
  type: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: Block[];
}

/** The block format used before the Notion-style editor. Only read when migrating. */
export interface LegacyBlock {
  id: string;
  type: 'text' | 'image' | 'heading1' | 'heading2' | 'heading3' | 'quote' | 'divider' | 'page';
  content: string;
  metadata?: string;
}

export interface Page {
  id: string;
  title: string;
  icon: string;
  banner?: string | null;
  bannerOffsetY?: number; // Cover vertical position, 0-100 (%)
  parentId?: string | null;
  workspaceId?: string; // Workspace this page belongs to
  blocks: Block[];
  createdAt: number;
  updatedAt: number;
}

export interface TrashedPage extends Page {
  deletedAt: number;
  originalParentId?: string | null;
}
