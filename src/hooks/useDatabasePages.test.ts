import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

// A tiny stand-in for the Supabase client that records what the hook sends.
const calls: { op: string; payload?: unknown; filter?: [string, unknown] }[] = [];
let rows: Record<string, unknown>[] = [];

vi.mock('@/integrations/supabase/client', () => {
  const builder = (op: string, payload?: unknown) => {
    const result = { data: op === 'select' ? rows : null, error: null };
    const chain = {
      eq(col: string, val: unknown) {
        if (op !== 'select') calls.push({ op, payload, filter: [col, val] });
        return chain;
      },
      in(col: string, val: unknown) {
        calls.push({ op, payload, filter: [col, val] });
        return chain;
      },
      then(resolve: (r: typeof result) => unknown) {
        return Promise.resolve(result).then(resolve);
      },
    };
    return chain;
  };
  return {
    supabase: {
      from: () => ({
        select: () => builder('select'),
        update: (payload: unknown) => builder('update', payload),
        insert: (payload: unknown) => builder('insert', payload),
        delete: () => builder('delete'),
      }),
    },
  };
});

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

import { useDatabasePages } from './useDatabasePages';
import { hasPageLink } from '@/lib/blocks';

function row(id: string, opts: { deleted?: boolean; parent?: string | null; originalParent?: string | null; blocks?: unknown[] } = {}) {
  return {
    id,
    user_id: 'u1',
    workspace_id: 'w1',
    title: id,
    icon: null,
    banner: null,
    banner_offset_y: 0,
    parent_id: opts.parent ?? null,
    original_parent_id: opts.originalParent ?? null,
    blocks: opts.blocks ?? [],
    is_deleted: opts.deleted ?? false,
    deleted_at: opts.deleted ? new Date().toISOString() : null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

describe('useDatabasePages trash handling', () => {
  beforeEach(() => {
    calls.length = 0;
    localStorage.clear();
    // Parent P is active; A (a subpage of P) and B (a subpage of A) were deleted together.
    rows = [
      row('P'),
      row('A', { deleted: true, originalParent: 'P' }),
      row('B', { deleted: true, originalParent: 'A', blocks: [] }),
    ];
  });

  it('restores a page together with its trashed subpages and relinks it in its parent', async () => {
    const { result } = renderHook(() => useDatabasePages('u1', 'w1'));
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    expect(result.current.trashedPages.map(p => p.id).sort()).toEqual(['A', 'B']);

    let restored = 0;
    act(() => {
      restored = result.current.restorePage('A');
    });

    expect(restored).toBe(2);
    expect(result.current.trashedPages).toHaveLength(0);
    const ids = result.current.pages.map(p => p.id).sort();
    expect(ids).toEqual(['A', 'B', 'P']);
    expect(result.current.pages.find(p => p.id === 'A')?.parentId).toBe('P');
    expect(result.current.pages.find(p => p.id === 'B')?.parentId).toBe('A');
    const parent = result.current.pages.find(p => p.id === 'P')!;
    expect(hasPageLink(parent.blocks, 'A')).toBe(true);
  });

  it('permanently deletes a page together with its trashed subpages', async () => {
    const { result } = renderHook(() => useDatabasePages('u1', 'w1'));
    await waitFor(() => expect(result.current.isLoaded).toBe(true));

    act(() => {
      result.current.permanentlyDeletePage('A');
    });

    expect(result.current.trashedPages).toHaveLength(0);
    const del = calls.find(c => c.op === 'delete');
    expect(del?.filter?.[0]).toBe('id');
    expect((del?.filter?.[1] as string[]).sort()).toEqual(['A', 'B']);
  });
});
