import { useEffect, useMemo, useRef, useState } from 'react';
import type { QuranScriptId, SurahMeta } from '@/types/quran';
import { loadAdvancedIndex, type AdvancedIndex } from '@/lib/advancedSearchIndex';
import { loadAyahScopeMetadata, type AyahScopeMetadata } from '@/lib/advancedScope';
import {
  correctAdvancedRanges,
  hasAdvancedTerms,
  rangeWarningText,
  runAdvancedSearch,
  type AdvancedQuery,
  type AdvancedResult,
} from '@/lib/advancedSearch';

interface AdvancedSearchOptions {
  currentSurah: number;
  surahs: SurahMeta[];
  scriptId: QuranScriptId;
  onNavigateSurah: (surahNumber: number, ayahNumber?: number, query?: string, record?: boolean) => void;
}

/** Whole-word matching is the default: substring matching floods the results. */
function defaultAdvancedQuery(currentSurah: number): AdvancedQuery {
  return {
    mode: 'phrase',
    match: 'word',
    scope: 'all',
    currentSurah,
    currentFromAyah: null,
    currentToAyah: null,
    surahFrom: null,
    surahTo: null,
    surahFromAyah: null,
    surahToAyah: null,
    applyAyahRangeToAllSurahs: false,
    juzFrom: null,
    juzTo: null,
    hizbFrom: null,
    hizbTo: null,
    phrase: '',
    allWords: '',
    anyWords: '',
    exclude: '',
    unifyAlefMaksura: false,
  };
}

export function useAdvancedSearch({ currentSurah, surahs, scriptId, onNavigateSurah }: AdvancedSearchOptions) {
  // Advanced search is a separate panel: it never feeds the ordinary query
  // above, so the existing phrase/typo/reference behaviour stays unchanged.
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advancedDraft, setAdvancedDraft] = useState<AdvancedQuery>(() =>
    defaultAdvancedQuery(currentSurah)
  );
  const advancedIndexKey = `${scriptId}:${advancedDraft.unifyAlefMaksura ? 'maqsura' : 'strict'}`;
  const [advancedActiveState, setAdvancedActiveState] = useState<{ key: string; index: number }>({
    key: '',
    index: -1,
  });
  const [advancedIndexState, setAdvancedIndexState] = useState<{
    key: string;
    index: AdvancedIndex;
  } | null>(null);
  const [advancedIndexError, setAdvancedIndexError] = useState<string | null>(null);
  const [advancedWarning, setAdvancedWarning] = useState<string | null>(null);
  const [scopeMetadata, setScopeMetadata] = useState<AyahScopeMetadata | null>(null);
  const [scopeMetadataFailed, setScopeMetadataFailed] = useState(false);
  const advancedResultsListRef = useRef<HTMLDivElement>(null);

  // Advanced search scans all installed scripts once, then reuses the offline
  // index. Toggling the alef maqsura option rebuilds only its normalized forms.
  useEffect(() => {
    let active = true;
    loadAdvancedIndex(scriptId, { unifyAlefMaksura: advancedDraft.unifyAlefMaksura })
      .then((loaded) => {
        if (!active) return;
        setAdvancedIndexState({ key: advancedIndexKey, index: loaded });
        setAdvancedIndexError(null);
      })
      .catch(() => { if (active) setAdvancedIndexError(advancedIndexKey); });
    return () => { active = false; };
  }, [scriptId, advancedIndexKey, advancedDraft.unifyAlefMaksura]);

  const advancedIndex = advancedIndexState?.key === advancedIndexKey ? advancedIndexState.index : null;
  const advancedIndexFailed = advancedIndexError === advancedIndexKey;

  // juz/hizbQuarter are read only when the combined scope is opened.
  useEffect(() => {
    if (advancedDraft.scope !== 'combined') return;
    let active = true;
    loadAyahScopeMetadata()
      .then((loaded) => {
        if (!active) return;
        setScopeMetadata(loaded);
        setScopeMetadataFailed(false);
      })
      .catch(() => { if (active) setScopeMetadataFailed(true); });
    return () => { active = false; };
  }, [advancedDraft.scope]);

  // Advanced results are computed only while its panel is open. Its index spans
  // every script but never touches the ordinary results above.
  const advancedQuery = useMemo<AdvancedQuery>(() => ({
    ...advancedDraft,
    currentSurah,
  }), [advancedDraft, currentSurah]);
  const advancedKey = `${scriptId}:${JSON.stringify(advancedQuery)}`;
  const advancedCanSearch = hasAdvancedTerms(advancedQuery);
  const advanced = useMemo(() => {
    if (!advancedOpen || !advancedIndex || !advancedCanSearch) {
      return { results: [] as AdvancedResult[], capped: false };
    }
    return runAdvancedSearch(advancedIndex, advancedQuery, scopeMetadata ?? undefined);
  }, [advancedOpen, advancedIndex, advancedCanSearch, advancedQuery, scopeMetadata]);

  const rangeMessage = (query: AdvancedQuery): string | null => {
    if (query.scope !== 'current') return null;
    const max = surahs[query.currentSurah - 1]?.numberOfAyahs;
    if (!max) return null;
    const parts: string[] = [];
    if (query.currentFromAyah !== null && query.currentFromAyah > max) {
      parts.push(`رقم «من آية» أكبر من عدد آيات هذه السورة (${max}).`);
    }
    if (query.currentToAyah !== null && query.currentToAyah > max) {
      parts.push(`رقم «إلى آية» أكبر من عدد آيات هذه السورة (${max}).`);
    }
    return parts.length > 0 ? parts.join(' ') : null;
  };

  const updateAdvanced = (patch: Partial<AdvancedQuery>) => {
    const { query, labels } = correctAdvancedRanges({ ...advancedDraft, ...patch });
    setAdvancedDraft(query);
    const parts: string[] = [];
    if (labels.length > 0) parts.push(rangeWarningText(labels));
    const maxMsg = rangeMessage(query);
    if (maxMsg) parts.push(maxMsg);
    setAdvancedWarning(parts.length > 0 ? parts.join(' ') : null);
    setAdvancedActiveState({ key: '', index: -1 });
  };

  const clearAdvancedFields = () => {
    // Clears only the advanced panel; the ordinary search box keeps its text.
    setAdvancedDraft(defaultAdvancedQuery(currentSurah));
    setAdvancedWarning(null);
    setScopeMetadataFailed(false);
    setAdvancedActiveState({ key: '', index: -1 });
  };

  const handleAdvancedResultClick = (result: AdvancedResult) => {
    // The reader highlights the matched terms using its existing mechanism.
    onNavigateSurah(result.surahNumber, result.ayahNumber, result.terms.join(' '));
    setAdvancedOpen(false);
    setAdvancedActiveState({ key: '', index: -1 });
  };

  const advancedActiveIndex =
    advancedActiveState.key === advancedKey &&
    advancedActiveState.index >= 0 &&
    advancedActiveState.index < advanced.results.length
      ? advancedActiveState.index
      : -1;

  const setAdvancedActiveIndex = (nextIndex: number) => {
    setAdvancedActiveState({ key: advancedKey, index: nextIndex });
  };

  useEffect(() => {
    if (!advancedOpen || advancedActiveIndex < 0) return;
    const activeItem = advancedResultsListRef.current?.querySelector<HTMLElement>(
      `[data-advanced-result-index="${advancedActiveIndex}"]`
    );
    activeItem?.scrollIntoView({ block: 'nearest' });
  }, [advancedOpen, advancedActiveIndex]);

  return {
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
  };
}
