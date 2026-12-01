import { useState, useRef } from 'react';
import { Plus, X, FileText, GraduationCap, House, ListChecks, MessagesSquare } from 'lucide-react';
import { Tab } from '@/types/tabs';
import { cn } from '@/lib/utils';

interface TabBarProps {
  tabs: Tab[];
  activeTabId: string;
  onSwitchTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onAddTab: () => void;
  onReorderTabs: (fromIndex: number, toIndex: number) => void;
}

export function TabBar({ tabs, activeTabId, onSwitchTab, onCloseTab, onAddTab, onReorderTabs }: TabBarProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const dragStartX = useRef(0);
  const isDragging = useRef(false);

  const getTabIcon = (tab: Tab) => {
    const iconClass = 'w-4 h-4 text-[hsl(var(--notion-icon))] flex-shrink-0';
    if (tab.type === 'ai') return <MessagesSquare className={iconClass} />;
    if (tab.type === 'page') {
      return tab.icon ? <span className="text-base leading-none flex-shrink-0">{tab.icon}</span> : <FileText className={iconClass} />;
    }
    if (tab.subSection === 'practice') return <ListChecks className={iconClass} />;
    if (tab.subSection === 'exams') return <GraduationCap className={iconClass} />;
    return <House className={iconClass} />;
  };

  const getTabLabel = (tab: Tab) => {
    if (tab.type === 'ai') return 'StudyFront AI';
    if (tab.type === 'page') return tab.label || 'Untitled';
    if (tab.subSection === 'practice') return 'Practice questions';
    if (tab.subSection === 'exams') return 'Exams';
    return 'Home';
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    isDragging.current = true;
    setDragIndex(index);
    dragStartX.current = e.clientX;
    e.dataTransfer.effectAllowed = 'move';
    // Set a transparent drag image
    const ghost = document.createElement('div');
    ghost.style.opacity = '0';
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    setTimeout(() => document.body.removeChild(ghost), 0);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragIndex !== null && index !== dragIndex) {
      setDragOverIndex(index);
    }
  };

  const handleDragEnd = () => {
    if (dragIndex !== null && dragOverIndex !== null && dragIndex !== dragOverIndex) {
      onReorderTabs(dragIndex, dragOverIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
    isDragging.current = false;
  };

  return (
    <div className="flex items-center h-11 bg-sidebar border-b border-sidebar-border px-1.5 gap-1 overflow-x-auto shrink-0" role="tablist" aria-label="Open tabs">
      {tabs.map((tab, index) => (
        <div
          key={tab.id}
          draggable
          onDragStart={(e) => handleDragStart(e, index)}
          onDragOver={(e) => handleDragOver(e, index)}
          onDragEnd={handleDragEnd}
          className={cn(
            // Every tab is the same width; when there are many, they all shrink equally.
            "relative flex-[0_1_200px] min-w-[96px]",
            dragIndex === index && "opacity-40",
            dragOverIndex === index && dragIndex !== null && "before:absolute before:left-0 before:top-1 before:bottom-1 before:w-0.5 before:bg-primary before:rounded-full"
          )}
        >
          <div
            role="tab"
            tabIndex={0}
            aria-selected={tab.id === activeTabId}
            onClick={() => onSwitchTab(tab.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSwitchTab(tab.id);
              }
            }}
            className={cn(
              "flex items-center gap-2 pl-3 pr-1.5 h-8 w-full rounded-md text-sm transition-colors group relative cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab.id === activeTabId
                ? "bg-background text-foreground shadow-[0_0_0_1px_hsl(var(--border))]"
                : "text-muted-foreground hover:text-foreground hover:bg-[hsl(var(--notion-hover))]"
            )}
          >
            {getTabIcon(tab)}
            <span className="flex-1 truncate">{getTabLabel(tab)}</span>
            {tabs.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                aria-label={`Close ${getTabLabel(tab)}`}
                className={cn(
                  "p-0.5 rounded hover:bg-[hsl(var(--notion-hover))] transition-opacity shrink-0",
                  tab.id === activeTabId ? "opacity-60 hover:opacity-100" : "opacity-0 group-hover:opacity-60 hover:!opacity-100"
                )}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ))}
      <button
        onClick={onAddTab}
        className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-[hsl(var(--notion-hover))] text-[hsl(var(--notion-icon))] hover:text-foreground transition-colors shrink-0"
        title="New tab (Alt+T)"
        aria-label="New tab"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}
