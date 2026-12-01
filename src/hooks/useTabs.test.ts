import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';

const saved: Record<string, { tabs: unknown[]; active_tab_id: string } | null> = {};
let failLoad = false;
const upserts: unknown[] = [];

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: (_col: string, userId: string) => ({
          maybeSingle: async () =>
            failLoad ? { data: null, error: { message: 'offline' } } : { data: saved[userId] ?? null, error: null },
        }),
      }),
      upsert: async (payload: unknown) => {
        upserts.push(payload);
        return { error: null };
      },
    }),
  },
}));

import { useTabs } from './useTabs';

describe('useTabs', () => {
  it("does not carry one user's tabs over to the next user", async () => {
    saved.alice = {
      tabs: [{ id: 't1', type: 'page', workspaceId: 'w', section: 'notes', subSection: 'overview', mainView: 'content', selectedPageId: 'p1', label: "Alice's secret page", icon: '' }],
      active_tab_id: 't1',
    };
    saved.bob = null;

    const { result, rerender } = renderHook(({ userId }) => useTabs(userId, null, 'Notes'), {
      initialProps: { userId: 'alice' as string | undefined },
    });
    await waitFor(() => expect(result.current.tabsLoaded).toBe(true));
    expect(result.current.tabs[0].label).toBe("Alice's secret page");

    rerender({ userId: undefined });
    rerender({ userId: 'bob' });
    await waitFor(() => expect(result.current.tabsLoaded).toBe(true));
    expect(result.current.tabs.map(t => t.label)).not.toContain("Alice's secret page");
  });

  it("doesn't overwrite saved tabs when loading them failed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    failLoad = true;
    upserts.length = 0;
    const { result } = renderHook(() => useTabs('carol', null, 'Notes'));
    await waitFor(() => expect(result.current.tabsLoaded).toBe(true));
    act(() => {
      result.current.addTab(null, 'Another tab');
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(upserts).toHaveLength(0);
    failLoad = false;
    vi.useRealTimers();
  });
});
