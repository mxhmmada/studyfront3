import { useState, useCallback, useEffect, useRef, createRef, forwardRef, useImperativeHandle } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Plus } from 'lucide-react';
import { Page, Block } from '@/types/models';
import { createNewBlock, createNewPage } from '@/utils/pageHelpers';
import { BlockEditorItem, BlockEditorItemRef, BlockTypeMenu } from './BlockEditorItem';
import { useBlockSelection } from '@/hooks/useBlockSelection';
import { toast } from 'sonner';
import { uploadPageImage } from '@/utils/imageStorage';

interface BlockEditorProps {
  page: Page;
  pages: Page[];
  onUpdatePage: (page: Page) => void;
  onAddPage: (parentId?: string) => Page;
  onNavigateToPage: (pageId: string) => void;
}

export interface BlockEditorRef {
  focusFirstBlock: () => void;
}

export const BlockEditor = forwardRef<BlockEditorRef, BlockEditorProps>(({ page, pages, onUpdatePage, onAddPage, onNavigateToPage }, ref) => {
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [focusAtEnd, setFocusAtEnd] = useState(false);
  const [lastCreatedBlockId, setLastCreatedBlockId] = useState<string | null>(null);
  const blockRefs = useRef<Map<string, React.RefObject<BlockEditorItemRef>>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Block selection
  const { selectedBlockIds, selectBlock, clearSelection, isBlockSelected, isSelecting, selectionRectStyle } = useBlockSelection(containerRef);

  // Handle delete selected blocks event
  useEffect(() => {
    const handleDeleteSelected = (e: CustomEvent<{ blockIds: string[] }>) => {
      const blockIds = e.detail.blockIds;
      if (blockIds.length === 0) return;
      
      const newBlocks = page.blocks.filter(b => !blockIds.includes(b.id));
      if (newBlocks.length === 0) {
        // Keep at least one empty block
        const newBlock = createNewBlock('text');
        setLastCreatedBlockId(newBlock.id);
        onUpdatePage({ ...page, blocks: [newBlock] });
      } else {
        onUpdatePage({ ...page, blocks: newBlocks });
      }
      clearSelection();
    };

    document.addEventListener('deleteSelectedBlocks', handleDeleteSelected as EventListener);
    return () => document.removeEventListener('deleteSelectedBlocks', handleDeleteSelected as EventListener);
  }, [page, onUpdatePage, clearSelection]);
  useImperativeHandle(ref, () => ({
    focusFirstBlock: () => {
      if (page.blocks.length > 0) {
        const firstBlock = page.blocks[0];
        const blockRef = blockRefs.current.get(firstBlock.id);
        if (blockRef?.current) {
          blockRef.current.focus(false);
        }
      }
    }
  }));

  // Create or get ref for a block
  const getBlockRef = (blockId: string) => {
    if (!blockRefs.current.has(blockId)) {
      blockRefs.current.set(blockId, createRef<BlockEditorItemRef>());
    }
    return blockRefs.current.get(blockId)!;
  };

  // Focus on newly created block
  useEffect(() => {
    if (focusIndex !== null && page.blocks[focusIndex]) {
      const block = page.blocks[focusIndex];
      const ref = blockRefs.current.get(block.id);
      if (ref?.current) {
        ref.current.focus(focusAtEnd);
      }
      setFocusIndex(null);
      setFocusAtEnd(false);
    }
  }, [focusIndex, page.blocks, focusAtEnd]);

  // Always points at the latest addBlock, so an image that finishes uploading
  // is added to the page as it is now, not as it was when the paste happened.
  const addBlockRef = useRef<(type?: Block['type'], content?: string) => void>(() => {});

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      // Only handle pastes aimed at this page, not at search boxes, dialogs, etc.
      const target = e.target as Node | null;
      const inEditor = !!target && !!containerRef.current?.contains(target);
      if (!inEditor && target !== document.body) return;

      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            const toastId = toast.loading('Uploading image...');
            uploadPageImage(file)
              .then(ref => {
                addBlockRef.current('image', ref);
                toast.dismiss(toastId);
              })
              .catch(err => {
                toast.error(err instanceof Error ? err.message : 'Unable to upload image. Please try again.', { id: toastId });
              });
          }
          break;
        }
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, []);

  const updateBlock = useCallback((updatedBlock: Block) => {
    const newBlocks = page.blocks.map(b => 
      b.id === updatedBlock.id ? updatedBlock : b
    );
    onUpdatePage({ ...page, blocks: newBlocks });
  }, [page, onUpdatePage]);

  const changeBlockType = useCallback((blockId: string, newType: Block['type']) => {
    const newBlocks = page.blocks.map(b => 
      b.id === blockId ? { ...b, type: newType } : b
    );
    onUpdatePage({ ...page, blocks: newBlocks });
  }, [page, onUpdatePage]);

  const deleteBlock = useCallback((blockId: string) => {
    if (page.blocks.length <= 1) {
      // Don't delete the last block, just clear it
      const newBlock = createNewBlock('text');
      setLastCreatedBlockId(newBlock.id);
      onUpdatePage({ ...page, blocks: [newBlock] });
      return;
    }
    const newBlocks = page.blocks.filter(b => b.id !== blockId);
    onUpdatePage({ ...page, blocks: newBlocks });
  }, [page, onUpdatePage]);

  const addBlock = useCallback((type: Block['type'] = 'text', content = '') => {
    // If adding a page block, create a new child page first
    if (type === 'page') {
      const newPage = onAddPage(page.id);
      const newBlock = createNewBlock('page', newPage.id);
      setLastCreatedBlockId(newBlock.id);
      onUpdatePage({ ...page, blocks: [...page.blocks, newBlock] });
      return;
    }
    
    const newBlock = createNewBlock(type, content);
    setLastCreatedBlockId(newBlock.id);
    onUpdatePage({ ...page, blocks: [...page.blocks, newBlock] });
    setFocusIndex(page.blocks.length);
  }, [page, onUpdatePage, onAddPage]);
  addBlockRef.current = addBlock;

  const addBlockAfter = useCallback((index: number, type: Block['type'] = 'text') => {
    // If adding a page block, create a new child page first
    if (type === 'page') {
      const newPage = onAddPage(page.id);
      const newBlock = createNewBlock('page', newPage.id);
      const newBlocks = [...page.blocks];
      newBlocks.splice(index + 1, 0, newBlock);
      setLastCreatedBlockId(newBlock.id);
      onUpdatePage({ ...page, blocks: newBlocks });
      return;
    }
    
    const newBlock = createNewBlock(type);
    const newBlocks = [...page.blocks];
    newBlocks.splice(index + 1, 0, newBlock);
    setLastCreatedBlockId(newBlock.id);
    onUpdatePage({ ...page, blocks: newBlocks });
    // Focus the new block
    setFocusIndex(index + 1);
  }, [page, onUpdatePage, onAddPage]);

  const mergeWithPrevious = useCallback((index: number) => {
    if (index === 0) return;
    
    const currentBlock = page.blocks[index];
    const prevBlock = page.blocks[index - 1];
    
    if (prevBlock.type === 'text' && currentBlock.type === 'text') {
      const mergedContent = prevBlock.content + currentBlock.content;
      const newBlocks = page.blocks
        .map((b, i) => i === index - 1 ? { ...b, content: mergedContent } : b)
        .filter((_, i) => i !== index);
      onUpdatePage({ ...page, blocks: newBlocks });
      // Focus the previous block at the end
      setFocusIndex(index - 1);
      setFocusAtEnd(true);
    } else {
      deleteBlock(currentBlock.id);
      // Focus the previous block
      setFocusIndex(index - 1);
      setFocusAtEnd(true);
    }
  }, [page, onUpdatePage, deleteBlock]);

  const onDragEnd = useCallback((result: DropResult) => {
    if (!result.destination) return;
    
    const items = Array.from(page.blocks);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    onUpdatePage({ ...page, blocks: items });
  }, [page, onUpdatePage]);

  // Determine if a block should show placeholder
  const shouldShowPlaceholder = (block: Block, index: number): boolean => {
    // Only show placeholder on empty blocks
    if (block.content !== '') return false;
    
    // Show placeholder on the last empty block OR the most recently created empty block
    if (block.id === lastCreatedBlockId) return true;
    
    // Also show on last block if it's empty and there's no recently created block
    const isLastBlock = index === page.blocks.length - 1;
    if (isLastBlock && !lastCreatedBlockId) return true;
    
    // Check if last created block still exists, if not, show placeholder on last empty block
    const lastCreatedStillExists = page.blocks.some(b => b.id === lastCreatedBlockId);
    if (!lastCreatedStillExists && isLastBlock) return true;
    
    return false;
  };

  return (
    <div ref={containerRef} className="mt-4 relative">
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="blocks">
          {(provided) => (
            <div 
              {...provided.droppableProps} 
              ref={provided.innerRef}
              className="space-y-1"
            >
              {page.blocks.map((block, index) => (
                <Draggable key={block.id} draggableId={block.id} index={index}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                    >
                      <BlockEditorItem
                        ref={getBlockRef(block.id)}
                        block={block}
                        index={index}
                        onUpdate={updateBlock}
                        onDelete={() => deleteBlock(block.id)}
                        onAddAfter={(type) => addBlockAfter(index, type)}
                        onMergeWithPrevious={index > 0 ? () => mergeWithPrevious(index) : undefined}
                        onChangeType={(type) => changeBlockType(block.id, type)}
                        onNavigateToPage={onNavigateToPage}
                        onSelect={selectBlock}
                        isSelected={isBlockSelected(block.id)}
                        pages={pages}
                        dragHandleProps={provided.dragHandleProps}
                        isDragging={snapshot.isDragging}
                        showPlaceholder={shouldShowPlaceholder(block, index)}
                      />
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {/* Selection rectangle */}
      {isSelecting && selectionRectStyle && (
        <div className="selection-rect" style={selectionRectStyle} />
      )}

      {/* Add block button */}
      <div className="relative mt-2">
        <button
          onClick={() => setShowAddMenu(!showAddMenu)}
          className="flex items-center gap-2 px-2 py-1.5 text-sm text-muted-foreground hover:bg-notion-hover rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add a block</span>
        </button>
        
        {showAddMenu && (
          <BlockTypeMenu
            onSelect={(type) => addBlock(type)}
            onClose={() => setShowAddMenu(false)}
          />
        )}
      </div>
    </div>
  );
});

BlockEditor.displayName = 'BlockEditor';
