import { useState, useRef, useEffect } from 'react';
import { Image, Upload, Trash2, Crop, Move, Loader2 } from 'lucide-react';
import { Block } from '@/types/models';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { uploadPageImage, useImageSrc, validateImageFile } from '@/utils/imageStorage';

const MAX_IMAGE_DIMENSION = 4096;

function validateImageDimensions(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.width > MAX_IMAGE_DIMENSION || img.height > MAX_IMAGE_DIMENSION) {
        resolve(`Image dimensions (${img.width}x${img.height}) exceed maximum of ${MAX_IMAGE_DIMENSION}px.`);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve('Failed to load image for validation.');
    };
    img.src = objectUrl;
  });
}

interface ImageBlockEditorProps {
  block: Block;
  onUpdate: (block: Block) => void;
  onDelete: () => void;
}

export function ImageBlockEditor({ block, onUpdate, onDelete }: ImageBlockEditorProps) {
  const [isCropping, setIsCropping] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [imageWidth, setImageWidth] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const imageSrc = useImageSrc(block.content);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const fileInputId = `image-upload-${block.id}`;

  // Parse stored metadata
  useEffect(() => {
    if (block.metadata) {
      const meta = typeof block.metadata === 'string' ? JSON.parse(block.metadata) : block.metadata;
      if (meta.cropOffset) setCropOffset(meta.cropOffset);
      if (meta.width) setImageWidth(meta.width);
    }
  }, [block.metadata]);

  const saveMetadata = (updates: { cropOffset?: { x: number; y: number }; width?: number }) => {
    const currentMeta = block.metadata 
      ? (typeof block.metadata === 'string' ? JSON.parse(block.metadata) : block.metadata)
      : {};
    const newMeta = { ...currentMeta, ...updates };
    onUpdate({ ...block, metadata: JSON.stringify(newMeta) });
  };

  const processImageFile = async (file: File) => {
    const validationError = validateImageFile(file);
    if (validationError) {
      toast.error(validationError);
      return;
    }

    const dimensionError = await validateImageDimensions(file);
    if (dimensionError) {
      toast.error(dimensionError);
      return;
    }

    setIsUploading(true);
    try {
      const ref = await uploadPageImage(file);
      onUpdate({ ...block, content: ref });
      setCropOffset({ x: 0, y: 0 });
      setImageWidth(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload image. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      processImageFile(file);
    }
  };


  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  // Crop mode handlers
  const handleCropMouseDown = (e: React.MouseEvent) => {
    if (!isCropping) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startOffset = { ...cropOffset };
    // Track the latest position here: `cropOffset` in this closure is the
    // value from when the drag started, so saving it would undo the drag.
    let latestOffset = startOffset;

    const handleMouseMove = (moveE: MouseEvent) => {
      const deltaX = moveE.clientX - startX;
      const deltaY = moveE.clientY - startY;
      latestOffset = {
        x: Math.max(-50, Math.min(50, startOffset.x + deltaX * 0.2)),
        y: Math.max(-50, Math.min(50, startOffset.y + deltaY * 0.2)),
      };
      setCropOffset(latestOffset);
    };

    const handleMouseUp = () => {
      saveMetadata({ cropOffset: latestOffset });
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // Resize handlers
  const handleResizeMouseDown = (e: React.MouseEvent, direction: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = containerRef.current?.offsetWidth || 400;
    // Track the latest width here: `imageWidth` in this closure is the value
    // from when the drag started, so saving it would undo the resize.
    let latestWidth: number | null = null;

    const handleMouseMove = (moveE: MouseEvent) => {
      const deltaX = direction === 'right' 
        ? moveE.clientX - startX 
        : startX - moveE.clientX;
      latestWidth = Math.max(100, Math.min(800, startWidth + deltaX));
      setImageWidth(latestWidth);
    };

    const handleMouseUp = () => {
      if (latestWidth) saveMetadata({ width: latestWidth });
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    setIsResizing(true);
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const exitCropMode = () => {
    setIsCropping(false);
    saveMetadata({ cropOffset });
  };
  // Always the latest exitCropMode, so the listeners below save the current block.
  const exitCropModeRef = useRef(exitCropMode);
  exitCropModeRef.current = exitCropMode;

  useEffect(() => {
    if (!isCropping) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitCropModeRef.current();
    };
    
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        exitCropModeRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isCropping]);

  if (isUploading) {
    return (
      <div className="flex flex-col items-center justify-center h-32 bg-notion-hover rounded-lg border-2 border-dashed border-notion-divider">
        <Loader2 className="w-6 h-6 mb-2 text-notion-icon animate-spin" />
        <p className="text-sm text-muted-foreground">Uploading image...</p>
      </div>
    );
  }

  if (!block.content) {
    return (
      <div 
        className="flex flex-col items-center justify-center h-32 bg-notion-hover rounded-lg border-2 border-dashed border-notion-divider cursor-pointer hover:border-primary/50 transition-colors"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={() => document.getElementById(fileInputId)?.click()}
      >
        <Image className="w-8 h-8 mb-2 text-notion-icon" />
        <p className="text-sm text-muted-foreground">Click to upload or drag image here</p>
        <input
          id={fileInputId}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={handleImageUpload}
          className="hidden"
        />
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={cn(
        "relative group/image",
        isCropping && "cursor-move"
      )}
      style={{ width: imageWidth ? `${imageWidth}px` : 'auto', maxWidth: '100%' }}
    >
      <div className="overflow-hidden rounded-lg">
        <img 
          ref={imageRef}
          src={imageSrc ?? undefined} 
          alt="Block image" 
          className={cn(
            "w-full rounded-lg transition-transform",
            isCropping && "ring-2 ring-primary"
          )}
          style={{ 
            objectPosition: `${50 + cropOffset.x}% ${50 + cropOffset.y}%`,
            objectFit: 'cover'
          }}
          onMouseDown={handleCropMouseDown}
          draggable={false}
        />
      </div>

      {/* Resize handles */}
      <div
        className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover/image:opacity-100 hover:bg-primary/20 transition-opacity"
        onMouseDown={(e) => handleResizeMouseDown(e, 'left')}
      />
      <div
        className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover/image:opacity-100 hover:bg-primary/20 transition-opacity"
        onMouseDown={(e) => handleResizeMouseDown(e, 'right')}
      />

      {/* Image controls */}
      <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover/image:opacity-100 transition-opacity">
        <button
          onClick={() => setIsCropping(!isCropping)}
          className={cn(
            "w-8 h-8 flex items-center justify-center rounded-lg transition-colors",
            isCropping 
              ? "bg-primary text-primary-foreground" 
              : "bg-background/90 hover:bg-notion-hover"
          )}
          title="Crop/Reposition"
        >
          <Crop className="w-4 h-4" />
        </button>
        <label 
          htmlFor={fileInputId}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-background/90 hover:bg-notion-hover cursor-pointer transition-colors"
          title="Replace image"
        >
          <Upload className="w-4 h-4 text-foreground" />
        </label>
        <button
          onClick={onDelete}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-background/90 hover:bg-destructive/10 transition-colors"
          title="Delete image"
        >
          <Trash2 className="w-4 h-4 text-foreground hover:text-destructive" />
        </button>
      </div>

      {/* Crop mode indicator */}
      {isCropping && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 bg-background/90 rounded-full text-xs text-muted-foreground flex items-center gap-2">
          <Move className="w-3 h-3" />
          Drag to reposition • Esc to exit
        </div>
      )}

      <input
        id={fileInputId}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleImageUpload}
        className="hidden"
      />
    </div>
  );
}
