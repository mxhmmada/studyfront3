/**
 * Notion-style block selection.
 *
 * Blocks can be selected as whole blocks (blue highlight, no text caret):
 * by dragging a box from the margin or empty space, by pressing Esc while
 * typing, or by arrowing onto an image or divider. While blocks are selected:
 *   Backspace / Delete  remove them
 *   Cmd/Ctrl+D          duplicates them
 *   Cmd/Ctrl+C / X / V  copy / cut / paste (paste replaces them)
 *   ↑ / ↓               select the previous / next block
 *   Shift+↑ / Shift+↓   extend the selection
 *   Enter               edit the first selected block's text
 *   Tab / Shift+Tab     indent / un-indent them
 *   Esc or a click      clears the selection
 * Dragging the ⋮⋮ handle of a selected block moves all of them, because the
 * editor's own selection is kept spanning the selected blocks.
 */
import { Plugin, PluginKey, TextSelection, NodeSelection, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { createExtension } from '@blocknote/core';
import type { NotionEditor } from './schema';

interface SelectionState {
  ids: string[];
  /** The block the selection grows from with Shift+↑/↓. */
  anchor: string | null;
}

export const blockSelectionKey = new PluginKey<SelectionState>('notionBlockSelection');

const EMPTY: SelectionState = { ids: [], anchor: null };

/** Every block id in document order (nested blocks included). */
function allBlockIds(state: EditorState): string[] {
  const ids: string[] = [];
  state.doc.descendants(node => {
    if (node.type.name === 'blockContainer') ids.push(node.attrs.id);
  });
  return ids;
}

/** Ids whose ancestor is also selected are dropped: acting on the parent covers them. */
function topLevelOnly(editor: NotionEditor, ids: string[]): string[] {
  const set = new Set(ids);
  return ids.filter(id => {
    let parent = editor.getParentBlock(id);
    while (parent) {
      if (set.has(parent.id)) return false;
      parent = editor.getParentBlock(parent.id);
    }
    return true;
  });
}

export function getSelectedBlockIds(state: EditorState): string[] {
  return blockSelectionKey.getState(state)?.ids ?? [];
}

/** Selects whole blocks (in document order). An empty list clears the selection. */
export function selectBlocks(editor: NotionEditor, ids: string[], anchor?: string | null) {
  const view = editor.prosemirrorView;
  const order = allBlockIds(view.state);
  const sorted = [...new Set(ids)].filter(id => order.includes(id)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const next: SelectionState = { ids: sorted, anchor: sorted.length ? anchor ?? sorted[0] : null };
  let tr = view.state.tr.setMeta(blockSelectionKey, next);

  if (sorted.length) {
    // Keep the editor's own selection spanning the blocks, so dragging any
    // selected block's ⋮⋮ handle moves all of them, and keys reach the editor.
    const positions: { from: number; to: number }[] = [];
    view.state.doc.descendants((node, pos) => {
      if (node.type.name === 'blockContainer' && sorted.includes(node.attrs.id)) {
        positions.push({ from: pos, to: pos + node.nodeSize });
        return false;
      }
      return true;
    });
    const from = Math.min(...positions.map(p => p.from));
    const to = Math.max(...positions.map(p => p.to));
    const $from = tr.doc.resolve(from + 1);
    const $to = tr.doc.resolve(to - 1);
    try {
      tr = tr.setSelection(TextSelection.between($from, $to));
    } catch {
      // Selection can't be placed (e.g. only a non-text block); the highlight still shows.
    }
  }
  view.dispatch(tr);
  if (sorted.length && !view.hasFocus()) view.focus();
}

export function clearBlockSelection(editor: NotionEditor) {
  if (getSelectedBlockIds(editor.prosemirrorView.state).length) {
    editor.prosemirrorView.dispatch(editor.prosemirrorView.state.tr.setMeta(blockSelectionKey, EMPTY));
  }
}

function placeCaret(editor: NotionEditor, id: string, where: 'start' | 'end') {
  const block = editor.getBlock(id);
  if (!block) return;
  try {
    editor.setTextCursorPosition(block, where);
  } catch {
    // blocks without text (image, divider) can't hold a caret
  }
}

async function writeClipboard(editor: NotionEditor, ids: string[], data: DataTransfer) {
  const blocks = topLevelOnly(editor, ids).map(id => editor.getBlock(id)).filter(Boolean) as ReturnType<NotionEditor['getBlock']>[];
  data.setData('blocknote/html', editor.blocksToFullHTML(blocks as never));
  data.setData('text/html', editor.blocksToHTMLLossy(blocks as never));
  data.setData('text/plain', editor.blocksToMarkdownLossy(blocks as never));
}

function duplicate(editor: NotionEditor, ids: string[]) {
  const top = topLevelOnly(editor, ids);
  const blocks = top.map(id => editor.getBlock(id)).filter(Boolean);
  if (!blocks.length) return;
  const strip = (b: Record<string, unknown>): Record<string, unknown> => {
    const { id: _id, children, ...rest } = b;
    return { ...rest, children: Array.isArray(children) ? children.map(c => strip(c as Record<string, unknown>)) : [] };
  };
  const inserted = editor.insertBlocks(blocks.map(b => strip(b as never)) as never, top[top.length - 1], 'after');
  selectBlocks(editor, inserted.map(b => b.id));
}

function remove(editor: NotionEditor, ids: string[]) {
  const order = allBlockIds(editor.prosemirrorView.state);
  const first = order.indexOf(ids[0]);
  const top = topLevelOnly(editor, ids);
  // Where the caret goes afterwards: the block before the selection, else the one after.
  const removed = new Set(ids);
  const before = order.slice(0, first).reverse().find(id => !removed.has(id));
  const after = order.slice(first).find(id => !removed.has(id) && !top.some(t => editor.getParentBlock(id)?.id === t));
  clearBlockSelection(editor);
  editor.removeBlocks(top);
  if (before && editor.getBlock(before)) placeCaret(editor, before, 'end');
  else if (after && editor.getBlock(after)) placeCaret(editor, after, 'start');
}

/** Id of the block that contains (or starts at) a position. */
function blockIdAt(state: EditorState, pos: number): string | null {
  const $pos = state.doc.resolve(Math.min(pos, state.doc.content.size));
  for (let d = $pos.depth; d >= 0; d--) {
    if ($pos.node(d).type.name === 'blockContainer') return $pos.node(d).attrs.id;
  }
  const after = $pos.nodeAfter;
  if (after?.type.name === 'blockContainer') return after.attrs.id;
  return null;
}

/** Puts the caret in a block, or selects the block if it has no text (image, divider). */
function moveOntoBlock(editor: NotionEditor, id: string, where: 'start' | 'end') {
  const view = editor.prosemirrorView;
  const block = editor.getBlock(id);
  if (!block) return;
  if (editor.schema.blockSchema[block.type]?.content === 'inline') {
    editor.setTextCursorPosition(block, where);
    return;
  }
  let target: number | null = null;
  view.state.doc.descendants((node, pos) => {
    if (target !== null) return false;
    if (node.type.name === 'blockContainer' && node.attrs.id === id) {
      target = pos + 1; // the block's content node
      return false;
    }
    return true;
  });
  if (target !== null) view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, target)).scrollIntoView());
}

function menuOpen(view: EditorView) {
  return !!view.dom.querySelector('.bn-suggestion-decorator');
}

function handleSelectedKey(editor: NotionEditor, view: EditorView, event: KeyboardEvent, ids: string[]): boolean {
  const mod = event.metaKey || event.ctrlKey;
  const state = blockSelectionKey.getState(view.state) ?? EMPTY;
  const order = allBlockIds(view.state);

  switch (event.key) {
    case 'Escape':
      clearBlockSelection(editor);
      view.dom.blur();
      return true;
    case 'Backspace':
    case 'Delete':
      remove(editor, ids);
      return true;
    case 'Enter':
      if (mod) return true;
      clearBlockSelection(editor);
      placeCaret(editor, ids[0], 'end');
      return true;
    case 'ArrowUp':
    case 'ArrowDown': {
      const down = event.key === 'ArrowDown';
      if (event.shiftKey) {
        // Grow or shrink from the anchor towards the moving end.
        const anchor = state.anchor ?? ids[0];
        const head = anchor === ids[0] ? ids[ids.length - 1] : ids[0];
        const nextHead = order[Math.min(order.length - 1, Math.max(0, order.indexOf(head) + (down ? 1 : -1)))];
        const a = order.indexOf(anchor);
        const b = order.indexOf(nextHead);
        selectBlocks(editor, order.slice(Math.min(a, b), Math.max(a, b) + 1), anchor);
      } else {
        const edge = down ? ids[ids.length - 1] : ids[0];
        const next = order[order.indexOf(edge) + (down ? 1 : -1)];
        if (next) selectBlocks(editor, [next]);
      }
      return true;
    }
    case 'Tab': {
      // Indent or un-indent every selected block (using the editor's own nest commands on each).
      for (const id of topLevelOnly(editor, ids)) {
        placeCaret(editor, id, 'start');
        if (event.shiftKey ? editor.canUnnestBlock() : editor.canNestBlock()) {
          if (event.shiftKey) editor.unnestBlock();
          else editor.nestBlock();
        }
      }
      selectBlocks(editor, ids, state.anchor);
      return true;
    }
  }

  if (mod && event.key.toLowerCase() === 'd') {
    duplicate(editor, ids);
    return true;
  }
  if (mod && event.key.toLowerCase() === 'a') {
    selectBlocks(editor, order);
    return true;
  }
  // Copy, cut and paste are handled by their clipboard events below.
  if (mod && ['c', 'x', 'v'].includes(event.key.toLowerCase())) return false;
  // Modifier keys on their own (Shift, Ctrl...) do nothing.
  if (['Shift', 'Control', 'Meta', 'Alt', 'CapsLock'].includes(event.key)) return false;
  // Anything else (typing, other shortcuts) is swallowed while blocks are selected, as in Notion.
  return true;
}

/** The ProseMirror side of block selection: state, highlight and keys. */
export function blockSelectionExtension() {
  return createExtension(({ editor }: { editor: NotionEditor }) => ({
    key: 'notion-block-selection',
    // Runs before the editor's other key handlers, so selected blocks get the keys first.
    runsBefore: ['notion-shortcuts', 'suggestionMenu', 'formattingToolbar'],
    prosemirrorPlugins: [
      new Plugin<SelectionState>({
        key: blockSelectionKey,
        state: {
          init: () => EMPTY,
          apply(tr, value, _old, newState) {
            const meta = tr.getMeta(blockSelectionKey) as SelectionState | undefined;
            if (meta) return meta;
            if (!value.ids.length) return value;
            // A text selection inside a single block means the user is typing again.
            if (tr.selectionSet && !tr.docChanged && newState.selection.$from.sameParent(newState.selection.$to) && newState.selection.empty) {
              return EMPTY;
            }
            if (tr.docChanged) {
              const existing = new Set(allBlockIds(newState));
              const ids = value.ids.filter(id => existing.has(id));
              return { ids, anchor: ids.includes(value.anchor ?? '') ? value.anchor : ids[0] ?? null };
            }
            return value;
          },
        },
        props: {
          attributes(state): Record<string, string> {
            return getSelectedBlockIds(state).length ? { class: 'notion-has-block-selection' } : {};
          },
          decorations(state) {
            const ids = new Set(getSelectedBlockIds(state));
            const decorations: Decoration[] = [];
            // Arrowing or clicking onto an image or divider selects it as a block, like Notion.
            const sel = state.selection;
            let nodeSelectedPos: number | null = null;
            if (sel instanceof NodeSelection) {
              const $pos = state.doc.resolve(sel.from);
              for (let d = $pos.depth; d >= 0; d--) {
                if ($pos.node(d).type.name === 'blockContainer') {
                  nodeSelectedPos = $pos.before(d);
                  break;
                }
              }
              if (nodeSelectedPos === null && sel.node.type.name === 'blockContainer') nodeSelectedPos = sel.from;
            }
            if (!ids.size && nodeSelectedPos === null) return DecorationSet.empty;
            state.doc.descendants((node, pos) => {
              if (node.type.name !== 'blockContainer') return true;
              if (ids.has(node.attrs.id) || pos === nodeSelectedPos) {
                decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: 'notion-block-selected' }));
                return false; // children are covered by the parent's highlight
              }
              return true;
            });
            return DecorationSet.create(state.doc, decorations);
          },
          handleKeyDown(view, event) {
            const ids = getSelectedBlockIds(view.state);
            if (ids.length) return handleSelectedKey(editor, view, event, ids);
            // On a selected image/divider (or the invisible gap next to one), ↑/↓ go
            // to the neighbouring block: into its text, or selecting it if it has none.
            if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
              const sel = view.state.selection;
              const onBlockNode = sel instanceof NodeSelection || !(sel instanceof TextSelection);
              if (onBlockNode) {
                const current = blockIdAt(view.state, sel.from);
                const order = allBlockIds(view.state);
                const index = current ? order.indexOf(current) : -1;
                const nextId = order[index + (event.key === 'ArrowDown' ? 1 : -1)];
                if (current && nextId) {
                  moveOntoBlock(editor, nextId, event.key === 'ArrowDown' ? 'start' : 'end');
                  return true;
                }
              }
            }
            // Esc while typing selects the block you're in (unless a menu is open).
            if (event.key === 'Escape' && !menuOpen(view) && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
              const block = editor.getTextCursorPosition().block;
              if (block) {
                selectBlocks(editor, [block.id]);
                return true;
              }
            }
            return false;
          },
          handleDOMEvents: {
            copy(view, event) {
              const ids = getSelectedBlockIds(view.state);
              if (!ids.length || !event.clipboardData) return false;
              event.preventDefault();
              writeClipboard(editor, ids, event.clipboardData);
              return true;
            },
            cut(view, event) {
              const ids = getSelectedBlockIds(view.state);
              if (!ids.length || !event.clipboardData) return false;
              event.preventDefault();
              writeClipboard(editor, ids, event.clipboardData);
              remove(editor, ids);
              return true;
            },
            paste(view) {
              const ids = getSelectedBlockIds(view.state);
              if (!ids.length) return false;
              // Pasting over selected blocks replaces them: put the caret on a
              // fresh empty line in their place and let the normal paste run.
              const top = topLevelOnly(editor, ids);
              const [placeholder] = editor.insertBlocks([{ type: 'paragraph' }], top[top.length - 1], 'after');
              clearBlockSelection(editor);
              editor.removeBlocks(top);
              editor.setTextCursorPosition(placeholder, 'start');
              return false;
            },
            mousedown(view, event) {
              const ids = getSelectedBlockIds(view.state);
              if (!ids.length) return false;
              // Shift+click extends the block selection to the clicked block.
              if (event.shiftKey && event.target instanceof Element) {
                const clicked = (event.target.closest('.bn-block-outer') as HTMLElement | null)?.dataset.id;
                const state = blockSelectionKey.getState(view.state) ?? EMPTY;
                if (clicked) {
                  event.preventDefault();
                  const order = allBlockIds(view.state);
                  const anchor = state.anchor ?? ids[0];
                  const a = order.indexOf(anchor);
                  const b = order.indexOf(clicked);
                  selectBlocks(editor, order.slice(Math.min(a, b), Math.max(a, b) + 1), anchor);
                  return true;
                }
              }
              // Clicking into the text clears the block selection.
              clearBlockSelection(editor);
              return false;
            },
          },
        },
      }),
    ],
  }))();
}
