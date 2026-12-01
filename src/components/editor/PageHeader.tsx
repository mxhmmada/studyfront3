import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImageIcon, Smile } from 'lucide-react';
import { toast } from 'sonner';
import { Page } from '@/types/models';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { uploadPageImage, useImageSrc } from '@/utils/imageStorage';
import { cn } from '@/lib/utils';
import { IconPicker } from './IconPicker';
import { randomEmoji } from './emoji';
import { GALLERY_COVERS, GALLERY_PREFIX, galleryCover, randomGalleryCover } from './covers';

interface PageHeaderProps {
  page: Page;
  onUpdatePage: (page: Page) => void;
  /** Moves the cursor from the title into the first block. */
  onLeaveTitle: () => void;
  /** Class that sets the content column width (same as the editor's). */
  columnClassName: string;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function CoverPicker({ onPick, onRemove, onClose }: { onPick: (banner: string) => void; onRemove: () => void; onClose: () => void }) {
  const [tab, setTab] = useState<'gallery' | 'upload' | 'link'>('gallery');
  const [link, setLink] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const tabs: { id: typeof tab; label: string }[] = [
    { id: 'gallery', label: 'Gallery' },
    { id: 'upload', label: 'Upload' },
    { id: 'link', label: 'Link' },
  ];

  const upload = async (file: File) => {
    setUploading(true);
    try {
      onPick(await uploadPageImage(file));
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to upload image. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="w-[540px] max-w-[calc(100vw-24px)]">
      <div className="flex items-center justify-between px-2 border-b border-[hsl(var(--notion-divider))]">
        <div className="flex">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'relative px-2 py-2 text-sm',
                tab === t.id ? 'text-foreground font-medium' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
              {tab === t.id && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded bg-foreground" />}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            onRemove();
            onClose();
          }}
          className="px-2 h-7 rounded-md text-sm text-muted-foreground hover:bg-[hsl(var(--notion-hover))]"
        >
          Remove
        </button>
      </div>

      {tab === 'gallery' && (
        <div className="p-3 max-h-[340px] overflow-y-auto custom-scrollbar">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Color &amp; gradient</p>
          <div className="grid grid-cols-4 gap-2">
            {GALLERY_COVERS.map(c => (
              <button
                key={c.id}
                title={c.label}
                aria-label={c.label}
                onClick={() => {
                  onPick(GALLERY_PREFIX + c.id);
                  onClose();
                }}
                className="h-16 rounded hover:opacity-85 transition-opacity"
                style={{ background: c.css }}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'upload' && (
        <div className="p-4 flex flex-col items-center gap-2">
          <button
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="w-full max-w-[320px] h-8 rounded-md border border-border text-sm hover:bg-[hsl(var(--notion-hover))] disabled:opacity-60"
          >
            {uploading ? 'Uploading…' : 'Upload file'}
          </button>
          <p className="text-xs text-muted-foreground">Images wider than 1500 pixels work best.</p>
          <p className="text-xs text-muted-foreground">The maximum size per file is 5 MB.</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) upload(file);
            }}
          />
        </div>
      )}

      {tab === 'link' && (
        <form
          className="p-4 flex flex-col items-center gap-2"
          onSubmit={e => {
            e.preventDefault();
            const url = link.trim();
            if (!/^https?:\/\//i.test(url)) {
              toast.error('Please paste a link that starts with http:// or https://');
              return;
            }
            onPick(url);
            onClose();
          }}
        >
          <input
            autoFocus
            value={link}
            onChange={e => setLink(e.target.value)}
            placeholder="Paste an image link…"
            className="w-full max-w-[400px] h-8 px-2 rounded-md bg-[hsl(var(--notion-hover))] border border-[hsl(var(--notion-divider))] text-sm outline-none focus:border-ring/50"
          />
          <button type="submit" className="h-8 px-4 rounded-md bg-[#2383e2] text-white text-sm font-medium hover:bg-[#0077d4]">
            Submit
          </button>
          <p className="text-xs text-muted-foreground">Works with any image from the web.</p>
        </form>
      )}
    </div>
  );
}

function Cover({ page, onUpdatePage }: { page: Page; onUpdatePage: (page: Page) => void }) {
  const gallery = galleryCover(page.banner);
  const imageSrc = useImageSrc(gallery ? null : page.banner);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [repositioning, setRepositioning] = useState(false);
  // Stored like the previous editor: -50..50 around the centre.
  const [offset, setOffset] = useState(page.bannerOffsetY ?? 0);
  const coverRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!repositioning) setOffset(page.bannerOffsetY ?? 0);
  }, [page.bannerOffsetY, repositioning]);

  const startDrag = (e: React.MouseEvent) => {
    if (!repositioning || !coverRef.current || !imgRef.current) return;
    e.preventDefault();
    const cover = coverRef.current.getBoundingClientRect();
    const img = imgRef.current;
    const renderedHeight = img.naturalWidth ? (cover.width * img.naturalHeight) / img.naturalWidth : cover.height;
    const overflow = Math.max(1, renderedHeight - cover.height);
    const startY = e.clientY;
    const startOffset = offset;
    const move = (ev: MouseEvent) => {
      const percentDelta = ((ev.clientY - startY) / overflow) * 100;
      setOffset(clamp(startOffset - percentDelta, -50, 50));
    };
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  };

  const button = 'h-7 px-2 text-xs text-[hsl(var(--foreground)/0.7)] hover:bg-[hsl(var(--notion-hover))] transition-colors';

  return (
    <div ref={coverRef} className="group/cover relative w-full h-[30vh] min-h-[160px] max-h-[360px] select-none overflow-hidden">
      {gallery ? (
        <div className="absolute inset-0" style={{ background: gallery.css }} />
      ) : (
        imageSrc && (
          <img
            ref={imgRef}
            src={imageSrc}
            alt=""
            draggable={false}
            onMouseDown={startDrag}
            className={cn('absolute inset-0 w-full h-full object-cover', repositioning && 'cursor-move')}
            style={{ objectPosition: `center ${50 + offset}%` }}
          />
        )
      )}

      {repositioning && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none px-3 py-1.5 rounded bg-black/40 text-white text-sm">
          Drag image to reposition
        </div>
      )}

      <div
        className={cn(
          'absolute bottom-3 right-3 md:right-[max(12px,calc((100%-900px)/2+96px))] flex rounded-md overflow-hidden bg-background/95 shadow-[0_0_0_1px_hsl(var(--border)),0_2px_4px_rgb(15_15_15/0.1)] transition-opacity',
          repositioning || pickerOpen ? 'opacity-100' : 'opacity-0 group-hover/cover:opacity-100'
        )}
      >
        {repositioning ? (
          <>
            <button
              className={button}
              onClick={() => {
                onUpdatePage({ ...page, bannerOffsetY: offset });
                setRepositioning(false);
              }}
            >
              Save position
            </button>
            <span className="w-px bg-border" />
            <button
              className={button}
              onClick={() => {
                setOffset(page.bannerOffsetY ?? 0);
                setRepositioning(false);
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <button className={button}>Change cover</button>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-auto" align="end" sideOffset={6}>
                <CoverPicker
                  onPick={banner => onUpdatePage({ ...page, banner, bannerOffsetY: 0 })}
                  onRemove={() => onUpdatePage({ ...page, banner: null, bannerOffsetY: 0 })}
                  onClose={() => setPickerOpen(false)}
                />
              </PopoverContent>
            </Popover>
            {!gallery && (
              <>
                <span className="w-px bg-border" />
                <button className={button} onClick={() => setRepositioning(true)}>
                  Reposition
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Notion's page header: cover, icon, hover controls and the title. */
export function PageHeader({ page, onUpdatePage, onLeaveTitle, columnClassName }: PageHeaderProps) {
  const [iconOpen, setIconOpen] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const hasCover = !!page.banner;
  const hasIcon = !!page.icon;

  // Grow the title box with its text, like Notion's multi-line titles.
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [page.title, columnClassName]);

  // A brand-new page starts with the cursor in the title.
  useEffect(() => {
    if (!page.title && titleRef.current && page.blocks.length <= 1) titleRef.current.focus();
    // Only when switching pages.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  const control =
    'flex items-center gap-1.5 h-7 px-1.5 rounded-md text-sm text-[hsl(var(--foreground)/0.45)] hover:bg-[hsl(var(--notion-hover))] transition-colors';

  return (
    <div className="group/header">
      {hasCover && <Cover page={page} onUpdatePage={onUpdatePage} />}

      <div className={cn(columnClassName, hasCover ? 'pt-0' : 'pt-20')}>
        {hasIcon && (
          <Popover open={iconOpen} onOpenChange={setIconOpen}>
            <PopoverTrigger asChild>
              <button
                aria-label="Change icon"
                className={cn(
                  'relative z-[1] flex items-center justify-center w-[78px] h-[78px] rounded-md leading-none hover:bg-[hsl(var(--notion-hover))] transition-colors',
                  hasCover && '-mt-[42px]'
                )}
              >
                <span className="text-[63px] leading-none">{page.icon}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-auto" align="start" sideOffset={6}>
              <IconPicker
                onSelect={icon => {
                  onUpdatePage({ ...page, icon });
                  setIconOpen(false);
                }}
                onRemove={() => {
                  onUpdatePage({ ...page, icon: '' });
                  setIconOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>
        )}

        {/* "Add icon" / "Add cover" appear when you hover over the header */}
        <div
          className={cn(
            'flex items-center gap-1 h-7 -ml-1.5 opacity-0 group-hover/header:opacity-100 focus-within:opacity-100 transition-opacity',
            hasIcon ? 'mt-2.5' : hasCover ? 'mt-6' : 'mt-0'
          )}
        >
          {!hasIcon && (
            <button className={control} onClick={async () => onUpdatePage({ ...page, icon: await randomEmoji() })}>
              <Smile className="w-3.5 h-3.5" />
              Add icon
            </button>
          )}
          {!hasCover && (
            <button className={control} onClick={() => onUpdatePage({ ...page, banner: randomGalleryCover(), bannerOffsetY: 0 })}>
              <ImageIcon className="w-3.5 h-3.5" />
              Add cover
            </button>
          )}
        </div>

        <textarea
          ref={titleRef}
          value={page.title}
          rows={1}
          placeholder="Untitled"
          aria-label="Page title"
          onChange={e => onUpdatePage({ ...page, title: e.target.value.replace(/\n/g, ' ') })}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            const el = e.currentTarget;
            const atEnd = el.selectionStart === el.value.length && el.selectionEnd === el.value.length;
            if (e.key === 'Enter' || (e.key === 'ArrowDown' && atEnd)) {
              e.preventDefault();
              onLeaveTitle();
            }
          }}
          className="block w-full resize-none overflow-hidden bg-transparent outline-none border-none px-[2px] py-[3px] mt-1 mb-1 text-[40px] font-bold leading-[1.2] tracking-[-0.01em] text-foreground placeholder:text-[hsl(var(--foreground)/0.15)]"
          style={{ fontFamily: 'var(--notion-font)' }}
        />
      </div>
    </div>
  );
}
