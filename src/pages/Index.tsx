import { useEffect, useRef, useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { PageEditor } from '@/components/PageEditor';
import { EmptyState } from '@/components/EmptyState';
import { SearchModal } from '@/components/SearchModal';
import { SettingsModal } from '@/components/SettingsModal';
import { NotesPage } from '@/components/NotesPage';
import { StudyfrontAI } from '@/components/StudyfrontAI';
import { TrashPage } from '@/components/TrashPage';
import { SectionPlaceholder } from '@/components/SectionPlaceholder';
import { TabBar } from '@/components/TabBar';
import { Auth, SetNewPassword } from '@/components/Auth';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useDatabasePages } from '@/hooks/useDatabasePages';
import { useTabs } from '@/hooks/useTabs';
import { useTheme } from '@/hooks/useTheme';
import { SidebarTab } from '@/types/tabs';
import { Page } from '@/types/models';
import { v4 as uuidv4 } from 'uuid';
import { appendPageLink, removePageLinks } from '@/lib/blocks';
import { toast } from 'sonner';

const Index = () => {
  const {
    user,
    profile,
    loading: authLoading,
    signIn,
    signUp,
    signOut,
    requestPasswordReset,
    updatePassword,
    passwordRecovery,
    isAuthenticated,
  } = useAuth();
  const { isDarkMode, toggleDarkMode } = useTheme();

  const {
    workspaces,
    currentWorkspace,
    currentWorkspaceId,
    loading: workspacesLoading,
    addWorkspace,
    selectWorkspace,
  } = useWorkspaces(user?.id);

  const {
    tabs,
    activeTab,
    activeTabId,
    tabsLoaded,
    addTab,
    closeTab,
    switchTab,
    reorderTabs,
    loadPageInActiveTab,
    openAITab,
    openSectionTab,
    setMainView,
    setSelectedPageId,
    setWorkspaceId,
    updateTab,
    updateTabLabel,
  } = useTabs(user?.id, currentWorkspaceId, currentWorkspace?.name || 'Notes');

  // Sync tab workspace when workspace changes externally. This deliberately
  // runs only when the selected workspace changes, not when the user switches
  // to a tab from another workspace (that tab keeps its own workspace).
  useEffect(() => {
    if (currentWorkspaceId && activeTab.workspaceId !== currentWorkspaceId) {
      setWorkspaceId(currentWorkspaceId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspaceId]);

  // Remove: Do NOT set tab label to workspace name — tabs are named after their content

  // Use the active tab's workspace for pages
  const effectiveWorkspaceId = activeTab.workspaceId || currentWorkspaceId;

  const {
    pages,
    trashedPages,
    selectedPage,
    selectedPageId,
    isLoaded,
    isLoadingPages,
    addPage,
    updatePage,
    deletePage,
    restorePage,
    permanentlyDeletePage,
    movePage,
    selectPage,
  } = useDatabasePages(user?.id, effectiveWorkspaceId);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>(() => {
    try {
      const saved = localStorage.getItem('sf-sidebar-tab');
      if (saved === 'notes' || saved === 'practice' || saved === 'exams' || saved === 'ai') return saved;
    } catch {
      // storage unavailable
    }
    return 'notes';
  });

  useEffect(() => {
    try {
      localStorage.setItem('sf-sidebar-tab', sidebarTab);
    } catch {
      // storage unavailable
    }
  }, [sidebarTab]);

  // Keep the sidebar on the section that matches what's open in the main area.
  useEffect(() => {
    if (activeTab.type === 'ai') setSidebarTab('ai');
    else if (activeTab.type === 'section' && (activeTab.subSection === 'practice' || activeTab.subSection === 'exams')) {
      setSidebarTab(activeTab.subSection);
    } else if (activeTab.type === 'page') setSidebarTab('notes');
  }, [activeTab.id, activeTab.type, activeTab.subSection]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync selected page from tab to pages hook
  useEffect(() => {
    selectPage(activeTab.selectedPageId);
  }, [activeTab.selectedPageId, selectPage]);

  // Always points at the latest handleAddTab (defined further down), so the
  // keyboard shortcut never uses an out-of-date workspace.
  const addTabShortcutRef = useRef<() => void>(() => {});

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K → Search
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      // Alt/Option + T → New tab. (Ctrl/Cmd + T is reserved by browsers for
      // opening a browser tab, so the page never receives it.) e.code is
      // used because Option + T types a symbol on a Mac.
      if (e.altKey && !e.metaKey && !e.ctrlKey && e.code === 'KeyT') {
        e.preventDefault();
        addTabShortcutRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Opening a copied page link (?page=<id>) shows that page once everything has loaded.
  const deepLinkHandled = useRef(false);
  useEffect(() => {
    if (deepLinkHandled.current || !isLoaded || !tabsLoaded || isLoadingPages) return;
    deepLinkHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const id = params.get('page');
    if (!id) return;
    params.delete('page');
    const rest = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
    const target = pages.find(p => p.id === id);
    if (target) {
      loadPageInActiveTab(effectiveWorkspaceId, target.id, target.title || 'Untitled', target.icon || '');
    } else {
      toast.error("That page isn't in this workspace, or it was deleted.");
    }
  }, [isLoaded, tabsLoaded, isLoadingPages, pages, loadPageInActiveTab, effectiveWorkspaceId]);

  // Auth loading
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated) {
    return <Auth onSignIn={signIn} onSignUp={signUp} onRequestPasswordReset={requestPasswordReset} />;
  }

  // Opened a password-reset link: choose a new password before anything else
  if (passwordRecovery) {
    return <SetNewPassword onUpdatePassword={updatePassword} onCancel={signOut} />;
  }

  // Data loading
  if (workspacesLoading || !isLoaded || !tabsLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading workspace...</div>
      </div>
    );
  }

  // When a page is selected from sidebar → load in active tab (NOT a new tab)
  const handleSelectPage = (id: string) => {
    // The page may have been created a moment ago (e.g. "/page" in the editor)
    // and not be in `pages` yet; open it anyway.
    const page = pages.find(p => p.id === id);
    const existingTab = tabs.find(t => t.type === 'page' && t.selectedPageId === id);
    if (existingTab) {
      switchTab(existingTab.id);
    } else {
      loadPageInActiveTab(effectiveWorkspaceId, id, page?.title || 'Untitled', page?.icon || '');
    }
    selectPage(id);
  };

  const handleDuplicatePage = (pageId: string) => {
    const source = pages.find(p => p.id === pageId);
    if (!source) return;
    const copy = addPage(source.parentId || undefined);
    updatePage({
      ...copy,
      title: source.title ? `${source.title} (1)` : '',
      icon: source.icon,
      banner: source.banner,
      bannerOffsetY: source.bannerOffsetY,
      blocks: source.blocks,
    });
    const parent = source.parentId ? pages.find(p => p.id === source.parentId) : null;
    if (parent) updatePage({ ...parent, blocks: appendPageLink(parent.blocks, copy.id) });
    loadPageInActiveTab(effectiveWorkspaceId, copy.id, copy.title || 'Untitled', source.icon || '');
  };

  // Moving a page also moves its link from the old parent page to the new one, as in Notion.
  const handleMovePageTo = (pageId: string, parentId: string | null) => {
    const moving = pages.find(p => p.id === pageId);
    if (!moving || moving.parentId === parentId) return;
    const oldParent = moving.parentId ? pages.find(p => p.id === moving.parentId) : null;
    if (oldParent) updatePage({ ...oldParent, blocks: removePageLinks(oldParent.blocks, [pageId]) });
    const newParent = parentId ? pages.find(p => p.id === parentId) : null;
    if (newParent) updatePage({ ...newParent, blocks: appendPageLink(newParent.blocks, pageId) });
    movePage(pageId, parentId);
  };

  const handleDeleteOpenPage = (pageId: string) => {
    deletePage(pageId);
    // Leave the deleted page: show the home screen in this tab.
    updateTab(activeTabId, { type: 'section', subSection: 'overview', selectedPageId: null, label: 'Home', icon: '' });
    toast.success('Moved to Trash');
  };

  const handleWorkspaceChange = (workspaceId: string) => {
    selectWorkspace(workspaceId);
    setWorkspaceId(workspaceId);
  };

  const handleAddWorkspace = async (name: string, type: string, icon?: string, institutionIcon?: string) => {
    const ws = await addWorkspace(name, type, icon, institutionIcon);
    if (ws) {
      setWorkspaceId(ws.id);
    }
  };

  const handleRestorePage = (pageId: string) => {
    const restoredCount = restorePage(pageId);
    // Subpages come back with their page; leave the trash view once it's empty.
    if (restoredCount > 0 && trashedPages.length - restoredCount <= 0) setMainView('content');
  };

  // Add subpage: creates child page AND inserts page block into parent
  const handleAddSubpage = (parentId: string) => {
    const childId = uuidv4();
    const newPage = addPage(parentId, childId);

    // Insert a page block referencing the child into the parent
    const parentPage = pages.find(p => p.id === parentId);
    if (parentPage) {
      updatePage({
        ...parentPage,
        blocks: appendPageLink(parentPage.blocks, childId),
      });
    }

    // Load the new page in the active tab
    loadPageInActiveTab(effectiveWorkspaceId, childId, newPage.title || 'Untitled', newPage.icon || '');
  };

  const handleAddTab = () => {
    addTab(effectiveWorkspaceId, 'New Tab', {
      type: 'section',
      icon: '',
    });
    // Open search immediately so user can pick what to display
    setSearchOpen(true);
  };
  addTabShortcutRef.current = handleAddTab;

  const handleUpdatePage = (updatedPage: Page) => {
    updatePage(updatedPage);
    // If the updated page is in an active tab, sync the tab label/icon
    const label = updatedPage.title || 'Untitled';
    const icon = updatedPage.icon || '';
    tabs.forEach(tab => {
      // Only when the title or icon actually changed, so typing doesn't re-render the tab bar.
      if (tab.type === 'page' && tab.selectedPageId === updatedPage.id && (tab.label !== label || tab.icon !== icon)) {
        updateTab(tab.id, { label, icon });
      }
    });
  };

  const handleChangeSidebarTab = (tab: SidebarTab) => {
    setSidebarTab(tab);
    if (tab === 'ai') openAITab(effectiveWorkspaceId);
    else if (tab === 'practice' || tab === 'exams') openSectionTab(effectiveWorkspaceId, tab);
  };

  const handleNewPage = () => {
    const newPage = addPage();
    loadPageInActiveTab(effectiveWorkspaceId, newPage.id, newPage.title || 'Untitled', newPage.icon || '');
  };

  // The sidebar shows the workspace of the tab being viewed, so it always
  // matches the pages listed under it.
  const displayedWorkspace = workspaces.find(w => w.id === effectiveWorkspaceId) || currentWorkspace;

  // Render main content based on active tab
  const renderMainContent = () => {
    if (isLoadingPages) {
      return (
        <div className="flex h-full items-center justify-center">
          <div className="animate-pulse text-muted-foreground">Loading pages...</div>
        </div>
      );
    }

    if (activeTab.mainView === 'trash') {
      return (
        <TrashPage
          trashedPages={trashedPages}
          onRestore={handleRestorePage}
          onPermanentDelete={permanentlyDeletePage}
        />
      );
    }

    // AI tab
    if (activeTab.type === 'ai' || activeTab.section === 'ai') {
      return <StudyfrontAI />;
    }

    // Page tab
    if (activeTab.type === 'page' && activeTab.selectedPageId) {
      const page = pages.find(p => p.id === activeTab.selectedPageId);
      if (page) {
        return (
          <PageEditor
            page={page}
            pages={pages}
            isDarkMode={isDarkMode}
            editorName={profile?.name ?? null}
            onUpdatePage={handleUpdatePage}
            onAddPage={(parentId) => addPage(parentId)}
            onNavigateToPage={handleSelectPage}
            onDuplicatePage={handleDuplicatePage}
            onMovePage={handleMovePageTo}
            onDeletePage={handleDeleteOpenPage}
          />
        );
      }
    }

    // Practice / Exams
    if (activeTab.type === 'section' && (activeTab.subSection === 'practice' || activeTab.subSection === 'exams')) {
      return <SectionPlaceholder section={activeTab.subSection} />;
    }

    // Notes home
    if (activeTab.type === 'section') {
      return (
        <NotesPage
          pages={pages}
          firstName={profile?.name ? profile.name.split(' ')[0] : null}
          workspaceName={displayedWorkspace?.name ?? null}
          onSelectPage={handleSelectPage}
          onNewPage={handleNewPage}
        />
      );
    }

    // Fallback: if selectedPage exists
    if (selectedPage) {
      return (
        <PageEditor
          page={selectedPage}
          pages={pages}
          isDarkMode={isDarkMode}
          editorName={profile?.name ?? null}
          onUpdatePage={handleUpdatePage}
          onAddPage={(parentId) => addPage(parentId)}
          onNavigateToPage={handleSelectPage}
          onDuplicatePage={handleDuplicatePage}
          onMovePage={handleMovePageTo}
          onDeletePage={handleDeleteOpenPage}
        />
      );
    }

    return <EmptyState onCreatePage={() => addPage()} />;
  };

  return (
    <div className="flex h-screen w-full bg-background">
      {/* Sidebar — full height, left column */}
      <Sidebar
        pages={pages}
        trashedPages={trashedPages}
        selectedPageId={activeTab.selectedPageId || selectedPageId}
        onSelectPage={handleSelectPage}
        onAddPage={(parentId) => {
          if (parentId) {
            handleAddSubpage(parentId);
          } else {
            handleNewPage();
          }
        }}
        onDeletePage={deletePage}
        onMovePage={handleMovePageTo}
        isCollapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed(!sidebarCollapsed)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenTrash={() => setMainView('trash')}
        activeTab={sidebarTab}
        onChangeTab={handleChangeSidebarTab}
        onNewChat={() => openAITab(effectiveWorkspaceId)}
        workspaces={workspaces}
        currentWorkspace={displayedWorkspace}
        onSelectWorkspace={handleWorkspaceChange}
        onAddWorkspace={handleAddWorkspace}
        profile={profile}
        onSignOut={signOut}
      />

      {/* Content area — tab bar on top, content below */}
      <div className="flex flex-col flex-1 min-h-0 min-w-0">
        <TabBar
          tabs={tabs}
          activeTabId={activeTabId}
          onSwitchTab={switchTab}
          onCloseTab={closeTab}
          onAddTab={handleAddTab}
          onReorderTabs={reorderTabs}
        />

        <div className="flex-1 min-h-0 overflow-hidden">
          {renderMainContent()}
        </div>
      </div>

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        pages={pages}
        onSelectPage={handleSelectPage}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
      />
    </div>
  );
};

export default Index;
