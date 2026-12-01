import type { DraggableProvidedDragHandleProps } from '@hello-pangea/dnd';
import { useRef, useEffect, KeyboardEvent, forwardRef, useImperativeHandle, useState } from 'react';
import { GripVertical, Trash2, Plus, Type, Heading1, Heading2, Heading3, Quote, Minus, Pencil, FileText, Image as ImageIcon, List, ListOrdered, Code } from 'lucide-react';
import { Block, Page } from '@/types/models';
import { cn } from '@/lib/utils';
import { BlockOptionsMenu } from './BlockOptionsMenu';
import { ImageBlockEditor } from './ImageBlockEditor';

interface BlockEditorItemProps {
  block: Block;
  index: number;
  onUpdate: (block: Block) => void;
  onDelete: () => void;
  onAddAfter: (type?: Block['type']) => void;
  onMergeWithPrevious?: () => void;
  onChangeType: (type: Block['type']) => void;
  onNavigateToPage?: (pageId: string) => void;
  onSelect?: (blockId: string, addToSelection?: boolean) => void;
  isSelected?: boolean;
  pages?: Page[];
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  isDragging?: boolean;
  showPlaceholder?: boolean;
}

export interface BlockEditorItemRef {
  focus: (atEnd?: boolean) => void;
}

// Markdown shortcut map: typed prefix → block type
const MARKDOWN_SHORTCUTS: Record<string, Block['type']> = {
  '# ': 'heading1',
  '## ': 'heading2',
  '### ': 'heading3',
  '> ': 'quote',
  '---': 'divider',
};

export const BlockEditorItem = forwardRef<BlockEditorItemRef, BlockEditorItemProps>(({
  block,
  index,
  onUpdate,
  onDelete,
  onAddAfter,
  onMergeWithPrevious,
  onChangeType,
  onNavigateToPage,
  onSelect,
  isSelected = false,
  pages,
  dragHandleProps,
  isDragging,
  showPlaceholder = false,
}, ref) => {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);

  const handleHandleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect?.(block.id, e.shiftKey || e.metaKey || e.ctrlKey);
  };

  useImperativeHandle(ref, () => ({
    focus: (atEnd = false) => {
      if (inputRef.current) {
        inputRef.current.focus();
        if (atEnd && inputRef.current instanceof HTMLTextAreaElement) {
          const len = inputRef.current.value.length;
          inputRef.current.setSelectionRange(len, len);
        }
      }
    }
  }));

  // Auto-resize textarea
  useEffect(() => {
    if (inputRef.current && block.type !== 'image' && block.type !== 'divider') {
      const el = inputRef.current as HTMLTextAreaElement;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [block.content, block.type]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onAddAfter('text');
    }
    
    if (e.key === 'Backspace' && block.content === '' && onMergeWithPrevious) {
      e.preventDefault();
      onMergeWithPrevious();
    }
  };

  // Handle input changes with markdown shortcut detection
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newContent = e.target.value;

    // Only check markdown shortcuts on text blocks at the start
    if (block.type === 'text') {
      for (const [prefix, targetType] of Object.entries(MARKDOWN_SHORTCUTS)) {
        if (newContent === prefix || (prefix === '---' && newContent === '---')) {
          // Transform the block type, clear the prefix
          onChangeType(targetType);
          if (targetType === 'divider') {
            onUpdate({ ...block, content: '' });
          } else {
            onUpdate({ ...block, content: '' });
          }
          return;
        }
      }

      // Check for list shortcuts: "- " or "* " → bulleted list, "1. " → numbered list
      // (these aren't block types yet but we handle the markdown clearing)
    }

    onUpdate({ ...block, content: newContent });
  };

  const getPlaceholder = () => {
    if (!showPlaceholder) return '';
    
    switch (block.type) {
      case 'heading1': return 'Heading 1';
      case 'heading2': return 'Heading 2';
      case 'heading3': return 'Heading 3';
      case 'quote': return 'Quote';
      default: return "Type '/' for commands, or start writing...";
    }
  };

  const getTextStyles = () => {
    switch (block.type) {
      case 'heading1': return 'text-3xl font-bold';
      case 'heading2': return 'text-2xl font-semibold';
      case 'heading3': return 'text-xl font-medium';
      case 'quote': return 'text-base italic border-l-4 border-primary pl-4';
      default: return 'text-base';
    }
  };

  if (block.type === 'divider') {
    return (
      <div 
        data-block-id={block.id}
        className={cn(
          "block-wrapper group",
          isDragging && "opacity-50",
          isSelected && "block-selected"
        )}
      >
        <div className="block-handle">
          <button
            onClick={() => setShowOptionsMenu(!showOptionsMenu)}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-[hsl(var(--notion-hover))] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          {showOptionsMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowOptionsMenu(false)} />
              <BlockOptionsMenu
                block={block}
                onChangeType={onChangeType}
                onDelete={onDelete}
                onClose={() => setShowOptionsMenu(false)}
              />
            </>
          )}
          <div {...dragHandleProps} className="cursor-grab" onClick={handleHandleClick}>
            <GripVertical className="w-4 h-4" />
          </div>
        </div>
        <div className="border-t border-[hsl(var(--notion-divider))]" />
      </div>
    );
  }

  if (block.type === 'image') {
    return (
      <div 
        data-block-id={block.id}
        className={cn(
          "block-wrapper group",
          isDragging && "opacity-50",
          isSelected && "block-selected"
        )}
      >
        <div className="block-handle">
          <div className="relative">
            <button
              onClick={() => setShowOptionsMenu(!showOptionsMenu)}
              className="w-5 h-5 flex items-center justify-center rounded hover:bg-[hsl(var(--notion-hover))] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            
            {showOptionsMenu && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setShowOptionsMenu(false)} 
                />
                <BlockOptionsMenu
                  block={block}
                  onChangeType={onChangeType}
                  onDelete={onDelete}
                  onClose={() => setShowOptionsMenu(false)}
                />
              </>
            )}
          </div>
          
          <div {...dragHandleProps} className="cursor-grab" onClick={handleHandleClick}>
            <GripVertical className="w-4 h-4" />
          </div>
        </div>

        <ImageBlockEditor
          block={block}
          onUpdate={onUpdate}
          onDelete={onDelete}
        />
      </div>
    );
  }

  // Page block type
  if (block.type === 'page') {
    const linkedPage = pages?.find(p => p.id === block.content);
    
    return (
      <div 
        data-block-id={block.id}
        className={cn(
          "block-wrapper group",
          isDragging && "opacity-50",
          isSelected && "block-selected"
        )}
      >
        <div className="block-handle">
          <div className="relative">
            <button
              onClick={() => setShowOptionsMenu(!showOptionsMenu)}
              className="w-5 h-5 flex items-center justify-center rounded hover:bg-[hsl(var(--notion-hover))] transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            
            {showOptionsMenu && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setShowOptionsMenu(false)} 
                />
                <BlockOptionsMenu
                  block={block}
                  onChangeType={onChangeType}
                  onDelete={onDelete}
                  onClose={() => setShowOptionsMenu(false)}
                />
              </>
            )}
          </div>
          
          <div {...dragHandleProps} className="cursor-grab" onClick={handleHandleClick}>
            <GripVertical className="w-4 h-4" />
          </div>
        </div>
        
        <button
          onClick={() => linkedPage && onNavigateToPage?.(linkedPage.id)}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-md bg-muted/50 hover:bg-[hsl(var(--notion-hover))] border border-border transition-colors text-left group/page"
        >
          <span className="text-xl flex-shrink-0">{linkedPage?.icon || '📄'}</span>
          <span className="flex-1 text-sm font-medium truncate">
            {linkedPage?.title || 'Untitled'}
          </span>
          <FileText className="w-4 h-4 text-muted-foreground opacity-0 group-hover/page:opacity-100 transition-opacity" />
        </button>
      </div>
    );
  }

  return (
    <div 
      data-block-id={block.id}
      className={cn(
        "block-wrapper group",
        isDragging && "opacity-50",
        isSelected && "block-selected"
      )}
    >
      {/* Drag handle and options button */}
      <div className="block-handle">
        <div className="relative">
          <button
            onClick={() => setShowOptionsMenu(!showOptionsMenu)}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-[hsl(var(--notion-hover))] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          
          {showOptionsMenu && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowOptionsMenu(false)} 
              />
              <BlockOptionsMenu
                block={block}
                onChangeType={onChangeType}
                onDelete={onDelete}
                onClose={() => setShowOptionsMenu(false)}
              />
            </>
          )}
        </div>
        
        <div {...dragHandleProps} className="cursor-grab" onClick={handleHandleClick}>
          <GripVertical className="w-4 h-4" />
        </div>
      </div>
      
      <textarea
        ref={inputRef}
        value={block.content}
        onChange={handleContentChange}
        onKeyDown={handleKeyDown}
        placeholder={getPlaceholder()}
        className={cn(
          "block-content resize-none bg-transparent",
          getTextStyles()
        )}
        rows={1}
      />
    </div>
  );
});

BlockEditorItem.displayName = 'BlockEditorItem';

interface BlockTypeMenuProps {
  onSelect: (type: Block['type']) => void;
  onClose: () => void;
}

export function BlockTypeMenu({ onSelect, onClose }: BlockTypeMenuProps) {
  const blockTypes = [
    { type: 'text' as const, icon: Type, label: 'Text' },
    { type: 'heading1' as const, icon: Heading1, label: 'Heading 1' },
    { type: 'heading2' as const, icon: Heading2, label: 'Heading 2' },
    { type: 'heading3' as const, icon: Heading3, label: 'Heading 3' },
    { type: 'quote' as const, icon: Quote, label: 'Quote' },
    { type: 'divider' as const, icon: Minus, label: 'Divider' },
    { type: 'image' as const, icon: ImageIcon, label: 'Image' },
    { type: 'page' as const, icon: FileText, label: 'Page' },
  ];

  return (
    <div className="absolute left-0 top-full mt-1 bg-popover border border-border rounded-lg shadow-lg py-1 z-50 min-w-[160px] animate-fade-in">
      {blockTypes.map(({ type, icon: Icon, label }) => (
        <button
          key={type}
          onClick={() => {
            onSelect(type);
            onClose();
          }}
          className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-[hsl(var(--notion-hover))] transition-colors"
        >
          <Icon className="w-4 h-4 text-[hsl(var(--notion-icon))]" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
