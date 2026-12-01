import type { ComponentType } from 'react';
import { filterSuggestionItems, getDefaultSlashMenuItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core/extensions';
import type { DefaultReactSuggestionItem } from '@blocknote/react';
import {
  ChevronRight,
  Code,
  Copy,
  FileText,
  FileSymlink,
  Heading1,
  Heading2,
  Heading3,
  Image,
  Lightbulb,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Music,
  Paperclip,
  Quote,
  Smile,
  Table,
  Trash2,
  Type,
  Video,
} from 'lucide-react';
import type { NotionEditor } from './schema';

/** Notion's text colours, in its order. Values are BlockNote's (Notion-matching) colour names. */
const NOTION_COLORS = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const;
const colorLabel = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);

export type NotionSlashItem = DefaultReactSuggestionItem & { id: string; tile?: ComponentType<{ className?: string }>; colorSwatch?: { color: string; background: boolean } };

interface SlashOptions {
  /** Creates a sub-page of the current page and returns its id. */
  createSubpage: () => string | null;
  openPage: (pageId: string) => void;
}

function currentBlock(editor: NotionEditor) {
  return editor.getTextCursorPosition().block;
}

/**
 * The "/" menu, in Notion's order and wording. Actions and colours only appear
 * once you start typing (e.g. "/red", "/duplicate"), as in Notion.
 */
export function getNotionSlashItems(editor: NotionEditor, options: SlashOptions, query: string): NotionSlashItem[] {
  const defaults = new Map(getDefaultSlashMenuItems(editor).map(item => [item.key, item]));
  const fromDefault = (key: string, item: Omit<NotionSlashItem, 'onItemClick'>): NotionSlashItem | null => {
    const base = defaults.get(key as never);
    return base ? { ...item, onItemClick: base.onItemClick } : null;
  };

  const basic: (NotionSlashItem | null)[] = [
    {
      id: 'text', title: 'Text', group: 'Basic blocks', tile: Type, aliases: ['text', 'plain', 'paragraph', 'p'],
      onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'paragraph' }),
    },
    {
      id: 'page', title: 'Page', group: 'Basic blocks', tile: FileText, aliases: ['page', 'subpage', 'new page'],
      onItemClick: () => {
        const pageId = options.createSubpage();
        if (!pageId) return;
        insertOrUpdateBlockForSlashMenu(editor, { type: 'page', props: { pageId } });
        // Notion opens a new sub-page straight away.
        options.openPage(pageId);
      },
    },
    fromDefault('check_list', { id: 'todo', title: 'To-do list', group: 'Basic blocks', tile: ListTodo, badge: '[]', aliases: ['todo', 'to-do', 'checkbox', 'task', 'check'] }),
    fromDefault('heading', { id: 'h1', title: 'Heading 1', group: 'Basic blocks', tile: Heading1, badge: '#', aliases: ['h1', '#', 'heading', 'heading1', 'title'] }),
    fromDefault('heading_2', { id: 'h2', title: 'Heading 2', group: 'Basic blocks', tile: Heading2, badge: '##', aliases: ['h2', '##', 'heading2', 'subheading'] }),
    fromDefault('heading_3', { id: 'h3', title: 'Heading 3', group: 'Basic blocks', tile: Heading3, badge: '###', aliases: ['h3', '###', 'heading3'] }),
    fromDefault('table', { id: 'table', title: 'Table', group: 'Basic blocks', tile: Table, aliases: ['table', 'grid'] }),
    fromDefault('bullet_list', { id: 'bullet', title: 'Bulleted list', group: 'Basic blocks', tile: List, badge: '-', aliases: ['bullet', 'bulleted', 'list', 'ul', '-'] }),
    fromDefault('numbered_list', { id: 'numbered', title: 'Numbered list', group: 'Basic blocks', tile: ListOrdered, badge: '1.', aliases: ['num', 'numbered', 'ordered', 'list', 'ol', '1.'] }),
    fromDefault('toggle_list', { id: 'toggle', title: 'Toggle list', group: 'Basic blocks', tile: ChevronRight, badge: '>', aliases: ['toggle', 'collapse', 'dropdown', '>'] }),
    fromDefault('quote', { id: 'quote', title: 'Quote', group: 'Basic blocks', tile: Quote, badge: '"', aliases: ['quote', 'blockquote', 'citation', '"'] }),
    fromDefault('divider', { id: 'divider', title: 'Divider', group: 'Basic blocks', tile: Minus, badge: '---', aliases: ['div', 'divider', 'line', 'separator', 'hr', '---'] }),
    {
      id: 'link', title: 'Link to page', group: 'Basic blocks', tile: FileSymlink, aliases: ['link', 'link to page', 'mention'],
      onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'page', props: { pageId: '' } }),
    },
    {
      id: 'callout', title: 'Callout', group: 'Basic blocks', tile: Lightbulb, aliases: ['callout', 'note', 'tip', 'warning', 'info'],
      onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'callout' }),
    },
    fromDefault('toggle_heading', { id: 'th1', title: 'Toggle heading 1', group: 'Basic blocks', tile: Heading1, aliases: ['toggle heading', 'th1', 'toggle h1'] }),
    fromDefault('toggle_heading_2', { id: 'th2', title: 'Toggle heading 2', group: 'Basic blocks', tile: Heading2, aliases: ['toggle heading', 'th2', 'toggle h2'] }),
    fromDefault('toggle_heading_3', { id: 'th3', title: 'Toggle heading 3', group: 'Basic blocks', tile: Heading3, aliases: ['toggle heading', 'th3', 'toggle h3'] }),
  ];

  const media: (NotionSlashItem | null)[] = [
    fromDefault('image', { id: 'image', title: 'Image', group: 'Media', tile: Image, aliases: ['image', 'img', 'picture', 'photo'] }),
    fromDefault('video', { id: 'video', title: 'Video', group: 'Media', tile: Video, aliases: ['video', 'youtube', 'movie'] }),
    fromDefault('audio', { id: 'audio', title: 'Audio', group: 'Media', tile: Music, aliases: ['audio', 'sound', 'music', 'recording'] }),
    fromDefault('code_block', { id: 'code', title: 'Code', group: 'Media', tile: Code, badge: '```', aliases: ['code', 'snippet', 'pre', '```'] }),
    fromDefault('file', { id: 'file', title: 'File', group: 'Media', tile: Paperclip, aliases: ['file', 'upload', 'attachment', 'pdf'] }),
  ];

  const inline: (NotionSlashItem | null)[] = [
    fromDefault('emoji', { id: 'emoji', title: 'Emoji', group: 'Inline', tile: Smile, aliases: ['emoji', 'emoticon', 'smiley'] }),
  ];

  const items = [...basic, ...media, ...inline].filter((i): i is NotionSlashItem => i !== null);

  if (query.trim()) {
    items.push(
      {
        id: 'duplicate', title: 'Duplicate', group: 'Actions', tile: Copy, aliases: ['duplicate', 'copy'],
        onItemClick: () => {
          const block = currentBlock(editor);
          const { id: _id, ...copy } = block;
          editor.insertBlocks([copy as never], block, 'after');
        },
      },
      {
        id: 'delete', title: 'Delete', group: 'Actions', tile: Trash2, aliases: ['delete', 'remove'],
        onItemClick: () => editor.removeBlocks([currentBlock(editor)]),
      }
    );
    for (const color of NOTION_COLORS) {
      items.push({
        id: `color-${color}`, title: color === 'default' ? 'Default' : colorLabel(color), group: 'Color',
        aliases: [color, 'color', 'text color'], colorSwatch: { color, background: false },
        onItemClick: () => {
          const block = currentBlock(editor);
          editor.updateBlock(block, { props: { textColor: color, backgroundColor: 'default' } } as never);
        },
      });
    }
    for (const color of NOTION_COLORS.filter(c => c !== 'default')) {
      items.push({
        id: `bg-${color}`, title: `${colorLabel(color)} background`, group: 'Background color',
        aliases: [`${color} background`, `${color}background`, 'background', 'highlight'], colorSwatch: { color, background: true },
        onItemClick: () => {
          const block = currentBlock(editor);
          editor.updateBlock(block, { props: { backgroundColor: color, textColor: 'default' } } as never);
        },
      });
    }
  }

  return filterSuggestionItems(items, query) as NotionSlashItem[];
}
