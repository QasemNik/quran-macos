import { useEffect } from 'react';
import { Search, X, Loader2, SlidersHorizontal } from 'lucide-react';
import type { QuranScriptId, SurahMeta } from '@/types/quran';
import { AdvancedPanel } from './AdvancedPanel';
import { AdvancedResults, OrdinaryResults, SearchHistory } from './SearchResults';
import { useAdvancedSearch } from './useAdvancedSearch';
import { useOrdinarySearch } from './useOrdinarySearch';
import { cn, SEARCH_PANEL_CLASS } from '@/lib/uiClasses';

interface SearchBarProps {
  surahs: SurahMeta[];
  /** the surah that is open: a bare number such as "205" means this surah's ayah 205 */
  currentSurah: number;
  /** `record` = false when an ayah is reopened from the history (it is not a new search) */
  onNavigateSurah: (surahNumber: number, ayahNumber?: number, query?: string, record?: boolean) => void;
  /** Called when the search box becomes active so other panels can close. */
  onActivate?: () => void;
  /** Script used to display results; advanced search itself scans every installed script. */
  scriptId: QuranScriptId;
}

export default function SearchBar({ surahs, currentSurah, onNavigateSurah, onActivate, scriptId }: SearchBarProps) {
  const {
    query,
    setQuery,
    deferredQuery,
    index,
    indexError,
    loadingIndex,
    retryIndex,
    showResults,
    setShowResults,
    activeTab,
    activeResultIndex,
    setActiveResultIndex,
    handleTabChange,
    history,
    activeHistoryIndex,
    setActiveHistoryIndex,
    results,
    surahResults,
    ayahResults,
    filteredResults,
    capped,
    warning,
    suggestion,
    handleChange,
    handleClear,
    handleResultClick,
    handleHistoryClick,
    handleInputKeyDown,
    containerRef,
    inputRef,
    resultsListRef,
    historyListRef,
  } = useOrdinarySearch({ surahs, currentSurah, scriptId, onNavigateSurah });

  const {
    advancedOpen,
    setAdvancedOpen,
    advancedDraft,
    advancedWarning,
    scopeMetadata,
    scopeMetadataFailed,
    advancedIndex,
    advancedIndexFailed,
    advancedCanSearch,
    advanced,
    advancedActiveIndex,
    setAdvancedActiveIndex,
    updateAdvanced,
    clearAdvancedFields,
    handleAdvancedResultClick,
    advancedResultsListRef,
  } = useAdvancedSearch({ currentSurah, surahs, scriptId, onNavigateSurah });

  // Receive the app-level Ctrl/Cmd+F shortcut without coupling App to this input.
  useEffect(() => {
    const focusSearch = () => {
      setAdvancedOpen(false);
      inputRef.current?.focus();
      inputRef.current?.select();
      setShowResults(true);
    };
    window.addEventListener('quran:focus-search', focusSearch);
    return () => window.removeEventListener('quran:focus-search', focusSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dependency array intentionally matches the original component
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
        setAdvancedOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dependency array intentionally matches the original component
  }, []);

  // Opening a panel closes and clears the search box. The app dispatches this
  // event from its own click handlers, so no state is changed by a React effect.
  useEffect(() => {
    const closeSearch = () => {
      setQuery('');
      setShowResults(false);
      setAdvancedOpen(false);
      setActiveHistoryIndex(-1);
      if (document.activeElement === inputRef.current) inputRef.current?.blur();
    };
    window.addEventListener('quran:close-search', closeSearch);
    return () => window.removeEventListener('quran:close-search', closeSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dependency array intentionally matches the original component
  }, []);

  const placeholder = 'البحث';

  return (
    <div ref={containerRef} onPointerDown={() => onActivate?.()} className="relative w-full max-w-xl mx-auto text-(--text-primary)">
      <div className="flex w-full min-w-0 items-stretch overflow-hidden rounded-lg border border-(--border) bg-(--bg-card) transition-smooth focus-within:border-(--accent)">
        <span aria-hidden="true" className="flex w-9 shrink-0 items-center justify-center border-e border-(--border) text-(--text-secondary)">
          <Search className="h-4 w-4" />
        </span>
        <input
          ref={inputRef}
          type="text"
          data-quran-search=""
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleInputKeyDown}
          onFocus={() => {
            onActivate?.();
            setAdvancedOpen(false);
            if (query.trim() || history.length > 0) setShowResults(true);
          }}
          onClick={() => setAdvancedOpen(false)}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-ellipsis bg-transparent px-3 py-2 text-sm focus:outline-hidden"
        />
        <button
          type="button"
          onClick={() => {
            onActivate?.();
            setShowResults(false);
            setAdvancedOpen((open) => !open);
          }}
          aria-label="بحث متقدم"
          aria-expanded={advancedOpen}
          aria-controls="advanced-search-panel"
          title="بحث متقدم"
          className={`flex shrink-0 items-center justify-center gap-1 self-stretch border-s border-(--border) px-2 transition-smooth hover:bg-(--border-light) sm:px-3 ${
            advancedOpen ? 'text-(--accent-text) bg-(--accent)/10' : 'text-(--text-secondary)'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden text-xs font-medium sm:inline">{'بحث متقدم'}</span>
        </button>
        {query && !loadingIndex && (
          <span className="flex shrink-0 items-center self-stretch border-s border-(--border)">
            <button
              type="button"
              onClick={handleClear}
              aria-label="مسح البحث"
              className="flex w-9 items-center justify-center self-stretch transition-smooth hover:bg-(--border-light)"
            >
              <X className="h-4 w-4 text-(--text-secondary)" />
            </button>
          </span>
        )}
        {loadingIndex && (
          <span className="flex w-9 shrink-0 items-center justify-center self-stretch border-s border-(--border)">
            <Loader2 className="h-4 w-4 text-(--accent-text) animate-spin" />
          </span>
        )}
      </div>

      {showResults && !advancedOpen && !query.trim() && history.length > 0 && (
        <SearchHistory
          surahs={surahs}
          history={history}
          index={index}
          activeHistoryIndex={activeHistoryIndex}
          historyListRef={historyListRef}
          setActiveHistoryIndex={setActiveHistoryIndex}
          onHistoryClick={handleHistoryClick}
        />
      )}

      {showResults && !advancedOpen && deferredQuery.trim() && (
        <OrdinaryResults
          surahs={surahs}
          indexError={indexError}
          warning={warning}
          suggestion={suggestion}
          activeTab={activeTab}
          results={results}
          surahResults={surahResults}
          ayahResults={ayahResults}
          filteredResults={filteredResults}
          capped={capped}
          deferredQuery={deferredQuery}
          loadingIndex={loadingIndex}
          activeResultIndex={activeResultIndex}
          resultsListRef={resultsListRef}
          setActiveResultIndex={setActiveResultIndex}
          handleTabChange={handleTabChange}
          handleResultClick={handleResultClick}
          handleChange={handleChange}
          retryIndex={retryIndex}
        />
      )}

      {advancedOpen && (
        <div
          id="advanced-search-panel"
          className={cn(SEARCH_PANEL_CLASS, 'max-h-[85vh]')}
        >
          <AdvancedPanel
            surahs={surahs}
            currentSurah={currentSurah}
            advancedDraft={advancedDraft}
            advancedWarning={advancedWarning}
            advanced={advanced}
            advancedActiveIndex={advancedActiveIndex}
            clearAdvancedFields={clearAdvancedFields}
            updateAdvanced={updateAdvanced}
            handleAdvancedResultClick={handleAdvancedResultClick}
          />

          {indexError && (
            <div className="flex items-center justify-between gap-3 border-b border-(--border-light) px-4 py-3 text-sm text-(--danger)" role="alert">
              <span>{'تعذّر تحميل فهرس البحث عن الآيات'}</span>
              <button type="button" onClick={retryIndex} className="shrink-0 underline">
                {'إعادة المحاولة'}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-(--border-light)">
            <span className="text-xs font-medium text-(--text-primary)">
              {'النتائج'} ({advanced.results.length}{advanced.capped ? '+' : ''})
            </span>
            {!advancedCanSearch && (
              <span className="text-[11px] text-(--text-secondary)">{'أدخل كلمة أو عبارة للبحث'}</span>
            )}
          </div>

          <AdvancedResults
            surahs={surahs}
            advancedDraft={advancedDraft}
            scopeMetadata={scopeMetadata}
            scopeMetadataFailed={scopeMetadataFailed}
            advancedIndex={advancedIndex}
            advancedIndexFailed={advancedIndexFailed}
            advancedCanSearch={advancedCanSearch}
            advanced={advanced}
            advancedActiveIndex={advancedActiveIndex}
            advancedResultsListRef={advancedResultsListRef}
            setAdvancedActiveIndex={setAdvancedActiveIndex}
            handleAdvancedResultClick={handleAdvancedResultClick}
          />
        </div>
      )}
    </div>
  );
}