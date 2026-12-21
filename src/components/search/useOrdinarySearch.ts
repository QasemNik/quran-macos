import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { QuranScriptId, SurahMeta } from '@/types/quran';
import {
  searchSurahNames,
  searchAyahs,
  loadSearchIndex,
  type SearchIndex,
  type SearchResult,
  type AyahSearchResult,
  type SurahSearchResult,
} from '@/lib/quranData';
import { parseReference, suggestQuery, type ReferenceWarning } from '@/lib/searchHelp';
import { useHistory } from '@/lib/history';

export type SearchTab = 'all' | 'surahs' | 'ayahs';

interface OrdinarySearchOptions {
  surahs: SurahMeta[];
  currentSurah: number;
  scriptId: QuranScriptId;
  onNavigateSurah: (surahNumber: number, ayahNumber?: number, query?: string, record?: boolean) => void;
}

/** With more results than this the query is probably what the user meant: no "did you mean" */
const MAX_RESULTS_FOR_SUGGESTION = 3;

export function useOrdinarySearch({ surahs, currentSurah, scriptId, onNavigateSurah }: OrdinarySearchOptions) {
  const [query, setQuery] = useState('');
  const [indexState, setIndexState] = useState<{ scriptId: QuranScriptId; index: SearchIndex } | null>(null);
  const [indexErrorScript, setIndexErrorScript] = useState<QuranScriptId | null>(null);
  const [indexAttempt, setIndexAttempt] = useState(0);
  // A loaded index is only used by the script it belongs to; a script change
  // therefore never searches the previous text while the new index loads.
  const index = indexState?.scriptId === scriptId ? indexState.index : null;
  const indexError = indexErrorScript === scriptId;
  const [showResults, setShowResults] = useState(false);
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [activeResultState, setActiveResultState] = useState<{
    query: string;
    tab: SearchTab;
    index: number;
  }>({ query: '', tab: 'all', index: -1 });
  const history = useHistory();
  const [activeHistoryIndexState, setActiveHistoryIndex] = useState(-1);
  const activeHistoryIndex = activeHistoryIndexState >= 0 && activeHistoryIndexState < history.length
    ? activeHistoryIndexState
    : -1;

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsListRef = useRef<HTMLDivElement>(null);
  const historyListRef = useRef<HTMLDivElement>(null);
  const deferredQuery = useDeferredValue(query);

  // One index per script: load it right away so the first search is instant too.
  useEffect(() => {
    let active = true;
    loadSearchIndex(scriptId)
      .then((loaded) => {
        if (!active) return;
        setIndexState({ scriptId, index: loaded });
        setIndexErrorScript(null);
      })
      .catch(() => { if (active) setIndexErrorScript(scriptId); });
    return () => { active = false; };
  }, [indexAttempt, scriptId]);

  // Typing stays responsive: normal search results use a deferred copy of the text.
  // Expensive typo correction is handled separately below with a short debounce.
  const { results, capped, warning, shouldSuggest } = useMemo(() => {
    const none = {
      results: [] as SearchResult[],
      capped: false,
      warning: undefined as ReferenceWarning | undefined,
      shouldSuggest: false,
    };
    if (!deferredQuery.trim()) return none;

    // "2:250", "205", "البقرة 255": go straight to the surah / ayah (or say that it does not exist)
    const reference = parseReference(deferredQuery, surahs, currentSurah);
    if (reference) {
      const hits: SearchResult[] = [];
      const surah = reference.surah ? surahs[reference.surah - 1] : undefined;
      if (surah) hits.push({ type: 'surah', surahNumber: surah.number, surahName: surah.name, englishName: surah.englishName });
      if (reference.ayah && index) {
        const { surah: s, ayah } = reference.ayah;
        hits.push({
          type: 'ayah',
          surahNumber: s,
          surahName: surahs[s - 1].name,
          ayahNumberInSurah: ayah,
          text: index.texts[s - 1][ayah - 1],
        });
      }
      return { ...none, results: hits, warning: reference.warning };
    }

    const surahHits = searchSurahNames(surahs, deferredQuery);
    if (!index) return { ...none, results: surahHits as SearchResult[] };
    const ayahHits = searchAyahs(index, surahs, deferredQuery);
    return {
      ...none,
      results: [...surahHits, ...ayahHits.results] as SearchResult[],
      capped: ayahHits.capped,
      shouldSuggest: ayahHits.exact === 0 && ayahHits.results.length <= MAX_RESULTS_FOR_SUGGESTION,
    };
  }, [surahs, currentSurah, index, deferredQuery]);

  const [suggestionState, setSuggestionState] = useState<{ query: string; value: string | null }>({
    query: '',
    value: null,
  });

  useEffect(() => {
    const suggestionQuery = deferredQuery.trim();
    // If React is still deferring the latest keystroke, do not spend time
    // correcting the older query that is temporarily shown in the results.
    // The render below hides stale suggestions, so this effect does not need
    // to synchronously clear state (which would cause an extra render).
    if (query !== deferredQuery || !suggestionQuery || !index || !shouldSuggest) return;

    let active = true;
    const timer = window.setTimeout(() => {
      const value = suggestQuery(index, suggestionQuery);
      if (active) setSuggestionState({ query: deferredQuery, value });
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, deferredQuery, index, shouldSuggest]);

  // Never show a correction that belongs to an old or ineligible query.
  const suggestion = query === deferredQuery && shouldSuggest &&
    suggestionState.query === deferredQuery
    ? suggestionState.value
    : null;
  const loadingIndex = !index && !indexError && query.trim() !== '';
  const retryIndex = () => {
    setIndexState(null);
    setIndexErrorScript(null);
    setIndexAttempt((attempt) => attempt + 1);
  };

  const handleChange = (value: string) => {
    setQuery(value);
    setActiveResultIndex(-1);
    setActiveHistoryIndex(-1);
    setShowResults(true);
  };

  const handleClear = () => {
    setQuery('');
    setShowResults(false);
    setActiveResultIndex(-1);
    setActiveHistoryIndex(-1);
    inputRef.current?.focus();
  };

  const handleResultClick = (result: SearchResult) => {
    onNavigateSurah(result.surahNumber, result.type === 'ayah' ? result.ayahNumberInSurah : undefined, query);
    setShowResults(false);
    setQuery('');
    setActiveResultIndex(-1);
  };

  const handleHistoryClick = (surah: number, ayah: number, historyQuery: string) => {
    onNavigateSurah(surah, ayah, historyQuery, false);
    setShowResults(false);
    setActiveHistoryIndex(-1);
  };

  const surahResults = results.filter((r): r is SurahSearchResult => r.type === 'surah');
  const ayahResults = results.filter((r): r is AyahSearchResult => r.type === 'ayah');

  const filteredResults =
    activeTab === 'surahs' ? surahResults :
    activeTab === 'ayahs' ? ayahResults :
    results;

  // The active result belongs to a specific query and tab. Deriving its validity
  // avoids resetting state from an effect when either input changes.
  const activeResultIndex =
    activeResultState.query === deferredQuery &&
    activeResultState.tab === activeTab &&
    activeResultState.index >= 0 &&
    activeResultState.index < filteredResults.length
      ? activeResultState.index
      : -1;

  const setActiveResultIndex = (
    nextIndex: number | ((currentIndex: number) => number)
  ) => {
    const index = typeof nextIndex === 'function'
      ? nextIndex(activeResultIndex)
      : nextIndex;
    setActiveResultState({ query: deferredQuery, tab: activeTab, index });
  };

  const handleTabChange = (tab: SearchTab) => {
    setActiveTab(tab);
    setActiveResultState({ query: deferredQuery, tab, index: -1 });
  };

  useEffect(() => {
    if (!showResults || !query.trim() || activeResultIndex < 0) return;
    const activeItem = resultsListRef.current?.querySelector<HTMLElement>(
      `[data-search-result-index="${activeResultIndex}"]`
    );
    activeItem?.scrollIntoView({ block: 'nearest' });
  }, [activeResultIndex, filteredResults.length, query, showResults]);

  useEffect(() => {
    if (!showResults || query.trim() || activeHistoryIndex < 0) return;
    const activeItem = historyListRef.current?.querySelector<HTMLElement>(
      `[data-history-index="${activeHistoryIndex}"]`
    );
    activeItem?.scrollIntoView({ block: 'nearest' });
  }, [activeHistoryIndex, history.length, query, showResults]);

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (showResults) {
        event.preventDefault();
        setShowResults(false);
        setActiveHistoryIndex(-1);
      }
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      // With an empty query, the same arrows navigate the recent-search history.
      if (!query.trim() && history.length > 0) {
        event.preventDefault();
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        setShowResults(true);
        setActiveHistoryIndex((current) => {
          if (!showResults || current < 0) return direction > 0 ? 0 : history.length - 1;
          return (current + direction + history.length) % history.length;
        });
        return;
      }

      if (filteredResults.length === 0) return;
      event.preventDefault();
      const wasOpen = showResults;
      setShowResults(true);
      setActiveResultIndex((current) => {
        if (!wasOpen || current < 0) return event.key === 'ArrowDown' ? 0 : filteredResults.length - 1;
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        return (current + direction + filteredResults.length) % filteredResults.length;
      });
      return;
    }

    if (event.key === 'Enter' && showResults) {
      if (!query.trim() && history.length > 0) {
        const historyEntry = history[activeHistoryIndex >= 0 ? activeHistoryIndex : 0];
        if (historyEntry) {
          event.preventDefault();
          handleHistoryClick(historyEntry.surah, historyEntry.ayah, historyEntry.query);
        }
        return;
      }

      if (query.trim()) {
        const activeResult = filteredResults[activeResultIndex >= 0 ? activeResultIndex : 0];
        if (activeResult) {
          event.preventDefault();
          handleResultClick(activeResult);
        }
      }
    }
  };

  return {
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
  };
}
