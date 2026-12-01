import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Page, Block } from '@/types/models';
import { blocksToPlainText, countWords } from '@/lib/blocks';
import { cn } from '@/lib/utils';
import { NotionEditor, type NotionEditorHandle } from './editor/NotionEditor';
import { PageHeader } from './editor/PageHeader';
import { PageTopBar, type PageAppearance } from './editor/PageTopBar';

interface PageEditorProps {
  page: Page;
  pages: Page[];
  isDarkMode: boolean;
  editorName: string | null;
  onUpdatePage: (page: Page) => void;
  /** Creates a sub-page under `parentId` and returns it (without opening it). */
  onAddPage: (parentId?: string) => Page;
  onNavigateToPage: (pageId: string) => void;
  onDuplicatePage: (pageId: string) => void;
  onMovePage: (pageId: string, parentId: string | null) => void;
  onDeletePage: (pageId: string) => void;
}

const DEFAULT_APPEARANCE: PageAppearance = { font: 'default', smallText: false, fullWidth: false };
const appearanceKey = (pageId: string) => `sf-page-style-${pageId}`;

// Font, text size and width are display preferences, remembered per page in
// this browser. Older saved styles used typography/width names; map them over.
function loadAppearance(pageId: string): PageAppearance {
  try {
    const raw = localStorage.getItem(appearanceKey(pageId));
    if (!raw) return DEFAULT_APPEARANCE;
    const saved = JSON.parse(raw);
    return {
      font: saved.font ?? (saved.typography === 'serif' || saved.typography === 'mono' ? saved.typography : 'default'),
      smallText: !!saved.smallText,
      fullWidth: saved.fullWidth ?? saved.width === 'full',
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

function saveAppearance(pageId: string, appearance: PageAppearance) {
  try {
    localStorage.setItem(appearanceKey(pageId), JSON.stringify(appearance));
  } catch {
    // storage unavailable
  }
}

function pageLink(pageId: string) {
  return `${window.location.origin}${window.location.pathname}?page=${pageId}`;
}

export function PageEditor({
  page,
  pages,
  isDarkMode,
  editorName,
  onUpdatePage,
  onAddPage,
  onNavigateToPage,
  onDuplicatePage,
  onMovePage,
  onDeletePage,
}: PageEditorProps) {
  const [appearance, setAppearance] = useState(() => loadAppearance(page.id));
  const editorRef = useRef<NotionEditorHandle>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAppearance(loadAppearance(page.id));
  }, [page.id]);

  // Always the latest page, for callbacks the editor holds on to.
  const pageRef = useRef(page);
  pageRef.current = page;
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  const changeAppearance = (next: Partial<PageAppearance>) => {
    const merged = { ...appearance, ...next };
    setAppearance(merged);
    saveAppearance(page.id, merged);
  };

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(pageLink(pageRef.current.id));
      toast.success('Copied link to clipboard');
    } catch {
      toast.error('Unable to copy the link.');
    }
  }, []);

  // cmd/ctrl + L copies the page link, as in Notion.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        copyLink();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copyLink]);

  const wordCount = useMemo(() => countWords(blocksToPlainText(page.blocks)), [page.blocks]);

  const column = appearance.fullWidth
    ? 'w-full px-6 md:px-24'
    : 'w-full max-w-[900px] mx-auto px-6 md:px-24';

  return (
    <div
      className="notion-page flex flex-col h-full bg-background"
      data-font={appearance.font}
      data-small-text={appearance.smallText}
    >
      <PageTopBar
        page={page}
        pages={pages}
        appearance={appearance}
        wordCount={wordCount}
        editorName={editorName}
        onChangeAppearance={changeAppearance}
        onNavigate={onNavigateToPage}
        onCopyLink={copyLink}
        onDuplicate={() => onDuplicatePage(page.id)}
        onMove={parentId => onMovePage(page.id, parentId)}
        onDelete={() => onDeletePage(page.id)}
      />

      <div ref={scrollAreaRef} className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        <PageHeader
          page={page}
          onUpdatePage={onUpdatePage}
          onLeaveTitle={() => editorRef.current?.focusStart()}
          columnClassName={column}
        />
        <div className={cn(column)}>
          <NotionEditor
            key={page.id}
            ref={editorRef}
            page={page}
            pages={pages}
            dark={isDarkMode}
            onChange={(pageId: string, blocks: Block[]) => {
              const target = pagesRef.current.find(p => p.id === pageId);
              if (target) onUpdatePage({ ...target, blocks });
            }}
            onOpenPage={onNavigateToPage}
            selectionArea={scrollAreaRef}
            onCreateSubpage={title => {
              const child = onAddPage(pageRef.current.id);
              if (title) onUpdatePage({ ...child, title });
              return child;
            }}
            onMoveBlockToPage={(targetId, block) => {
              const target = pagesRef.current.find(p => p.id === targetId);
              if (!target) return;
              onUpdatePage({ ...target, blocks: [...target.blocks, block] });
              toast.success(`Moved to ${target.title || 'Untitled'}`);
            }}
          />
        </div>
      </div>
    </div>
  );
}
