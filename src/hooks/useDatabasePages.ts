import { useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Page, Block } from '@/types/models';
import { v4 as uuidv4 } from 'uuid';
import { toast } from 'sonner';

// --- Input validation constants ---
const MAX_TITLE_LENGTH = 255;
const MAX_ICON_LENGTH = 50;
const MAX_BANNER_LENGTH = 2048;
const MAX_BLOCKS_COUNT = 500;
// Generous cap so long notes aren't cut off; images are stored separately
// (see utils/imageStorage), so block content is only ever text or a short link.
const MAX_BLOCK_CONTENT_LENGTH = 100000;

function sanitizeTitle(title: string): string {
  return title.slice(0, MAX_TITLE_LENGTH);
}

function sanitizeIcon(icon: string | null): string | null {
  if (!icon) return null;
  return icon.slice(0, MAX_ICON_LENGTH);
}

function sanitizeBanner(banner: string | null): string | null {
  if (!banner) return null;
  return banner.slice(0, MAX_BANNER_LENGTH);
}

function validateBlocks(blocks: Block[]): Block[] {
  if (!Array.isArray(blocks)) return [];
  return blocks.slice(0, MAX_BLOCKS_COUNT).map(block => ({
    ...block,
    id: block.id || uuidv4(),
    type: block.type || 'text',
    content: typeof block.content === 'string' ? block.content.slice(0, MAX_BLOCK_CONTENT_LENGTH) : (block.content ?? ''),
  }));
}

interface DbPage {
  id: string;
  user_id: string;
  workspace_id: string;
  title: string;
  icon: string | null;
  banner: string | null;
  banner_offset_y: number | null;
  parent_id: string | null;
  original_parent_id: string | null;
  blocks: any;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

// Convert DB row to app Page model
function dbToPage(row: DbPage): Page {
  return {
    id: row.id,
    title: row.title,
    icon: row.icon || '',
    banner: row.banner,
    bannerOffsetY: row.banner_offset_y ?? 0,
    parentId: row.parent_id,
    workspaceId: row.workspace_id,
    blocks: (row.blocks as Block[]) || [],
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

export function useDatabasePages(userId: string | undefined, workspaceId: string | null) {
  const [pages, setPages] = useState<Page[]>([]);
  const [trashedPages, setTrashedPages] = useState<Page[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const debounceTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const selectedPage = pages.find(p => p.id === selectedPageId) || null;

  // Fetch pages from database
  const fetchPages = useCallback(async () => {
    if (!userId || !workspaceId) {
      setPages([]);
      setTrashedPages([]);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    
    const { data, error } = await supabase
      .from('pages')
      .select('*')
      .eq('user_id', userId)
      .eq('workspace_id', workspaceId);

    if (error) {
      toast.error('Unable to load pages. Please try again.');
      setLoading(false);
      return;
    }

    const allRows = (data || []) as DbPage[];
    const activePages = allRows.filter(r => !r.is_deleted).map(dbToPage);
    const deleted = allRows.filter(r => r.is_deleted).map(r => ({
      ...dbToPage(r),
      deletedAt: r.deleted_at ? new Date(r.deleted_at).getTime() : Date.now(),
      originalParentId: r.original_parent_id,
    }));

    setPages(activePages);
    setTrashedPages(deleted);

    // Restore selected page
    const savedSelectedId = localStorage.getItem(`sf-page-${workspaceId}`);
    if (savedSelectedId && activePages.some(p => p.id === savedSelectedId)) {
      setSelectedPageId(savedSelectedId);
    } else {
      setSelectedPageId(activePages[0]?.id || null);
    }

    setLoading(false);
  }, [userId, workspaceId]);

  useEffect(() => {
    fetchPages();
  }, [fetchPages]);

  // Save selected page to localStorage
  useEffect(() => {
    if (workspaceId && selectedPageId) {
      localStorage.setItem(`sf-page-${workspaceId}`, selectedPageId);
    }
  }, [workspaceId, selectedPageId]);

  // Debounced save to database. Edits wait 500ms so typing doesn't send a
  // request per keystroke; anything still waiting is flushed straight away when
  // the tab is hidden or closed, or the workspace changes, so it isn't lost.
  const pendingSaves = useRef<Map<string, Page>>(new Map());

  const writePageToDb = useCallback(async (page: Page) => {
    const { error } = await supabase
      .from('pages')
      .update({
        title: sanitizeTitle(page.title),
        icon: sanitizeIcon(page.icon),
        banner: sanitizeBanner(page.banner || null),
        banner_offset_y: page.bannerOffsetY ?? 0,
        parent_id: page.parentId || null,
        blocks: validateBlocks(page.blocks) as any,
        updated_at: new Date().toISOString(),
      })
      .eq('id', page.id);

    if (error) {
      toast.error('Unable to save changes. Please try again.');
    }
  }, []);

  const flushPendingSaves = useCallback(() => {
    debounceTimers.current.forEach(timer => clearTimeout(timer));
    debounceTimers.current.clear();
    const toSave = Array.from(pendingSaves.current.values());
    pendingSaves.current.clear();
    toSave.forEach(page => { void writePageToDb(page); });
  }, [writePageToDb]);

  const savePageToDb = useCallback((page: Page) => {
    if (!userId || !workspaceId) return;

    const existing = debounceTimers.current.get(page.id);
    if (existing) clearTimeout(existing);
    pendingSaves.current.set(page.id, page);

    const timer = setTimeout(() => {
      debounceTimers.current.delete(page.id);
      const latest = pendingSaves.current.get(page.id);
      pendingSaves.current.delete(page.id);
      if (latest) void writePageToDb(latest);
    }, 500);

    debounceTimers.current.set(page.id, timer);
  }, [userId, workspaceId, writePageToDb]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPendingSaves();
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingSaves.current.size === 0) return;
      flushPendingSaves();
      // Ask the browser to confirm leaving, giving the save time to finish.
      e.preventDefault();
      e.returnValue = '';
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', flushPendingSaves);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', flushPendingSaves);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      // Workspace/user changed or the editor unmounted: save what's waiting.
      flushPendingSaves();
    };
  }, [flushPendingSaves, userId, workspaceId]);

  const addPage = useCallback((parentId?: string, preGeneratedId?: string): Page => {
    const id = preGeneratedId || uuidv4();
    // No icon by default — user adds one explicitly
    const icon = '';
    
    const newPage: Page = {
      id,
      title: '',
      icon,
      banner: null,
      bannerOffsetY: 0,
      parentId: parentId || null,
      workspaceId: workspaceId!,
      blocks: [{ id: uuidv4(), type: 'text', content: '' }],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Optimistic update — just add the page
    setPages(prev => [...prev, newPage]);
    setSelectedPageId(id);

    // Async DB insert (fire and forget)
    supabase.from('pages').insert({
      id,
      user_id: userId!,
      workspace_id: workspaceId!,
      title: '',
      icon: null,
      parent_id: parentId || null,
      blocks: newPage.blocks as any,
    }).then(({ error }) => {
      if (error) {
        toast.error('Unable to create page. Please try again.');
      }
    });

    return newPage;
  }, [userId, workspaceId]);

  const updatePage = useCallback((updatedPage: Page) => {
    const sanitized = {
      ...updatedPage,
      title: sanitizeTitle(updatedPage.title),
      icon: sanitizeIcon(updatedPage.icon) || '',
      banner: sanitizeBanner(updatedPage.banner),
      blocks: validateBlocks(updatedPage.blocks),
      updatedAt: Date.now(),
    };
    setPages(prev => prev.map(p => p.id === updatedPage.id ? sanitized : p));
    savePageToDb(sanitized);
  }, [savePageToDb]);

  const deletePage = useCallback((pageId: string) => {
    const getAllDescendantIds = (id: string): string[] => {
      const children = pages.filter(p => p.parentId === id);
      return [id, ...children.flatMap(c => getAllDescendantIds(c.id))];
    };

    const idsToDelete = getAllDescendantIds(pageId);
    const pagesToTrash = pages.filter(p => idsToDelete.includes(p.id));
    
    // Optimistic: move to trash
    const now = Date.now();
    const trashed = pagesToTrash.map(p => ({
      ...p,
      deletedAt: now,
      originalParentId: p.parentId,
    }));
    setTrashedPages(prev => [...prev, ...trashed]);
    setPages(prev => {
      const remaining = prev.filter(p => !idsToDelete.includes(p.id));
      const cleaned = remaining.map(p => ({
        ...p,
        blocks: p.blocks.filter(b => b.type !== 'page' || !idsToDelete.includes(b.content)),
      }));
      if (idsToDelete.includes(selectedPageId || '')) {
        setSelectedPageId(cleaned[0]?.id || null);
      }
      return cleaned;
    });

    // Async DB updates
    for (const id of idsToDelete) {
      const page = pagesToTrash.find(p => p.id === id);
      supabase.from('pages').update({
        is_deleted: true,
        deleted_at: new Date().toISOString(),
        original_parent_id: page?.parentId || null,
      }).eq('id', id).then(({ error }) => {
        if (error) {
          toast.error('Unable to delete page. Please try again.');
        }
      });
    }

    // Clean parent page blocks
    const parentPage = pages.find(p => p.blocks.some(b => b.type === 'page' && idsToDelete.includes(b.content)));
    if (parentPage) {
      savePageToDb({
        ...parentPage,
        blocks: parentPage.blocks.filter(b => b.type !== 'page' || !idsToDelete.includes(b.content)),
      });
    }
  }, [pages, selectedPageId, savePageToDb]);

  const restorePage = useCallback((pageId: string) => {
    const page = trashedPages.find(p => p.id === pageId);
    if (!page) return;

    const parentExists = pages.some(p => p.id === (page as any).originalParentId);
    const restoredPage: Page = {
      ...page,
      parentId: parentExists ? (page as any).originalParentId : null,
      updatedAt: Date.now(),
    };

    setTrashedPages(prev => prev.filter(p => p.id !== pageId));
    setPages(prev => [...prev, restoredPage]);
    setSelectedPageId(pageId);

    supabase.from('pages').update({
      is_deleted: false,
      deleted_at: null,
      parent_id: restoredPage.parentId || null,
      original_parent_id: null,
    }).eq('id', pageId).then(({ error }) => {
      if (error) {
        toast.error('Unable to restore page. Please try again.');
      }
    });
  }, [trashedPages, pages]);

  const permanentlyDeletePage = useCallback((pageId: string) => {
    setTrashedPages(prev => prev.filter(p => p.id !== pageId));
    supabase.from('pages').delete().eq('id', pageId).then(({ error }) => {
      if (error) {
        toast.error('Unable to permanently delete page. Please try again.');
      }
    });
  }, []);

  const movePage = useCallback((pageId: string, newParentId: string | null) => {
    const getAllDescendantIds = (id: string): string[] => {
      const children = pages.filter(p => p.parentId === id);
      return [id, ...children.flatMap(c => getAllDescendantIds(c.id))];
    };

    if (newParentId && getAllDescendantIds(pageId).includes(newParentId)) return;

    setPages(prev => prev.map(p =>
      p.id === pageId ? { ...p, parentId: newParentId, updatedAt: Date.now() } : p
    ));

    supabase.from('pages').update({
      parent_id: newParentId,
      updated_at: new Date().toISOString(),
    }).eq('id', pageId).then(({ error }) => {
      if (error) {
        toast.error('Unable to move page. Please try again.');
      }
    });
  }, [pages]);

  const selectPage = useCallback((pageId: string | null) => {
    setSelectedPageId(pageId);
  }, []);

  return {
    pages,
    trashedPages,
    selectedPage,
    selectedPageId,
    isLoaded: !loading,
    addPage,
    updatePage,
    deletePage,
    restorePage,
    permanentlyDeletePage,
    movePage,
    selectPage,
  };
}
