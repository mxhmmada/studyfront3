import { useState, useCallback, useEffect, useRef } from 'react';
import { Tab, TabType, SidebarSection, NotesSubSection, MainView, createTab } from '@/types/tabs';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export function useTabs(userId: string | undefined, defaultWorkspaceId: string | null, defaultLabel: string) {
  const [tabs, setTabs] = useState<Tab[]>(() => [
    createTab(defaultWorkspaceId, 'New Tab', { type: 'section', icon: '' }),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(tabs[0]?.id);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<NodeJS.Timeout | null>(null);

  const activeTab = tabs.find(t => t.id === activeTabId) || tabs[0];

  // Load tabs from the database whenever the signed-in user changes. The tabs
  // are reset first so one account's tabs (and page titles) never carry over
  // to the next account that signs in on the same browser.
  const [saveEnabled, setSaveEnabled] = useState(false);

  useEffect(() => {
    const freshTab = createTab(null, 'New Tab', { type: 'section', icon: '' });
    setTabs([freshTab]);
    setActiveTabId(freshTab.id);
    setLoaded(false);
    setSaveEnabled(false);
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }

    if (!userId) return;

    let cancelled = false;
    const loadTabs = async () => {
      const { data, error } = await supabase
        .from('user_tabs')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (cancelled) return;

      if (!error && data && Array.isArray(data.tabs) && data.tabs.length > 0) {
        const loadedTabs = data.tabs as unknown as Tab[];
        setTabs(loadedTabs);
        if (data.active_tab_id && loadedTabs.some(t => t.id === data.active_tab_id)) {
          setActiveTabId(data.active_tab_id);
        } else {
          setActiveTabId(loadedTabs[0].id);
        }
      }
      // If loading failed, keep working with a fresh tab but don't save it,
      // or it would overwrite the user's saved tabs.
      setSaveEnabled(!error);
      setLoaded(true);
    };

    loadTabs();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Save tabs to database (debounced)
  const saveTabsToDb = useCallback((newTabs: Tab[], newActiveTabId: string) => {
    if (!userId) return;
    
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await supabase
        .from('user_tabs')
        .upsert({
          user_id: userId,
          tabs: newTabs as unknown as Json,
          active_tab_id: newActiveTabId,
        }, { onConflict: 'user_id' });
    }, 800);
  }, [userId]);

  // Auto-save whenever tabs or activeTabId change
  useEffect(() => {
    if (!loaded || !saveEnabled || !userId) return;
    saveTabsToDb(tabs, activeTabId);
  }, [tabs, activeTabId, loaded, saveEnabled, userId, saveTabsToDb]);

  const addTab = useCallback((workspaceId: string | null, label: string, opts?: { type?: TabType; icon?: string; selectedPageId?: string | null; section?: SidebarSection; subSection?: NotesSubSection }) => {
    const newTab = createTab(workspaceId, label, opts);
    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    return newTab;
  }, []);

  const closeTab = useCallback((tabId: string) => {
    setTabs(prev => {
      if (prev.length <= 1) return prev;
      const next = prev.filter(t => t.id !== tabId);
      if (activeTabId === tabId) {
        setActiveTabId(next[next.length - 1].id);
      }
      return next;
    });
  }, [activeTabId]);

  const updateTab = useCallback((tabId: string, updates: Partial<Tab>) => {
    setTabs(prev => prev.map(t => t.id === tabId ? { ...t, ...updates } : t));
  }, []);

  const switchTab = useCallback((tabId: string) => {
    setActiveTabId(tabId);
  }, []);

  const reorderTabs = useCallback((fromIndex: number, toIndex: number) => {
    setTabs(prev => {
      const result = [...prev];
      const [moved] = result.splice(fromIndex, 1);
      result.splice(toIndex, 0, moved);
      return result;
    });
  }, []);

  // Load a page into the currently active tab (replaces its content)
  const loadPageInActiveTab = useCallback((workspaceId: string | null, pageId: string, pageTitle: string, pageIcon: string) => {
    updateTab(activeTabId, {
      type: 'page',
      workspaceId,
      selectedPageId: pageId,
      label: pageTitle || 'Untitled',
      icon: pageIcon || '',
      section: 'notes',
      mainView: 'content',
    });
  }, [activeTabId, updateTab]);

  // Open AI as a tab (reuses existing AI tab or creates new)
  const openAITab = useCallback((workspaceId: string | null) => {
    const existing = tabs.find(t => t.type === 'ai');
    if (existing) {
      setActiveTabId(existing.id);
      return existing;
    }
    return addTab(workspaceId, 'StudyFront AI', {
      type: 'ai',
      icon: '✨',
      section: 'ai',
    });
  }, [tabs, addTab]);

  // Open the Practice or Exams page (reuses its tab if one is already open)
  const openSectionTab = useCallback((workspaceId: string | null, subSection: 'practice' | 'exams') => {
    const existing = tabs.find(t => t.type === 'section' && t.subSection === subSection);
    if (existing) {
      setActiveTabId(existing.id);
      return existing;
    }
    return addTab(workspaceId, subSection === 'practice' ? 'Practice questions' : 'Exams', {
      type: 'section',
      icon: '',
      subSection,
    });
  }, [tabs, addTab]);

  // Convenience setters for active tab
  const setSection = useCallback((section: SidebarSection) => {
    updateTab(activeTabId, { section, mainView: 'content' });
  }, [activeTabId, updateTab]);

  const setSubSection = useCallback((subSection: NotesSubSection) => {
    updateTab(activeTabId, { subSection, mainView: 'content' });
  }, [activeTabId, updateTab]);

  const setMainView = useCallback((mainView: MainView) => {
    updateTab(activeTabId, { mainView });
  }, [activeTabId, updateTab]);

  const setSelectedPageId = useCallback((pageId: string | null) => {
    updateTab(activeTabId, { selectedPageId: pageId });
  }, [activeTabId, updateTab]);

  const setWorkspaceId = useCallback((workspaceId: string) => {
    updateTab(activeTabId, { 
      workspaceId, 
      mainView: 'content', 
      subSection: 'overview',
      selectedPageId: null,
    });
  }, [activeTabId, updateTab]);

  const updateTabLabel = useCallback((tabId: string, label: string) => {
    updateTab(tabId, { label });
  }, [updateTab]);

  return {
    tabs,
    activeTab,
    activeTabId,
    tabsLoaded: loaded,
    addTab,
    closeTab,
    updateTab,
    switchTab,
    reorderTabs,
    loadPageInActiveTab,
    openAITab,
    openSectionTab,
    setSection,
    setSubSection,
    setMainView,
    setSelectedPageId,
    setWorkspaceId,
    updateTabLabel,
  };
}
