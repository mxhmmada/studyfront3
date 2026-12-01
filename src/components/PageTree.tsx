import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { ChevronRight, Plus, Trash2, FileText } from 'lucide-react';
import { Page } from '@/types/models';
import { getPageAncestors, getPageChildren } from '@/utils/pageHelpers';
import { cn } from '@/lib/utils';

interface PageTreeItemProps {
  page: Page;
  pages: Page[];
  level: number;
  selectedPageId: string | null;
  expandedIds: Set<string>;
  onToggleExpand: (id: string) => void;
  onSelect: (id: string) => void;
  onAddSubpage: (parentId: string) => void;
  onDelete: (id: string) => void;
  onDragStart: (pageId: string, e: React.DragEvent) => void;
  onDragOver: (pageId: string | null, e: React.DragEvent) => void;
  onDrop: (targetId: string | null, e: React.DragEvent) => void;
  dragOverId: string | null;
  draggingId: string | null;
}

function PageTreeItem({
  page,
  pages,
  level,
  selectedPageId,
  expandedIds,
  onToggleExpand,
  onSelect,
  onAddSubpage,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  dragOverId,
  draggingId,
}: PageTreeItemProps) {
  const [showActions, setShowActions] = useState(false);
  const children = getPageChildren(pages, page.id);
  const hasChildren = children.length > 0;
  const isExpanded = expandedIds.has(page.id);
  const isSelected = selectedPageId === page.id;
  const isDragging = draggingId === page.id;
  const isDragOver = dragOverId === page.id;

  return (
    <div className={cn("animate-fade-in relative", isDragging && "opacity-40")}>
      <div
        className={cn(
          "sidebar-item group relative cursor-pointer",
          isSelected && "sidebar-item-active",
          isDragOver && "ring-2 ring-primary/50 bg-primary/5 rounded-md"
        )}
        style={{ paddingLeft: `${8 + level * 16}px` }}
        onClick={() => onSelect(page.id)}
        onMouseEnter={() => setShowActions(true)}
        onMouseLeave={() => setShowActions(false)}
        draggable
        onDragStart={(e) => onDragStart(page.id, e)}
        onDragOver={(e) => { e.preventDefault(); onDragOver(page.id, e); }}
        onDrop={(e) => { e.preventDefault(); onDrop(page.id, e); }}
      >
        {/* Expand/Collapse button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(page.id);
          }}
          className={cn(
            "w-5 h-5 flex items-center justify-center rounded hover:bg-[hsl(var(--notion-hover))] transition-transform",
            !hasChildren && "invisible"
          )}
        >
          <ChevronRight 
            className={cn(
              "w-3.5 h-3.5 text-[hsl(var(--notion-icon))] transition-transform",
              isExpanded && "rotate-90"
            )} 
          />
        </button>

        {/* Icon */}
        {page.icon ? (
          <span className="w-5 text-center text-[15px] leading-none flex-shrink-0">{page.icon}</span>
        ) : (
          <span className="w-5 flex justify-center flex-shrink-0">
            <FileText className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
          </span>
        )}

        {/* Title */}
        <span className="flex-1 truncate">
          {page.title || 'Untitled'}
        </span>

        {/* Action buttons */}
        <div 
          className={cn(
            "flex items-center gap-0.5 transition-opacity",
            showActions ? "opacity-100" : "opacity-0"
          )}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddSubpage(page.id);
            }}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-[hsl(var(--notion-selected))]"
            title="Add subpage"
          >
            <Plus className="w-3.5 h-3.5 text-[hsl(var(--notion-icon))]" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(page.id);
            }}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-destructive/10"
            title="Delete page"
          >
            <Trash2 className="w-3.5 h-3.5 text-[hsl(var(--notion-icon))] hover:text-destructive" />
          </button>
        </div>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div>
          {children.map((child) => (
            <PageTreeItem
              key={child.id}
              page={child}
              pages={pages}
              level={level + 1}
              selectedPageId={selectedPageId}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
              onAddSubpage={onAddSubpage}
              onDelete={onDelete}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDrop={onDrop}
              dragOverId={dragOverId}
              draggingId={draggingId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface PageTreeProps {
  pages: Page[];
  selectedPageId: string | null;
  onSelect: (id: string) => void;
  onAddPage: (parentId?: string) => void;
  onDelete: (id: string) => void;
  onMovePage: (pageId: string, targetParentId: string | null) => void;
}

export function PageTree({ pages, selectedPageId, onSelect, onAddPage, onDelete, onMovePage }: PageTreeProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Like Notion, opening a page reveals it in the sidebar by expanding its parents.
  useEffect(() => {
    if (!selectedPageId) return;
    const parents = getPageAncestors(pages, selectedPageId).slice(0, -1);
    if (parents.length === 0) return;
    setExpandedIds(prev => {
      if (parents.every(p => prev.has(p.id))) return prev;
      const next = new Set(prev);
      parents.forEach(p => next.add(p.id));
      return next;
    });
  }, [selectedPageId, pages]);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Root level pages (no parent), sorted by sort_order
  const rootPages = useMemo(() => 
    pages.filter(p => !p.parentId)
  , [pages]);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Get all descendant IDs of a page
  const getDescendantIds = useCallback((pageId: string): Set<string> => {
    const descendants = new Set<string>();
    const collect = (id: string) => {
      pages.filter(p => p.parentId === id).forEach(child => {
        descendants.add(child.id);
        collect(child.id);
      });
    };
    collect(pageId);
    return descendants;
  }, [pages]);

  const handleDragStart = useCallback((pageId: string, e: React.DragEvent) => {
    setDraggingId(pageId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', pageId);
  }, []);

  const handleDragOver = useCallback((targetId: string | null, e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverId(targetId);
  }, []);

  const handleDrop = useCallback((targetId: string | null, e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingId || draggingId === targetId) {
      setDragOverId(null);
      setDraggingId(null);
      return;
    }

    // Prevent dropping into own descendants
    if (targetId) {
      const descendants = getDescendantIds(draggingId);
      if (descendants.has(targetId)) {
        setDragOverId(null);
        setDraggingId(null);
        return;
      }
    }

    const draggedPage = pages.find(p => p.id === draggingId);
    if (!draggedPage) {
      setDragOverId(null);
      setDraggingId(null);
      return;
    }

    const newParentId = targetId;
    if (draggedPage.parentId !== newParentId) {
      onMovePage(draggingId, newParentId);
      // Auto-expand the target so the moved page is visible
      if (newParentId) {
        setExpandedIds(prev => new Set([...prev, newParentId]));
      }
    }

    setDragOverId(null);
    setDraggingId(null);
  }, [draggingId, pages, getDescendantIds, onMovePage]);

  const handleRootDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    // Only set null if not over a specific page item
    if (e.currentTarget === e.target) {
      setDragOverId(null);
    }
  };

  const handleRootDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleDrop(null, e);
  };

  const handleDragEnd = () => {
    setDragOverId(null);
    setDraggingId(null);
  };

  if (rootPages.length === 0) {
    return (
      <div className="px-3 py-6 text-center">
        <FileText className="w-8 h-8 mx-auto mb-2 text-[hsl(var(--notion-icon))]" />
        <p className="text-sm text-muted-foreground mb-3">No pages yet</p>
        <button
          onClick={() => onAddPage()}
          className="text-sm text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
        >
          Create your first page
        </button>
      </div>
    );
  }

  return (
    <div 
      className={cn("py-1 min-h-[50px]")}
      onDragOver={handleRootDragOver}
      onDrop={handleRootDrop}
      onDragEnd={handleDragEnd}
    >
      {rootPages.map((page) => (
        <PageTreeItem
          key={page.id}
          page={page}
          pages={pages}
          level={0}
          selectedPageId={selectedPageId}
          expandedIds={expandedIds}
          onToggleExpand={toggleExpand}
          onSelect={onSelect}
          onAddSubpage={onAddPage}
          onDelete={onDelete}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          dragOverId={dragOverId}
          draggingId={draggingId}
        />
      ))}
    </div>
  );
}
