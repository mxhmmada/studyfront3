import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { Image, MoreHorizontal, Smile } from 'lucide-react';
import { Page } from '@/types/models';
import { FullEmojiPicker } from './FullEmojiPicker';
import { BlockEditor, BlockEditorRef } from './BlockEditor';
import { PageStylePanel, PageStyle } from './PageStylePanel';
import { CoverControls } from './CoverControls';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { uploadPageImage, useImageSrc } from '@/utils/imageStorage';

interface PageEditorProps {
  page: Page;
  pages: Page[];
  onUpdatePage: (page: Page) => void;
  onAddPage: (parentId?: string) => Page;
  onNavigateToPage: (pageId: string) => void;
}

const DEFAULT_PAGE_ICON = '';
const DEFAULT_PAGE_STYLE: PageStyle = { typography: 'default', width: 'medium' };
const pageStyleKey = (pageId: string) => `sf-page-style-${pageId}`;

// Page style (font and width) is a per-page display preference, remembered in
// this browser. Storage can be unavailable (private mode), so never let it break the page.
function loadPageStyle(pageId: string): PageStyle {
  try {
    const raw = localStorage.getItem(pageStyleKey(pageId));
    if (raw) return { ...DEFAULT_PAGE_STYLE, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_PAGE_STYLE;
}

function savePageStyle(pageId: string, style: PageStyle) {
  try {
    localStorage.setItem(pageStyleKey(pageId), JSON.stringify(style));
  } catch {
    // ignore
  }
}

export function PageEditor({ page, pages, onUpdatePage, onAddPage, onNavigateToPage }: PageEditorProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [pageStyle, setPageStyle] = useState<PageStyle>(() => loadPageStyle(page.id));
  const [coverOffsetY, setCoverOffsetY] = useState(page.bannerOffsetY || 0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const blockEditorRef = useRef<BlockEditorRef>(null);

  useEffect(() => {
    setCoverOffsetY(page.bannerOffsetY || 0);
  }, [page.id, page.bannerOffsetY]);

  // Switching to another page: show that page's own style.
  useEffect(() => {
    setPageStyle(loadPageStyle(page.id));
  }, [page.id]);

  const hasIcon = page.icon && page.icon !== DEFAULT_PAGE_ICON;
  const hasCover = !!page.banner;
  const bannerSrc = useImageSrc(page.banner);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdatePage({ ...page, title: e.target.value });
  };

  const handleTitleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      blockEditorRef.current?.focusFirstBlock();
    }
  };

  const handleEmojiSelect = (emoji: string) => {
    onUpdatePage({ ...page, icon: emoji });
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Allow picking the same file again later.
    e.target.value = '';
    if (!file) return;

    const pageAtUpload = page;
    const toastId = toast.loading('Uploading cover...');
    try {
      const ref = await uploadPageImage(file);
      onUpdatePage({ ...pageAtUpload, banner: ref, bannerOffsetY: 0 });
      setCoverOffsetY(0);
      toast.success('Cover updated', { id: toastId });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload cover. Please try again.', { id: toastId });
    }
  };

  const removeBanner = () => {
    onUpdatePage({ ...page, banner: null, bannerOffsetY: 0 });
    setCoverOffsetY(0);
  };

  const handleCoverReposition = (offsetY: number) => {
    setCoverOffsetY(offsetY);
    onUpdatePage({ ...page, bannerOffsetY: offsetY });
  };

  const handleStyleUpdate = (style: Partial<PageStyle>) => {
    const next = { ...pageStyle, ...style };
    setPageStyle(next);
    savePageStyle(page.id, next);
  };

  const handleMovePage = (targetPageId: string | null) => {
    onUpdatePage({ ...page, parentId: targetPageId });
  };

  const handleAddIcon = () => {
    setShowEmojiPicker(true);
  };

  const handleRemoveIcon = () => {
    onUpdatePage({ ...page, icon: DEFAULT_PAGE_ICON });
  };

  const getTypographyClass = () => {
    switch (pageStyle.typography) {
      case 'serif': return 'font-serif';
      case 'mono': return 'font-mono';
      default: return '';
    }
  };

  const getWidthClass = () => {
    switch (pageStyle.width) {
      case 'small': return 'max-w-xl';
      case 'full': return 'max-w-5xl';
      default: return 'max-w-3xl';
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto custom-scrollbar bg-background">
      {/* Cover Image */}
      {hasCover && (
        <div className="relative group">
          <img
            src={bannerSrc ?? undefined}
            alt="Page cover"
            className="w-full h-48 object-cover"
            style={{ objectPosition: `center ${50 + coverOffsetY}%` }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background/20 to-transparent pointer-events-none" />

          <CoverControls
            hasCover={true}
            onReplace={() => fileInputRef.current?.click()}
            onDelete={removeBanner}
            onReposition={handleCoverReposition}
            currentOffsetY={coverOffsetY}
          />
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleBannerUpload}
        className="hidden"
      />

      {/* Content column */}
      <div className={cn("page-content-container mx-auto px-12", getWidthClass(), getTypographyClass())}>
        {/* Page style button - top right */}
        <div className="flex justify-end pt-4 mb-2">
          <button
            onClick={() => setShowStylePanel(true)}
            className="flex items-center gap-1.5 px-2 py-1 text-sm text-muted-foreground hover:bg-[hsl(var(--notion-hover))] rounded-md transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Add icon / Add cover — ALWAYS visible when missing */}
        <div className="flex items-center gap-2 mb-3">
          {!hasIcon && (
            <div className="relative">
              <button
                onClick={handleAddIcon}
                className="flex items-center gap-1.5 px-2 py-1 text-sm text-muted-foreground hover:bg-[hsl(var(--notion-hover))] rounded-md transition-colors"
              >
                <Smile className="w-4 h-4" />
                <span>Add icon</span>
              </button>

              {showEmojiPicker && !hasIcon && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowEmojiPicker(false)}
                  />
                  <div className="absolute left-0 top-full z-50">
                    <FullEmojiPicker
                      currentEmoji={page.icon}
                      onSelect={handleEmojiSelect}
                      onClose={() => setShowEmojiPicker(false)}
                    />
                  </div>
                </>
              )}
            </div>
          )}
          {!hasCover && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-2 py-1 text-sm text-muted-foreground hover:bg-[hsl(var(--notion-hover))] rounded-md transition-colors"
            >
              <Image className="w-4 h-4" />
              <span>Add cover</span>
            </button>
          )}
        </div>

        {/* Icon — overlaps cover when cover exists */}
        {hasIcon && (
          <div className={cn("relative mb-2", hasCover && "-mt-10")}>
            <button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="emoji-button relative"
            >
              {page.icon}
            </button>

            {showEmojiPicker && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowEmojiPicker(false)}
                />
                <div className="absolute left-0 top-full z-50">
                  <FullEmojiPicker
                    currentEmoji={page.icon}
                    onSelect={handleEmojiSelect}
                    onClose={() => setShowEmojiPicker(false)}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Title */}
        <input
          ref={titleInputRef}
          type="text"
          value={page.title}
          onChange={handleTitleChange}
          onKeyDown={handleTitleKeyDown}
          placeholder="Untitled"
          className="page-title mb-4 overflow-hidden text-ellipsis whitespace-nowrap"
        />

        {/* Block Editor */}
        <BlockEditor
          ref={blockEditorRef}
          page={page}
          pages={pages}
          onUpdatePage={onUpdatePage}
          onAddPage={onAddPage}
          onNavigateToPage={onNavigateToPage}
        />
      </div>

      {/* Page Style Panel */}
      <PageStylePanel
        isOpen={showStylePanel}
        onClose={() => setShowStylePanel(false)}
        page={page}
        pageStyle={pageStyle}
        onUpdateStyle={handleStyleUpdate}
        pages={pages}
        onMovePage={handleMovePage}
      />
    </div>
  );
}
