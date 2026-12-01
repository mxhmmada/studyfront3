import { forwardRef, useContext, useEffect, useImperativeHandle, useMemo, useRef, type RefObject } from 'react';
import '@blocknote/mantine/style.css';
import './notion.css';
import { createExtension } from '@blocknote/core';
import { Extension as TiptapExtension, markInputRule } from '@tiptap/core';
import { SideMenuExtension } from '@blocknote/core/extensions';
import {
  BasicTextStyleButton,
  BlockColorsItem,
  BlockTypeSelect,
  blockTypeSelectItems,
  ColorStyleButton,
  CreateLinkButton,
  DragHandleMenu,
  FileCaptionButton,
  FileDeleteButton,
  FileDownloadButton,
  FilePreviewButton,
  FileRenameButton,
  FileReplaceButton,
  FormattingToolbar,
  FormattingToolbarController,
  SideMenu,
  SideMenuController,
  SuggestionMenuController,
  TableCellMergeButton,
  useBlockNoteEditor,
  useComponentsContext,
  useCreateBlockNote,
  useExtensionState,
  usePortalElement,
} from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import { ArrowRightLeft, Copy, Palette, Repeat2, Trash2 } from 'lucide-react';
import { Page, Block } from '@/types/models';
import { uploadPageImage, isStorageRef, resolveImageUrl } from '@/utils/imageStorage';
import { inlineText } from '@/lib/blocks';
import { notionSchema, type NotionEditor as NotionEditorType } from './schema';
import { EditorActionsContext, EditorPagesContext } from './context';
import { blockSelectionExtension, getSelectedBlockIds, selectBlocks } from './blockSelection';
import { useBlockMarquee } from './useBlockMarquee';
import { getNotionSlashItems, type NotionSlashItem } from './slashItems';
import { NotionSlashMenu } from './slashMenu';

export interface NotionEditorHandle {
  focusStart: () => void;
}

interface NotionEditorProps {
  page: Page;
  pages: Page[];
  dark: boolean;
  /** The page id is passed back because this can fire after the editor has moved on (e.g. while unmounting). */
  onChange: (pageId: string, blocks: Block[]) => void;
  onOpenPage: (pageId: string) => void;
  /** Creates a sub-page of this page (optionally titled) and returns it. */
  onCreateSubpage: (title?: string) => Page | null;
  /** Moves a block out of this page onto the end of another page. */
  onMoveBlockToPage: (targetPageId: string, block: Block) => void;
  /** The scrolling page area: pressing and dragging in its empty space selects blocks. */
  selectionArea: RefObject<HTMLElement>;
}

// Notion's names for the "Turn into" choices.
const TURN_INTO_NAMES: Record<string, string> = {
  paragraph: 'Text',
  'heading-1': 'Heading 1',
  'heading-2': 'Heading 2',
  'heading-3': 'Heading 3',
  'heading-1-toggle': 'Toggle heading 1',
  'heading-2-toggle': 'Toggle heading 2',
  'heading-3-toggle': 'Toggle heading 3',
  quote: 'Quote',
  toggleListItem: 'Toggle list',
  bulletListItem: 'Bulleted list',
  numberedListItem: 'Numbered list',
  checkListItem: 'To-do list',
  codeBlock: 'Code',
};

function useNotionBlockTypeItems(editor: NotionEditorType) {
  return useMemo(() => {
    const items = blockTypeSelectItems(editor)
      .map(item => {
        const level = item.props?.level;
        const toggle = item.props?.isToggleable ? '-toggle' : '';
        const key = item.type === 'heading' ? `heading-${level}${toggle}` : item.type;
        return TURN_INTO_NAMES[key] ? { ...item, name: TURN_INTO_NAMES[key] } : null;
      })
      .filter((i): i is NonNullable<typeof i> => i !== null);
    return items;
  }, [editor]);
}

/** Notion's selection toolbar: Turn into ▾, Link, B I U S Code, Color. */
function NotionFormattingToolbar() {
  const editor = useBlockNoteEditor() as unknown as NotionEditorType;
  const items = useNotionBlockTypeItems(editor);
  return (
    <FormattingToolbar>
      <BlockTypeSelect key="blockTypeSelect" items={items} />
      <TableCellMergeButton key="tableCellMergeButton" />
      <FileCaptionButton key="fileCaptionButton" />
      <FileReplaceButton key="replaceFileButton" />
      <FileRenameButton key="fileRenameButton" />
      <FileDeleteButton key="fileDeleteButton" />
      <FileDownloadButton key="fileDownloadButton" />
      <FilePreviewButton key="filePreviewButton" />
      <CreateLinkButton key="createLinkButton" />
      <BasicTextStyleButton basicTextStyle="bold" key="boldStyleButton" />
      <BasicTextStyleButton basicTextStyle="italic" key="italicStyleButton" />
      <BasicTextStyleButton basicTextStyle="underline" key="underlineStyleButton" />
      <BasicTextStyleButton basicTextStyle="strike" key="strikeStyleButton" />
      <BasicTextStyleButton basicTextStyle="code" key="codeStyleButton" />
      <ColorStyleButton key="colorStyleButton" />
    </FormattingToolbar>
  );
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** A Notion menu row: icon, label and an optional shortcut on the right. */
function MenuRow({ icon: Icon, label, shortcut }: { icon: typeof Copy; label: string; shortcut?: string }) {
  return (
    <span className="notion-menu-row">
      <Icon className="w-4 h-4" />
      <span className="flex-1">{label}</span>
      {shortcut && <span className="notion-menu-shortcut">{shortcut}</span>}
    </span>
  );
}

function useSideMenuBlock() {
  return useExtensionState(SideMenuExtension, { selector: state => state?.block });
}

function DuplicateItem() {
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor();
  const block = useSideMenuBlock();
  if (!block) return null;
  return (
    <Components.Generic.Menu.Item
      className="bn-menu-item"
      onClick={() => {
        const selected = getSelectedBlockIds(editor.prosemirrorView.state);
        const targets = selected.includes(block.id) ? selected : [block.id];
        const blocks = targets.map(id => editor.getBlock(id)).filter((b): b is NonNullable<typeof b> => !!b);
        const copies = blocks.map(({ id: _id, ...rest }) => rest);
        const inserted = editor.insertBlocks(copies as never, targets[targets.length - 1], 'after');
        if (targets.length > 1) selectBlocks(editor as never, inserted.map(b => b.id));
      }}
    >
      <MenuRow icon={Copy} label="Duplicate" shortcut={isMac ? '⌘D' : 'Ctrl+D'} />
    </Components.Generic.Menu.Item>
  );
}

function DeleteItem() {
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor();
  const block = useSideMenuBlock();
  if (!block) return null;
  return (
    <Components.Generic.Menu.Item
      className="bn-menu-item"
      onClick={() => {
        const selected = editor.getSelection()?.blocks;
        editor.removeBlocks(selected && selected.some(b => b.id === block.id) ? selected : [block]);
      }}
    >
      <MenuRow icon={Trash2} label="Delete" shortcut="Del" />
    </Components.Generic.Menu.Item>
  );
}

function TurnIntoItem() {
  const { turnIntoPage: onTurnIntoPage } = useContext(EditorActionsContext);
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor() as unknown as NotionEditorType;
  const block = useSideMenuBlock();
  const items = useNotionBlockTypeItems(editor);
  const portalElement = usePortalElement();
  if (!block || editor.schema.blockSchema[block.type]?.content !== 'inline') return null;
  // Notion's order.
  const byName = new Map(items.map(i => [i.name, i]));
  const ordered = [
    'Text', 'Heading 1', 'Heading 2', 'Heading 3', 'Page', 'Bulleted list', 'Numbered list', 'To-do list',
    'Toggle list', 'Code', 'Quote', 'Callout', 'Toggle heading 1', 'Toggle heading 2', 'Toggle heading 3',
  ]
    .map(name => {
      if (name === 'Page') return { name, type: 'page', props: {} };
      if (name === 'Code') return byName.get(name) ?? { name, type: 'codeBlock', props: {} };
      if (name === 'Callout') return { name, type: 'callout', props: {} };
      return byName.get(name);
    })
    .filter(<T,>(i: T | undefined): i is T => !!i);
  return (
    <Components.Generic.Menu.Root position="right" sub portalElement={portalElement!}>
      <Components.Generic.Menu.Trigger sub>
        <Components.Generic.Menu.Item className="bn-menu-item" subTrigger>
          <MenuRow icon={Repeat2} label="Turn into" />
        </Components.Generic.Menu.Item>
      </Components.Generic.Menu.Trigger>
      <Components.Generic.Menu.Dropdown sub className="bn-menu-dropdown notion-turn-into">
        {ordered.map(item =>
          item.type === 'page' ? (
            <Components.Generic.Menu.Item key="page" className="bn-menu-item" onClick={() => onTurnIntoPage(block.id)}>
              Page
            </Components.Generic.Menu.Item>
          ) : (
            <Components.Generic.Menu.Item
              key={item.name}
              className="bn-menu-item"
              onClick={() => editor.updateBlock(block, { type: item.type, props: item.props } as never)}
            >
              {item.name}
            </Components.Generic.Menu.Item>
          )
        )}
      </Components.Generic.Menu.Dropdown>
    </Components.Generic.Menu.Root>
  );
}

function MoveToItem() {
  const { pages, currentPageId } = useContext(EditorPagesContext);
  const { moveBlockToPage: onMove } = useContext(EditorActionsContext);
  const Components = useComponentsContext()!;
  const editor = useBlockNoteEditor();
  const block = useSideMenuBlock();
  const portalElement = usePortalElement();
  const targets = pages.filter(p => p.id !== currentPageId);
  if (!block || targets.length === 0) return null;
  return (
    <Components.Generic.Menu.Root position="right" sub portalElement={portalElement!}>
      <Components.Generic.Menu.Trigger sub>
        <Components.Generic.Menu.Item className="bn-menu-item" subTrigger>
          <MenuRow icon={ArrowRightLeft} label="Move to" />
        </Components.Generic.Menu.Item>
      </Components.Generic.Menu.Trigger>
      <Components.Generic.Menu.Dropdown sub className="bn-menu-dropdown notion-move-to">
        <Components.Generic.Menu.Label>Move block to</Components.Generic.Menu.Label>
        {targets.map(p => (
          <Components.Generic.Menu.Item
            key={p.id}
            className="bn-menu-item"
            onClick={() => {
              onMove(p.id, block as unknown as Block);
              editor.removeBlocks([block]);
            }}
          >
            <span className="notion-menu-page">
              <span className="w-5 text-center">{p.icon || '📄'}</span>
              <span className="truncate">{p.title || 'Untitled'}</span>
            </span>
          </Components.Generic.Menu.Item>
        ))}
      </Components.Generic.Menu.Dropdown>
    </Components.Generic.Menu.Root>
  );
}

function NotionDragHandleMenu() {
  return (
    <DragHandleMenu>
      <TurnIntoItem />
      <BlockColorsItem>
        <MenuRow icon={Palette} label="Color" />
      </BlockColorsItem>
      <DuplicateItem />
      <MoveToItem />
      <DeleteItem />
    </DragHandleMenu>
  );
}

// Defined once at module level: an inline component here would be a new
// component type on every render, remounting the handles while you type.
function NotionSideMenu(props: React.ComponentProps<typeof SideMenu>) {
  return <SideMenu {...props} dragHandleMenu={NotionDragHandleMenu} />;
}

/** How long typing can run before the page (title bar, word count, saving) hears about it. */
const EMIT_DELAY_MS = 250;

/**
 * The page body editor. Notion behaviour: "/" menu, Markdown shortcuts,
 * + and ⋮⋮ handles, the selection toolbar, colours, nesting with Tab and
 * drag-and-drop.
 */
export const NotionEditor = forwardRef<NotionEditorHandle, NotionEditorProps>(function NotionEditor(
  { page, pages, dark, onChange, onOpenPage, onCreateSubpage, onMoveBlockToPage, selectionArea },
  ref
) {
  // Callbacks change on every render; the editor is created once, so read them through a ref.
  const callbacks = useRef({ onChange, onOpenPage, onCreateSubpage, onMoveBlockToPage });
  callbacks.current = { onChange, onOpenPage, onCreateSubpage, onMoveBlockToPage };

  const initialBlocks = useRef(page.blocks);
  const pageId = useRef(page.id).current;
  // Copies of the document this editor has handed to the app recently. Any of
  // them can come back as `page.blocks` (sometimes late, after newer typing);
  // those must never be loaded back into the editor.
  const recentlyEmitted = useRef<string[]>([JSON.stringify(page.blocks)]);
  const emitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const turnIntoPage = (editor: NotionEditorType, blockId: string) => {
    const block = editor.getBlock(blockId);
    if (!block) return;
    const title = inlineText(block.content).trim();
    const child = callbacks.current.onCreateSubpage(title);
    if (!child) return;
    editor.insertBlocks([{ type: 'page', props: { pageId: child.id } }], block, 'after');
    editor.removeBlocks([block]);
  };

  const editor = useCreateBlockNote(
    {
      schema: notionSchema,
      initialContent: initialBlocks.current.length ? (initialBlocks.current as never) : undefined,
      uploadFile: (file: File) => uploadPageImage(file),
      resolveFileUrl: async (url: string) => (isStorageRef(url) ? (await resolveImageUrl(url)) ?? url : url),
      tabBehavior: 'prefer-indent',
      // Pasting copied blocks with the caret at the very start or end of a line
      // inserts them as whole blocks above/below it (Notion), instead of merging
      // the first/last pasted block into that line.
      pasteHandler: ({ event, editor, defaultPasteHandler }) => {
        const html = event.clipboardData?.getData('blocknote/html');
        const { selection } = editor.prosemirrorView.state;
        if (!html || !selection.empty) return defaultPasteHandler();
        const { $from } = selection;
        const lineHasText = $from.parent.content.size > 0;
        const atStart = $from.parentOffset === 0;
        const atEnd = $from.parentOffset === $from.parent.content.size;
        if (!lineHasText || (!atStart && !atEnd)) return defaultPasteHandler();
        const blocks = editor.tryParseHTMLToBlocks(html);
        if (!blocks.length) return defaultPasteHandler();
        const current = editor.getTextCursorPosition().block;
        const inserted = editor.insertBlocks(blocks as never, current, atStart ? 'before' : 'after');
        const lastInserted = inserted[inserted.length - 1];
        if (atEnd && lastInserted) {
          try { editor.setTextCursorPosition(lastInserted, 'end'); } catch { /* non-text block */ }
        }
        return true;
      },
      trailingBlock: true,
      placeholders: {
        default: "Type '/' for commands",
        emptyDocument: "Type '/' for commands",
        heading: 'Heading',
        bulletListItem: 'List',
        numberedListItem: 'List',
        checkListItem: 'To-do',
        toggleListItem: 'Toggle',
        quote: 'Empty quote',
      },
      extensions: [
        blockSelectionExtension(),
        // Notion's Markdown and keyboard shortcuts, taking priority over BlockNote's own.
        createExtension(({ editor }: { editor: NotionEditorType }) => {
          const turnInto = (type: string, props: Record<string, unknown> = {}) => () => {
            const block = editor.getTextCursorPosition().block;
            if (editor.schema.blockSchema[block.type]?.content !== 'inline') return false;
            editor.updateBlock(block, { type, props } as never);
            return true;
          };
          const toPage = () => {
            turnIntoPage(editor, editor.getTextCursorPosition().block.id);
            return true;
          };
          const shortcuts: Record<string, () => boolean> = {};
          const map: [string, () => boolean][] = [
            ['0', turnInto('paragraph')],
            ['1', turnInto('heading', { level: 1, isToggleable: false })],
            ['2', turnInto('heading', { level: 2, isToggleable: false })],
            ['3', turnInto('heading', { level: 3, isToggleable: false })],
            ['4', turnInto('checkListItem')],
            ['5', turnInto('bulletListItem')],
            ['6', turnInto('numberedListItem')],
            ['7', turnInto('toggleListItem')],
            ['8', turnInto('codeBlock')],
            ['9', toPage],
          ];
          // cmd + option on Mac, ctrl + shift on Windows/Linux.
          for (const [key, run] of map) {
            shortcuts[`Mod-Alt-${key}`] = run;
            shortcuts[`Mod-Shift-${key}`] = run;
          }
          // Enter inside a callout starts a new line in the callout (Notion keeps
          // you writing inside it). Enter on an empty last line leaves the callout.
          shortcuts['Enter'] = () => {
            const view = editor.prosemirrorView;
            const { selection } = view.state;
            if (!selection.empty || editor.getTextCursorPosition().block.type !== 'callout') return false;
            const { $from } = selection;
            const parent = $from.parent;
            const atEnd = $from.parentOffset === parent.content.size;
            if (atEnd && parent.lastChild?.type.name === 'hardBreak') {
              view.dispatch(view.state.tr.delete($from.pos - 1, $from.pos));
              const callout = editor.getTextCursorPosition().block;
              const [next] = editor.insertBlocks([{ type: 'paragraph' }], callout, 'after');
              editor.setTextCursorPosition(next, 'start');
              return true;
            }
            if (atEnd && parent.content.size === 0) return false; // empty callout: default (new line below)
            const hardBreak = view.state.schema.nodes.hardBreak;
            if (!hardBreak) return false;
            view.dispatch(view.state.tr.replaceSelectionWith(hardBreak.create()).scrollIntoView());
            return true;
          };
          shortcuts['Mod-d'] = () => {
            const block = editor.getTextCursorPosition().block;
            const { id: _id, ...copy } = block;
            editor.insertBlocks([copy as never], block, 'after');
            return true;
          };
          return {
            key: 'notion-shortcuts',
            runsBefore: [
              'quote-block-shortcuts',
              'heading-shortcuts',
              'toggle-list-item-shortcuts',
              'numbered-list-item-shortcuts',
              'bullet-list-item-shortcuts',
              'check-list-item-shortcuts',
              'paragraph-shortcuts',
              'divider-block-shortcuts',
            ],
            keyboardShortcuts: shortcuts,
            tiptapExtensions: [
              // Notion: ~text~ (single tildes) is strikethrough.
              TiptapExtension.create({
                name: 'notionStrikeShortcut',
                addInputRules() {
                  const strike = this.editor.schema.marks.strike;
                  return strike ? [markInputRule({ find: /(?:^|\s)(~(?!\s+~)([^~]+)~(?!\s+~))$/, type: strike })] : [];
                },
              }),
            ],
            inputRules: [
              // "---" makes a divider and, as in Notion, puts the cursor on a new line below it.
              {
                find: /^---$/,
                replace: () => {
                  setTimeout(() => {
                    const { block, nextBlock } = editor.getTextCursorPosition();
                    if (block.type !== 'divider') return;
                    if (nextBlock && nextBlock.type === 'paragraph' && inlineText(nextBlock.content).length === 0) {
                      editor.setTextCursorPosition(nextBlock, 'start');
                    } else {
                      const [inserted] = editor.insertBlocks([{ type: 'paragraph' }], block, 'after');
                      editor.setTextCursorPosition(inserted, 'start');
                    }
                  }, 0);
                  return { type: 'divider', props: {}, content: [] };
                },
              },
              // Notion: "> " makes a toggle list (BlockNote would make a quote).
              { find: /^>\s$/, replace: () => ({ type: 'toggleListItem', props: {} }) },
              // Notion: "a. " and "i. " start numbered lists too.
              { find: /^\s?[ai]\.\s$/, replace: () => ({ type: 'numberedListItem', props: {} }) },
            ],
          };
        })(),
      ],
    },
    []
  );

  useBlockMarquee(editor, selectionArea);

  useImperativeHandle(ref, () => ({
    focusStart: () => {
      const first = editor.document[0];
      if (first) editor.setTextCursorPosition(first, 'start');
      editor.focus();
    },
  }), [editor]);

  // Typing stays inside the editor; the app gets the document at most every
  // EMIT_DELAY_MS, and straight away when leaving the page or closing the tab.
  const emitNow = useRef(() => {});
  emitNow.current = () => {
    if (emitTimer.current) {
      clearTimeout(emitTimer.current);
      emitTimer.current = null;
    }
    const blocks = editor.document as unknown as Block[];
    const json = JSON.stringify(blocks);
    const recent = recentlyEmitted.current;
    if (recent[recent.length - 1] === json) return;
    recent.push(json);
    if (recent.length > 30) recent.shift();
    callbacks.current.onChange(pageId, blocks);
  };
  const scheduleEmit = () => {
    if (!emitTimer.current) emitTimer.current = setTimeout(() => emitNow.current(), EMIT_DELAY_MS);
  };

  useEffect(() => {
    const flush = () => emitNow.current();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    // Capture phase, so this runs before the save queue flushes on the same event.
    window.addEventListener('pagehide', flush, true);
    window.addEventListener('beforeunload', flush, true);
    document.addEventListener('visibilitychange', onVisibility, true);
    return () => {
      window.removeEventListener('pagehide', flush, true);
      window.removeEventListener('beforeunload', flush, true);
      document.removeEventListener('visibilitychange', onVisibility, true);
      flush(); // switching to another page
    };
  }, []);

  // Changes made outside the editor (e.g. a sub-page link added from the
  // sidebar) are loaded in; copies that came from this editor are skipped.
  useEffect(() => {
    const incoming = JSON.stringify(page.blocks);
    if (recentlyEmitted.current.includes(incoming)) return;
    // Anything typed but not yet handed over would be overwritten; hand it over first.
    if (emitTimer.current) {
      emitNow.current();
      return;
    }
    recentlyEmitted.current.push(incoming);
    editor.replaceBlocks(editor.document, page.blocks.length ? (page.blocks as never) : [{ type: 'paragraph' }]);
  }, [page.blocks, editor]);

  const actionsContext = useMemo(
    () => ({
      turnIntoPage: (blockId: string) => turnIntoPage(editor, blockId),
      moveBlockToPage: (pageId: string, block: Block) => callbacks.current.onMoveBlockToPage(pageId, block),
    }),
    // turnIntoPage only reads refs
    [editor]
  );

  const pagesContext = useMemo(
    () => ({ pages, currentPageId: page.id, onOpenPage: (id: string) => callbacks.current.onOpenPage(id) }),
    [pages, page.id]
  );

  return (
    <EditorPagesContext.Provider value={pagesContext}>
      <EditorActionsContext.Provider value={actionsContext}>
      <BlockNoteView
        editor={editor}
        theme={dark ? 'dark' : 'light'}
        className="notion-editor"
        slashMenu={false}
        sideMenu={false}
        formattingToolbar={false}
        onChange={scheduleEmit}
      >
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={async (query: string) =>
            getNotionSlashItems(
              editor,
              {
                createSubpage: () => callbacks.current.onCreateSubpage()?.id ?? null,
                openPage: id => callbacks.current.onOpenPage(id),
              },
              query
            )
          }
          suggestionMenuComponent={NotionSlashMenu}
          onItemClick={(item: NotionSlashItem) => item.onItemClick()}
        />
        <SideMenuController sideMenu={NotionSideMenu} />
        <FormattingToolbarController formattingToolbar={NotionFormattingToolbar} />
      </BlockNoteView>
      </EditorActionsContext.Provider>
    </EditorPagesContext.Provider>
  );
});
