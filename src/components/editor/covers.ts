/**
 * Cover gallery. Like Notion's "Color & gradient" section: solid colours and
 * gradients, stored on the page as "gallery:<id>" (uploaded images and links
 * are stored as image references instead).
 */
export interface GalleryCover {
  id: string;
  label: string;
  css: string;
}

export const GALLERY_PREFIX = 'gallery:';

export const GALLERY_COVERS: GalleryCover[] = [
  { id: 'solid-red', label: 'Red', css: '#e16259' },
  { id: 'solid-yellow', label: 'Yellow', css: '#ffb110' },
  { id: 'solid-blue', label: 'Blue', css: '#0b6e99' },
  { id: 'solid-beige', label: 'Beige', css: '#ecdcc2' },
  { id: 'gradient-1', label: 'Sunrise', css: 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)' },
  { id: 'gradient-2', label: 'Lagoon', css: 'linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)' },
  { id: 'gradient-3', label: 'Lavender', css: 'linear-gradient(135deg, #cfd9df 0%, #e2ebf0 40%, #c3b4f0 100%)' },
  { id: 'gradient-4', label: 'Sage', css: 'linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)' },
  { id: 'gradient-5', label: 'Dusk', css: 'linear-gradient(160deg, #2b5876 0%, #4e4376 100%)' },
  { id: 'gradient-6', label: 'Peach', css: 'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)' },
  { id: 'gradient-7', label: 'Ocean', css: 'linear-gradient(120deg, #89f7fe 0%, #66a6ff 100%)' },
  { id: 'gradient-8', label: 'Rose', css: 'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)' },
];

export function galleryCover(banner: string | null | undefined): GalleryCover | null {
  if (!banner || !banner.startsWith(GALLERY_PREFIX)) return null;
  return GALLERY_COVERS.find(c => c.id === banner.slice(GALLERY_PREFIX.length)) ?? null;
}

export function randomGalleryCover(): string {
  const cover = GALLERY_COVERS[Math.floor(Math.random() * GALLERY_COVERS.length)];
  return GALLERY_PREFIX + cover.id;
}
