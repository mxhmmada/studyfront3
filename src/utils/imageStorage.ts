import { useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/integrations/supabase/client';

export const PAGE_IMAGES_BUCKET = 'page-images';

/** Prefix used in page data to mark an image stored in Supabase Storage. */
export const STORAGE_REF_PREFIX = 'storage://page-images/';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB, matches the bucket limit
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

export function isStorageRef(value: string | null | undefined): value is string {
  return !!value && value.startsWith(STORAGE_REF_PREFIX);
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return `Unsupported image type "${file.type || 'unknown'}". Allowed: JPEG, PNG, GIF, WebP.`;
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `Image is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is 5MB.`;
  }
  return null;
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/**
 * Uploads an image to the user's folder in Supabase Storage and returns a
 * short reference to store in the page (instead of the whole image).
 * Throws an Error with a user-facing message on failure.
 */
export async function uploadPageImage(file: File): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('You need to be signed in to upload images.');

  const path = `${user.id}/${uuidv4()}.${EXTENSIONS[file.type] || 'img'}`;
  const { error } = await supabase.storage
    .from(PAGE_IMAGES_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) throw new Error('Unable to upload image. Please try again.');
  return `${STORAGE_REF_PREFIX}${path}`;
}

export async function resolveImageUrl(ref: string): Promise<string | null> {
  const cached = signedUrlCache.get(ref);
  // Refresh a few minutes before the URL actually expires.
  if (cached && cached.expiresAt - 5 * 60 * 1000 > Date.now()) return cached.url;

  const path = ref.slice(STORAGE_REF_PREFIX.length);
  const { data, error } = await supabase.storage
    .from(PAGE_IMAGES_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) return null;

  signedUrlCache.set(ref, { url: data.signedUrl, expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000 });
  return data.signedUrl;
}

/**
 * Turns a stored image value into something an <img> can show. Storage
 * references become signed URLs; plain URLs (and older inline images) are
 * returned unchanged.
 */
export function useImageSrc(value: string | null | undefined): string | null {
  const [resolved, setResolved] = useState<string | null>(() => {
    if (!value) return null;
    if (!isStorageRef(value)) return value;
    return signedUrlCache.get(value)?.url ?? null;
  });

  useEffect(() => {
    if (!value) {
      setResolved(null);
      return;
    }
    if (!isStorageRef(value)) {
      setResolved(value);
      return;
    }
    let cancelled = false;
    resolveImageUrl(value).then(url => {
      if (!cancelled) setResolved(url);
    });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return resolved;
}
