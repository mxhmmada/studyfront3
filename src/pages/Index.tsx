import { useEffect, useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { PageEditor } from '@/components/PageEditor';
import { EmptyState } from '@/components/EmptyState';
import { SearchModal } from '@/components/SearchModal';
import { SettingsModal } from '@/components/SettingsModal';
import { NotesPage } from '@/components/NotesPage';
import { StudyfrontAI } from '@/components/StudyfrontAI';
import { TrashPage } from '@/components/TrashPage';
import { TabBar } from '@/components/TabBar';
import { Auth } from '@/components/Auth';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspaces } from '@/hooks/useWorkspaces';
import { useDatabasePages } from '@/hooks/useDatabasePages';
import { useTabs } from '@/hooks/useTabs';
import { useTheme } from '@/hooks/useTheme';
import { NotesSubSection } from '@/types/tabs';
import { Page } from '@/types/models';
import { v4 as uuidv4 } from 'uuid';

const Index = () => {
  const { user, profile, loading: authLoading, signIn, signUp, signOut, isAuthenticated } = useAuth();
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
    setSection,
    setSubSection,
    setMainView,
    setSelectedPageId,
    setWorkspaceId,
    updateTab,
    updateTabLabel,
  } = useTabs(user?.id, currentWorkspaceId, currentWorkspace?.name || 'Notes');

  // Sync tab workspace when workspace changes externally
  useEffect(() => {
    if (currentWorkspaceId && activeTab.workspaceId !== currentWorkspaceId) {
      setWorkspaceId(currentWorkspaceId);
    }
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
    addPage,
    updatePage,
    deletePage,
    restorePage,
    permanentlyDeletePage,
    movePage,
    selectPage,
  } = useDatabasePages(user?.id, effectiveWorkspaceId);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync selected page from tab to pages hook
  useEffect(() => {
    if (activeTab.selectedPageId !== selectedPageId) {
      selectPage(activeTab.selectedPageId);
    }
  }, [activeTab.selectedPageId]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K → Search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      // Ctrl/Cmd + T → New tab
      if ((e.metaKey || e.ctrlKey) && e.key === 't') {
        e.preventDefault();
        handleAddTab();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [effectiveWorkspaceId, currentWorkspace]);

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
    return <Auth onSignIn={signIn} onSignUp={signUp} />;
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
    const page = pages.find(p => p.id === id);
    if (page) {
      // Check if this page is already open in any tab → focus that tab
      const existingTab = tabs.find(t => t.type === 'page' && t.selectedPageId === id);
      if (existingTab) {
        switchTab(existingTab.id);
      } else {
        // Load page in current active tab
        loadPageInActiveTab(effectiveWorkspaceId, id, page.title || 'Untitled', page.icon || '');
      }
    }
    selectPage(id);
  };

  const handleSelectSection = (section: NotesSubSection) => {
    setSubSection(section);
    setMainView('content');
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
    restorePage(pageId);
    if (trashedPages.length === 1) setMainView('content');
  };

  // Add subpage: creates child page AND inserts page block into parent
  const handleAddSubpage = (parentId: string) => {
    const childId = uuidv4();
    const newPage = addPage(parentId, childId);

    // Insert a page block referencing the child into the parent
    const parentPage = pages.find(p => p.id === parentId);
    if (parentPage) {
      const pageBlock = { id: uuidv4(), type: 'page' as const, content: childId };
      updatePage({
        ...parentPage,
        blocks: [...parentPage.blocks, pageBlock],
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

  const handleUpdatePage = (updatedPage: Page) => {
    updatePage(updatedPage);
    // If the updated page is in an active tab, sync the tab label/icon
    tabs.forEach(tab => {
      if (tab.type === 'page' && tab.selectedPageId === updatedPage.id) {
        updateTab(tab.id, {
          label: updatedPage.title || 'Untitled',
          icon: updatedPage.icon || '',
        });
      }
    });
  };

  const handleSidebarSectionChange = (section: 'notes' | 'ai') => {
    if (section === 'ai') {
      openAITab(effectiveWorkspaceId);
    } else {
      setSection(section);
      setSubSection('overview');
    }
  };

  // Render main content based on active tab
  const renderMainContent = () => {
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
            onUpdatePage={handleUpdatePage}
            onAddPage={(parentId) => addPage(parentId)}
            onNavigateToPage={handleSelectPage}
          />
        );
      }
    }

    // Section tab (overview or notes list)
    if (activeTab.subSection === 'overview') {
      return <NotesPage onSelectSection={handleSelectSection} />;
    }

    // Fallback: if selectedPage exists
    if (selectedPage) {
      return (
        <PageEditor
          page={selectedPage}
          pages={pages}
          onUpdatePage={handleUpdatePage}
          onAddPage={(parentId) => addPage(parentId)}
          onNavigateToPage={handleSelectPage}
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
            const newPage = addPage();
            loadPageInActiveTab(effectiveWorkspaceId, newPage.id, newPage.title || 'Untitled', newPage.icon || '');
          }
        }}
        onDeletePage={deletePage}
        onMovePage={movePage}
        isCollapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed(!sidebarCollapsed)}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenTrash={() => setMainView('trash')}
        activeSection={activeTab.section}
        onChangeSection={handleSidebarSectionChange}
        workspaces={workspaces}
        currentWorkspace={currentWorkspace}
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
