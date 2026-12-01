import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, FileText, X } from 'lucide-react';
import { Page } from '@/types/models';
import { cn } from '@/lib/utils';
import { blocksToPlainText } from '@/lib/blocks';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  pages: Page[];
  onSelectPage: (pageId: string) => void;
}

interface SearchResult {
  page: Page;
  matchType: 'title' | 'content';
  snippet?: string;
  matchIndex?: number;
}

export function SearchModal({ isOpen, onClose, pages, onSelectPage }: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get content snippet for a page
  const getContentSnippet = (page: Page): string => {
    const allContent = blocksToPlainText(page.blocks).replace(/\n/g, ' ').trim();
    
    if (!allContent) return '';
    
    // Return first ~80 chars
    if (allContent.length <= 80) return allContent;
    return allContent.slice(0, 80) + '...';
  };

  // Search pages by title and content
  const searchResults = useMemo((): SearchResult[] => {
    if (!query.trim()) {
      // Show recent pages when no query - always include content snippet
      return pages.slice(0, 10).map(page => ({ 
        page, 
        matchType: 'title' as const,
        snippet: getContentSnippet(page)
      }));
    }

    const lowerQuery = query.toLowerCase();
    const results: SearchResult[] = [];

    for (const page of pages) {
      const allContent = blocksToPlainText(page.blocks).replace(/\n/g, ' ');
      
      // Check title match
      const titleLower = page.title.toLowerCase();
      if (titleLower.includes(lowerQuery)) {
        // Title matches - still show content snippet
        results.push({ 
          page, 
          matchType: 'title',
          snippet: getContentSnippet(page)
        });
        continue;
      }

      // Check content match
      const contentLower = allContent.toLowerCase();
      const matchIndex = contentLower.indexOf(lowerQuery);
      
      if (matchIndex !== -1) {
        // Extract snippet around the match
        const snippetStart = Math.max(0, matchIndex - 30);
        const snippetEnd = Math.min(allContent.length, matchIndex + query.length + 50);
        let snippet = allContent.slice(snippetStart, snippetEnd);
        
        if (snippetStart > 0) snippet = '...' + snippet;
        if (snippetEnd < allContent.length) snippet = snippet + '...';
        
        results.push({ 
          page, 
          matchType: 'content', 
          snippet,
          matchIndex: matchIndex - snippetStart + (snippetStart > 0 ? 3 : 0)
        });
      }
    }

    return results;
  }, [pages, query]);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => 
            prev < searchResults.length - 1 ? prev + 1 : prev
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => prev > 0 ? prev - 1 : prev);
          break;
        case 'Enter':
          e.preventDefault();
          if (searchResults[selectedIndex]) {
            onSelectPage(searchResults[selectedIndex].page.id);
            onClose();
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, searchResults, selectedIndex, onSelectPage, onClose]);

  // Reset selected index when filtered results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Highlight matched text in snippet
  const highlightMatch = (text: string, matchIndex?: number) => {
    if (!query || matchIndex === undefined) {
      return <span>{text}</span>;
    }

    const before = text.slice(0, matchIndex);
    const match = text.slice(matchIndex, matchIndex + query.length);
    const after = text.slice(matchIndex + query.length);

    return (
      <>
        <span>{before}</span>
        <mark className="bg-primary/20 text-foreground rounded px-0.5">{match}</mark>
        <span>{after}</span>
      </>
    );
  };

  // Highlight title matches
  const highlightTitle = (title: string) => {
    if (!query.trim()) {
      return <span>{title || 'Untitled'}</span>;
    }

    const lowerTitle = title.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const matchIndex = lowerTitle.indexOf(lowerQuery);

    if (matchIndex === -1) {
      return <span>{title || 'Untitled'}</span>;
    }

    const before = title.slice(0, matchIndex);
    const match = title.slice(matchIndex, matchIndex + query.length);
    const after = title.slice(matchIndex + query.length);

    return (
      <>
        <span>{before}</span>
        <mark className="bg-primary/20 text-foreground rounded px-0.5">{match}</mark>
        <span>{after}</span>
      </>
    );
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
      onClick={onClose}
    >
      {/* Backdrop with blur */}
      <div className="absolute inset-0 bg-background/60 backdrop-blur-sm" />
      
      {/* Modal */}
      <div 
        className="relative w-full max-w-xl bg-popover border border-border rounded-xl shadow-2xl overflow-hidden animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <Search className="w-5 h-5 text-muted-foreground flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages and content..."
            className="flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
          />
          <button 
            onClick={onClose}
            className="p-1 rounded hover:bg-notion-hover transition-colors"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[50vh] overflow-y-auto custom-scrollbar">
          {searchResults.length > 0 ? (
            <div className="py-2">
              {searchResults.map((result, index) => (
                <button
                  key={result.page.id}
                  onClick={() => {
                    onSelectPage(result.page.id);
                    onClose();
                  }}
                  className={cn(
                    "w-full flex items-start gap-3 px-4 py-2.5 text-left transition-colors",
                    index === selectedIndex 
                      ? "bg-notion-selected" 
                      : "hover:bg-notion-hover"
                  )}
                >
                  <span className="text-xl flex-shrink-0 mt-0.5">{result.page.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {highlightTitle(result.page.title)}
                    </p>
                    {result.snippet && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {result.matchType === 'content' && result.matchIndex !== undefined
                          ? highlightMatch(result.snippet, result.matchIndex)
                          : result.snippet
                        }
                      </p>
                    )}
                  </div>
                  <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-muted-foreground">
              <p className="text-sm">No pages found</p>
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2 border-t border-border bg-muted/30">
          <p className="text-xs text-muted-foreground">
            <kbd className="px-1.5 py-0.5 text-xs bg-background rounded border border-border">↑↓</kbd>
            {' '}to navigate{' '}
            <kbd className="px-1.5 py-0.5 text-xs bg-background rounded border border-border">↵</kbd>
            {' '}to select{' '}
            <kbd className="px-1.5 py-0.5 text-xs bg-background rounded border border-border">esc</kbd>
            {' '}to close
          </p>
        </div>
      </div>
    </div>
  );
}
