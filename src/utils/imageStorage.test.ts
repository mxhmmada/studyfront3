import { describe, it, expect } from 'vitest';
import { isStorageRef, validateImageFile, STORAGE_REF_PREFIX, MAX_IMAGE_SIZE_BYTES } from './imageStorage';

function fakeFile(type: string, size: number): File {
  const file = new File(['x'], 'image', { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('imageStorage', () => {
  it('recognises stored image references', () => {
    expect(isStorageRef(`${STORAGE_REF_PREFIX}user/abc.png`)).toBe(true);
    expect(isStorageRef('https://example.com/a.png')).toBe(false);
    expect(isStorageRef('data:image/png;base64,AAAA')).toBe(false);
    expect(isStorageRef(null)).toBe(false);
  });

  it('accepts supported images within the size limit', () => {
    expect(validateImageFile(fakeFile('image/png', 1024))).toBeNull();
    expect(validateImageFile(fakeFile('image/webp', MAX_IMAGE_SIZE_BYTES))).toBeNull();
  });

  it('rejects unsupported types and oversized files', () => {
    expect(validateImageFile(fakeFile('image/svg+xml', 1024))).toMatch(/Unsupported/);
    expect(validateImageFile(fakeFile('application/pdf', 1024))).toMatch(/Unsupported/);
    expect(validateImageFile(fakeFile('image/png', MAX_IMAGE_SIZE_BYTES + 1))).toMatch(/too large/);
  });
});
