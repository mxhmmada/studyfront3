import { useEffect, type RefObject } from 'react';
import { clearBlockSelection, getSelectedBlockIds, selectBlocks } from './blockSelection';
import type { NotionEditor } from './schema';

const DRAG_THRESHOLD = 4;
const EDGE_SCROLL_ZONE = 48;

/** Places where a press starts a selection box rather than doing something else. */
function canStartBox(target: Element, area: HTMLElement): boolean {
  if (!area.contains(target)) return false;
  // Interactive things keep their own behaviour.
  if (target.closest('input, textarea, button, a, select, [role="button"], [role="menu"], .bn-side-menu, .bn-toolbar, .notion-menu')) return false;
  // Inside a block's own row: that's clicking into text (or onto an image) — not a box.
  if (target.closest('.bn-block-content')) return false;
  // The cover image (it has its own drag to reposition).
  if (target.closest('.group\\/cover')) return false;
  return true;
}

/** The block's own row (not its nested children). */
function ownContent(outer: Element): Element | null {
  const block = outer.querySelector(':scope > .bn-block');
  if (!block) return null;
  for (const el of block.querySelectorAll('.bn-block-content')) {
    if (el.closest('.bn-block-outer') === outer) return el;
  }
  return null;
}

function visibleBlocks(editorDom: HTMLElement) {
  return [...editorDom.querySelectorAll<HTMLElement>('.bn-block-outer')]
    .map(outer => ({ id: outer.dataset.id!, outer, content: ownContent(outer) }))
    .filter(b => b.id && b.content && b.content.getBoundingClientRect().height > 0);
}

/**
 * Notion's drag-to-select: press in the margin or empty space and drag; a
 * blue box appears and every block it touches is selected. A plain click
 * there places the caret like Notion (end of the line beside it, or a new
 * empty line below the content).
 */
export function useBlockMarquee(editor: NotionEditor, areaRef: RefObject<HTMLElement>) {
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const editorDom = editor.prosemirrorView.dom as HTMLElement;
    if (getComputedStyle(area).position === 'static') area.style.position = 'relative';

    let start: { x: number; y: number } | null = null; // in area content coordinates
    let last: { clientX: number; clientY: number } | null = null;
    let active = false;
    let overlay: HTMLDivElement | null = null;
    let frame = 0;
    let lastIds = '';

    const toContent = (clientX: number, clientY: number) => {
      const r = area.getBoundingClientRect();
      return { x: clientX - r.left + area.scrollLeft, y: clientY - r.top + area.scrollTop };
    };

    const update = () => {
      if (!start || !last || !overlay) return;
      const cur = toContent(last.clientX, last.clientY);
      const left = Math.min(start.x, cur.x), top = Math.min(start.y, cur.y);
      const width = Math.abs(cur.x - start.x), height = Math.abs(cur.y - start.y);
      Object.assign(overlay.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });

      // Which blocks does the box touch? (compare in screen coordinates)
      const r = area.getBoundingClientRect();
      const box = { left: left - area.scrollLeft + r.left, right: left + width - area.scrollLeft + r.left, top: top - area.scrollTop + r.top, bottom: top + height - area.scrollTop + r.top };
      const ids = visibleBlocks(editorDom)
        .filter(({ content }) => {
          const c = content!.getBoundingClientRect();
          return c.left < box.right && c.right > box.left && c.top < box.bottom && c.bottom > box.top;
        })
        .map(b => b.id);
      const key = ids.join(',');
      if (key !== lastIds) {
        lastIds = key;
        if (ids.length) selectBlocks(editor, ids);
        else clearBlockSelection(editor);
      }
    };

    const tick = () => {
      if (!active || !last) return;
      // Scroll when dragging near the top or bottom edge.
      const r = area.getBoundingClientRect();
      let dy = 0;
      if (last.clientY < r.top + EDGE_SCROLL_ZONE) dy = -Math.ceil((r.top + EDGE_SCROLL_ZONE - last.clientY) / 4);
      else if (last.clientY > r.bottom - EDGE_SCROLL_ZONE) dy = Math.ceil((last.clientY - (r.bottom - EDGE_SCROLL_ZONE)) / 4);
      if (dy) {
        area.scrollTop += dy;
        update();
      }
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      if (!start) return;
      last = { clientX: e.clientX, clientY: e.clientY };
      if (!active) {
        const cur = toContent(e.clientX, e.clientY);
        if (Math.hypot(cur.x - start.x, cur.y - start.y) < DRAG_THRESHOLD) return;
        active = true;
        overlay = document.createElement('div');
        overlay.className = 'notion-selection-box';
        area.appendChild(overlay);
        document.body.classList.add('notion-box-selecting');
        frame = requestAnimationFrame(tick);
      }
      e.preventDefault();
      update();
    };

    const placeCaretForClick = (e: MouseEvent) => {
      const blocks = visibleBlocks(editorDom);
      if (!blocks.length) return;
      const lastBlock = blocks[blocks.length - 1];
      const lastRect = lastBlock.content!.getBoundingClientRect();
      const columnRect = editorDom.getBoundingClientRect();
      if (e.clientY > lastRect.bottom) {
        // Below everything: like Notion, continue on a new empty line (reusing an empty last line).
        if (e.clientX < columnRect.left - 120 || e.clientX > columnRect.right + 120) return;
        const doc = editor.document;
        const tail = doc[doc.length - 1];
        const tailEmpty = tail && tail.type === 'paragraph' && Array.isArray(tail.content) && tail.content.length === 0 && (!tail.children || tail.children.length === 0);
        if (tailEmpty) editor.setTextCursorPosition(tail, 'end');
        else {
          const [inserted] = editor.insertBlocks([{ type: 'paragraph' }], tail, 'after');
          editor.setTextCursorPosition(inserted, 'end');
        }
        editor.focus();
        return;
      }
      // Beside a line (in the page margin): put the caret at the end of that line.
      const row = blocks.find(b => {
        const c = b.content!.getBoundingClientRect();
        return e.clientY >= c.top && e.clientY <= c.bottom;
      });
      if (!row) return;
      const block = editor.getBlock(row.id);
      if (!block) return;
      try {
        editor.setTextCursorPosition(block, e.clientX < columnRect.left ? 'start' : 'end');
        editor.focus();
      } catch {
        selectBlocks(editor, [row.id]); // image, divider: select it as a block
      }
    };

    const onUp = (e: MouseEvent) => {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
      cancelAnimationFrame(frame);
      document.body.classList.remove('notion-box-selecting');
      overlay?.remove();
      overlay = null;
      const wasActive = active;
      start = null;
      active = false;
      lastIds = '';
      if (!wasActive) placeCaretForClick(e);
    };

    const onDown = (e: MouseEvent) => {
      if (e.button !== 0 || !(e.target instanceof Element)) return;
      if (!canStartBox(e.target, area)) return;
      e.preventDefault(); // no native text selection while drawing the box
      clearBlockSelection(editor);
      start = toContent(e.clientX, e.clientY);
      last = { clientX: e.clientX, clientY: e.clientY };
      active = false;
      window.addEventListener('mousemove', onMove, true);
      window.addEventListener('mouseup', onUp, true);
    };

    // Clicking anywhere outside the page (sidebar, top bar...) clears the selection.
    const onDocDown = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      if (!getSelectedBlockIds(editor.prosemirrorView.state).length) return;
      if (area.contains(e.target)) return;
      // Menus opened from the ⋮⋮ handle live in portals; keep the selection for them.
      if (e.target.closest('.bn-menu-dropdown, .mantine-Menu-dropdown, [data-radix-popper-content-wrapper], .bn-side-menu')) return;
      clearBlockSelection(editor);
    };

    area.addEventListener('mousedown', onDown);
    document.addEventListener('mousedown', onDocDown, true);
    return () => {
      area.removeEventListener('mousedown', onDown);
      document.removeEventListener('mousedown', onDocDown, true);
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('mouseup', onUp, true);
      cancelAnimationFrame(frame);
      overlay?.remove();
      document.body.classList.remove('notion-box-selecting');
    };
  }, [editor, areaRef]);
}
