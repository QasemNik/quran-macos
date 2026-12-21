import type { RefObject } from 'react';
import { AlertTriangle, BookOpen, FileText, History, Lightbulb, Loader2, Trash2, X } from 'lucide-react';
import type { SurahMeta } from '@/types/quran';
import { getAdvancedHighlight, getHighlightedSegments, type SearchIndex, type SearchResult } from '@/lib/quranData';
import type { ReferenceWarning } from '@/lib/searchHelp';
import type { AdvancedQuery, AdvancedResult } from '@/lib/advancedSearch';
import type { AdvancedIndex } from '@/lib/advancedSearchIndex';
import type { AyahScopeMetadata } from '@/lib/advancedScope';
import { clearHistory, removeHistory } from '@/lib/history';
import { cn, SEARCH_PANEL_CLASS } from '@/lib/uiClasses';
import { TabButton } from './SearchPrimitives';
import type { SearchTab } from './useOrdinarySearch';

/** Message for a reference that does not exist (e.g. "340"). */
function warningText(w: ReferenceWarning, surahs: SurahMeta[]): string {
  if (w.kind === 'surah') {
    return `لا توجد سورة برقم ${w.value}؛ أرقام السور من ١ إلى ${surahs.length}.`;
  }
  const name = surahs[w.surah - 1]?.name ?? '';
  if (w.kind === 'ayah') {
    return `${name} فيها ${w.max} آية فقط؛ لا توجد الآية ${w.value}.`;
  }
  return `«${w.value}» غير صالح: ${name} فيها ${w.max} آية وأرقام السور من ١ إلى ${surahs.length}.`;
}

type HistoryEntry = { surah: number; ayah: number; query: string; at: number };

export function SearchHistory({
  surahs,
  history,
  index,
  activeHistoryIndex,
  historyListRef,
  setActiveHistoryIndex,
  onHistoryClick,
}: {
  surahs: SurahMeta[];
  history: HistoryEntry[];
  index: SearchIndex | null;
  activeHistoryIndex: number;
  historyListRef: RefObject<HTMLDivElement | null>;
  setActiveHistoryIndex: (index: number) => void;
  onHistoryClick: (surah: number, ayah: number, historyQuery: string) => void;
}) {
  return (
    <div className={cn(SEARCH_PANEL_CLASS, 'max-h-[75vh]')}>
      {/* Search history: ayahs opened from the search results */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-(--border-light)">
        <span className="flex items-center gap-1.5 text-xs font-medium text-(--text-secondary)">
          <History className="w-3.5 h-3.5" />
          {'سجل البحث'}
        </span>
        <button
          onClick={() => { clearHistory(); setActiveHistoryIndex(-1); }}
          className="flex items-center gap-1 text-xs text-(--text-secondary) hover:text-(--danger) transition-smooth"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {'حذف الكل'}
        </button>
      </div>
      <div ref={historyListRef} className="overflow-y-auto flex-1">
        {history.map((entry, historyIndex) => {
          const isActive = historyIndex === activeHistoryIndex;
          return (
            <div
              key={`${entry.surah}:${entry.ayah}`}
              className={`flex items-stretch border-b border-(--border-light) transition-colors ${isActive ? 'bg-(--bg-secondary) ring-1 ring-inset ring-(--accent)/35' : 'hover:bg-(--bg-secondary)'}`}
            >
              <button
                data-history-index={historyIndex}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onHistoryClick(entry.surah, entry.ayah, entry.query)}
                className="flex-1 min-w-0 px-4 py-2.5 text-right focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-(--accent)"
              >
                <div className="text-xs text-(--text-secondary) mb-0.5">
                  {surahs[entry.surah - 1]?.name} · {entry.surah}:{entry.ayah}
                </div>
                <p className="font-quran text-base text-(--quran-text) truncate" dir="rtl">
                  {index?.texts[entry.surah - 1]?.[entry.ayah - 1] ?? entry.query}
                </p>
              </button>
              <button
                onClick={() => removeHistory(entry.surah, entry.ayah)}
                aria-label="حذف من السجل"
                className="px-3 text-(--text-secondary) hover:text-(--danger) transition-smooth focus-visible:outline-2 focus-visible:outline-(--accent)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OrdinaryResults({
  surahs,
  indexError,
  warning,
  suggestion,
  activeTab,
  results,
  surahResults,
  ayahResults,
  filteredResults,
  capped,
  deferredQuery,
  loadingIndex,
  activeResultIndex,
  resultsListRef,
  setActiveResultIndex,
  handleTabChange,
  handleResultClick,
  handleChange,
  retryIndex,
}: {
  surahs: SurahMeta[];
  indexError: boolean;
  warning: ReferenceWarning | undefined;
  suggestion: string | null;
  activeTab: SearchTab;
  results: SearchResult[];
  surahResults: SearchResult[];
  ayahResults: SearchResult[];
  filteredResults: SearchResult[];
  capped: boolean;
  deferredQuery: string;
  loadingIndex: boolean;
  activeResultIndex: number;
  resultsListRef: RefObject<HTMLDivElement | null>;
  setActiveResultIndex: (index: number) => void;
  handleTabChange: (tab: SearchTab) => void;
  handleResultClick: (result: SearchResult) => void;
  handleChange: (value: string) => void;
  retryIndex: () => void;
}) {
  function renderHighlighted(text: string) {
    const segments = getHighlightedSegments(text, deferredQuery);
    return segments.map((seg, i) =>
      seg.highlight
        ? <mark key={i} className="search-highlight">{seg.text}</mark>
        : <span key={i}>{seg.text}</span>
    );
  }

  return (
    <div className={cn(SEARCH_PANEL_CLASS, 'max-h-[75vh]')}>
      {indexError && (
        <div className="flex items-center justify-between gap-3 border-b border-(--border-light) px-4 py-3 text-sm text-(--danger)" role="alert">
          <span>{'تعذّر تحميل فهرس البحث عن الآيات'}</span>
          <button onClick={retryIndex} className="shrink-0 underline">
            {'إعادة المحاولة'}
          </button>
        </div>
      )}

      {/* Warning for a number / reference that does not exist */}
      {warning && (
        <div className="flex items-start gap-2 px-4 py-3 bg-(--highlight-soft) text-(--text-primary) text-sm border-b border-(--border)">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{warningText(warning, surahs)}</span>
        </div>
      )}

      {/* "Did you mean ...?" */}
      {suggestion && (
        <button
          onClick={() => handleChange(suggestion)}
          className="flex items-center gap-2 px-4 py-3 text-sm text-right border-b border-(--border-light) hover:bg-(--bg-secondary) transition-smooth"
        >
          <Lightbulb className="w-4 h-4 text-(--accent)  shrink-0" />
          <span className='font-arabic font-bold'>
            {'هل تقصد: '}
            <span className="font-quran font-black text-base text-(--accent-text)">«{suggestion}»</span>
            {'؟'}
          </span>
        </button>
      )}

      {/* Tabs */}
      <div className="flex items-center justify-center gap-6 border-b border-(--border-light) px-2 pt-2">
        <TabButton active={activeTab === 'all'} onClick={() => handleTabChange('all')}>
          {'الكل'} ({results.length}{capped ? '+' : ''})
        </TabButton>
        <TabButton active={activeTab === 'surahs'} onClick={() => handleTabChange('surahs')}>
          {'السور'} ({surahResults.length})
        </TabButton>
        <TabButton active={activeTab === 'ayahs'} onClick={() => handleTabChange('ayahs')}>
          {'الآيات'} ({ayahResults.length}{capped ? '+' : ''})
        </TabButton>
      </div>

      {/* Results list */}
      <div ref={resultsListRef} className="overflow-y-auto flex-1">
        {filteredResults.length === 0 && !loadingIndex && !warning && !suggestion && (
        <div className="text-center py-8 px-4">
          <p className="text-sm text-(--text-secondary)">
            {'لا توجد نتائج'}
          </p>
        </div>
        )}

        {filteredResults.length === 0 && loadingIndex && (
        <div className="text-center py-8 px-4">
          <Loader2 className="w-5 h-5 text-(--accent) animate-spin mx-auto mb-2" />
        </div>
        )}

        {filteredResults.map((result, resultIndex) => {
        const isActive = resultIndex === activeResultIndex;
        const activeClasses = isActive
          ? 'bg-(--bg-secondary) inset-ring-1 inset-ring-(--accent)/35'
          : '';
        if (result.type === 'surah') {
          return (
            <button
              key={`s-${result.surahNumber}`}
              id={`search-result-${resultIndex}`}
              data-search-result-index={resultIndex}
              aria-current={isActive ? 'true' : undefined}
              onMouseEnter={() => setActiveResultIndex(resultIndex)}
              onClick={() => handleResultClick(result)}
              className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-(--bg-secondary) transition-smooth text-right border-b border-(--border-light) ${activeClasses}`}
            >
              <div className="w-9 h-9 rounded-lg bg-(--accent)/10 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4 text-(--accent)" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-quran text-base text-(--text-primary) truncate">
                    {renderHighlighted(result.surahName)}
                  </span>
                  <span className="text-xs text-(--text-secondary) shrink-0 ml-2">{result.surahNumber}</span>
                </div>
                <div className="text-xs text-(--text-secondary) truncate">
                  {'سورة'} · {renderHighlighted(result.englishName)}
                </div>
              </div>
            </button>
          );
        } else {
          return (
            <button
              key={`a-${result.surahNumber}:${result.ayahNumberInSurah}`}
              id={`search-result-${resultIndex}`}
              data-search-result-index={resultIndex}
              aria-current={isActive ? 'true' : undefined}
              onMouseEnter={() => setActiveResultIndex(resultIndex)}
              onClick={() => handleResultClick(result)}
              className={`w-full flex items-start gap-3 px-4 py-3 hover:bg-(--bg-secondary) transition-smooth text-right border-b border-(--border-light) ${activeClasses}`}
            >
              <div className="w-9 h-9 rounded-lg bg-(--accent)/10 flex items-center justify-center shrink-0 mt-0.5">
                <FileText className="w-4 h-4 text-(--accent)" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[13px] text-(--text-secondary)">
                    {result.surahName} · {result.surahNumber}:{result.ayahNumberInSurah}{result.lastAyah ? `–${result.lastAyah}` : ''}
                  </span>
                </div>
                <p className="font-quran text-base text-(--quran-text) leading-relaxed" dir="rtl">
                  {renderHighlighted(result.text)}
                </p>
              </div>
            </button>
          );
        }
        })}
      </div>
    </div>
  );
}

export function AdvancedResults({
  surahs,
  advancedDraft,
  scopeMetadata,
  scopeMetadataFailed,
  advancedIndex,
  advancedIndexFailed,
  advancedCanSearch,
  advanced,
  advancedActiveIndex,
  advancedResultsListRef,
  setAdvancedActiveIndex,
  handleAdvancedResultClick,
}: {
  surahs: SurahMeta[];
  advancedDraft: AdvancedQuery;
  scopeMetadata: AyahScopeMetadata | null;
  scopeMetadataFailed: boolean;
  advancedIndex: AdvancedIndex | null;
  advancedIndexFailed: boolean;
  advancedCanSearch: boolean;
  advanced: { results: AdvancedResult[]; capped: boolean };
  advancedActiveIndex: number;
  advancedResultsListRef: RefObject<HTMLDivElement | null>;
  setAdvancedActiveIndex: (index: number) => void;
  handleAdvancedResultClick: (result: AdvancedResult) => void;
}) {
  return (
    <div ref={advancedResultsListRef} className="overflow-y-auto flex-1">
      {advancedDraft.scope === 'combined' && advancedCanSearch && !scopeMetadata && !scopeMetadataFailed && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 text-(--accent) animate-spin" />
        </div>
      )}

      {advancedDraft.scope === 'combined' && advancedCanSearch && scopeMetadataFailed && (
        <div className="py-8 px-4 text-center text-sm text-(--danger)" role="alert">
          {'تعذّر تحميل بيانات الأجزاء والأحزاب'}
        </div>
      )}

      {!advancedIndex && !advancedIndexFailed && advancedCanSearch && (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 text-(--accent) animate-spin" />
        </div>
      )}

      {advancedIndexFailed && advancedCanSearch && (
        <div className="py-8 px-4 text-center text-sm text-(--danger)" role="alert">
          {'تعذّر تحميل فهرس البحث عبر الرسمات'}
        </div>
      )}

      {advancedCanSearch && advanced.results.length === 0 && advancedIndex &&
        !(advancedDraft.scope === 'combined' && (!scopeMetadata || scopeMetadataFailed)) && (
        <div className="py-8 px-4 text-center">
          <p className="text-sm text-(--text-secondary)">{'لا توجد نتائج'}</p>
        </div>
      )}

      {advanced.results.map((result, resultIndex) => {
        const isActive = resultIndex === advancedActiveIndex;
        const highlighted = getAdvancedHighlight(result.text, result.terms, {
          unifyAlefMaksura: advancedDraft.unifyAlefMaksura,
        });
        return (
          <button
            key={`advanced-${result.surahNumber}:${result.ayahNumber}`}
            type="button"
            data-advanced-result-index={resultIndex}
            aria-current={isActive ? 'true' : undefined}
            onMouseEnter={() => setAdvancedActiveIndex(resultIndex)}
            onClick={() => handleAdvancedResultClick(result)}
            className={`w-full flex items-start gap-3 px-4 py-3 text-right border-b border-(--border-light) transition-smooth hover:bg-(--bg-secondary) ${
              isActive ? 'bg-(--bg-secondary) inset-ring-1 inset-ring-(--accent)/35' : ''
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-(--accent)/10 flex items-center justify-center shrink-0 mt-0.5">
              <FileText className="w-4 h-4 text-(--accent)" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[13px] text-(--text-secondary)">
                  {surahs[result.surahNumber - 1]?.name ?? ''} · {result.surahNumber}:{result.ayahNumber}
                  {result.lastAyah ? `–${result.lastAyah}` : ''}
                </span>
              </div>
              <p className="font-quran text-base text-(--quran-text) leading-relaxed line-clamp-2" dir="rtl">
                {highlighted.snippetSegments.map((seg, i) =>
                  seg.highlight
                    ? <mark key={i} className="search-highlight">{seg.text}</mark>
                    : <span key={i}>{seg.text}</span>
                )}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
