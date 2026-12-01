import type { FrimousseEmojiData } from '@blocknote/core/emoji-data';

let emojiDataPromise: Promise<FrimousseEmojiData> | null = null;
export function loadEmojiData() {
  if (!emojiDataPromise) {
    emojiDataPromise = import('@blocknote/core/emoji-data').then(m => m.loadFrimousseData('en'));
  }
  return emojiDataPromise;
}

// Shown straight away and used by "Random" before the full set has loaded.
export const QUICK_EMOJIS = ['📄', '📝', '📚', '📖', '🧠', '🧪', '🧬', '📐', '🌍', '🎨', '💡', '🎯', '🗂️', '📌', '✏️', '🔬', '🎵', '💻', '📊', '🏛️'];

const RECENT_KEY = 'sf-recent-emojis';

export function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((e): e is string => typeof e === 'string').slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function pushRecent(emoji: string) {
  try {
    const next = [emoji, ...readRecent().filter(e => e !== emoji)].slice(0, 20);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable
  }
}

export async function randomEmoji(): Promise<string> {
  try {
    const data = await loadEmojiData();
    // Flags and symbols make poor page icons; pick from the friendlier categories.
    const pool = data.emojis.filter(e => e.category <= 6 && !e.countryFlag);
    return pool[Math.floor(Math.random() * pool.length)].emoji;
  } catch {
    return QUICK_EMOJIS[Math.floor(Math.random() * QUICK_EMOJIS.length)];
  }
}
