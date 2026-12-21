import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { SurahMeta, SurahEdition, AppSettings } from '@/types/quran';
import { fetchSurahList, fetchSurah } from '@/lib/quranData';
import { recordAyahSearch } from '@/lib/viewStats';
import { addHistory } from '@/lib/history';
import { getLastReadPosition, saveLastReadPosition } from '@/lib/lastRead';

type ScriptId = AppSettings['scriptId'];

/** Owns the surah catalogue, the loaded edition and all navigation around them. */
export function useQuranSession(
  scriptId: ScriptId,
  setSearchQuery: Dispatch<SetStateAction<string>>,
) {
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [currentSurah, setCurrentSurah] = useState<number | null>(null);
  const [loadedSurahNumber, setLoadedSurahNumber] = useState<number | null>(null);
  const [surahData, setSurahData] = useState<SurahEdition[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(false);
  const [listRetry, setListRetry] = useState(0);
  const [surahRetry, setSurahRetry] = useState(0);
  const [targetAyah, setTargetAyah] = useState<number | null>(null);
  const pendingTargetRef = useRef<number | null>(null);
  // The surah whose text was last rendered; a script change reloads the same
  // surah and must not reset the saved last-read ayah to 1.
  const loadedSurahRef = useRef<number | null>(null);

  // Load the surah catalogue independently so a failure can be retried without a page refresh.
  useEffect(() => {
    let active = true;
    fetchSurahList()
      .then((list) => {
        if (!active) return;
        setSurahs(list);
        setCurrentSurah((current) => {
          if (current !== null) return current;
          const lastRead = getLastReadPosition();
          const lastReadSurah = lastRead ? list.find((item) => item.number === lastRead.surah) : undefined;
          if (lastRead && lastReadSurah && lastRead.ayah <= lastReadSurah.numberOfAyahs) {
            pendingTargetRef.current = lastRead.ayah;
            return lastRead.surah;
          }
          pendingTargetRef.current = null;
          return 1;
        });
      })
      .catch(() => {
        if (!active) return;
        setListError(true);
      })
      .finally(() => {
        if (active) setListLoading(false);
      });
    return () => {
      active = false;
    };
  }, [listRetry]);

  // Ignore stale requests: fast navigation must never let an older response replace the selected surah.
  useEffect(() => {
    if (currentSurah === null) return;
    let active = true;
    fetchSurah(currentSurah, scriptId)
      .then((data) => {
        if (!active) return;
        const sameSurah = loadedSurahRef.current === currentSurah;
        loadedSurahRef.current = currentSurah;
        setSurahData(data);
        setLoadedSurahNumber(currentSurah);
        setError(null);
        setLoading(false);
        if (pendingTargetRef.current !== null) {
          const ayah = pendingTargetRef.current;
          setTargetAyah(ayah);
          saveLastReadPosition(currentSurah, ayah);
          pendingTargetRef.current = null;
        } else if (!sameSurah) {
          saveLastReadPosition(currentSurah, 1);
        }
      })
      .catch(() => {
        if (!active) return;
        setError('load-surah-failed');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentSurah, surahRetry, scriptId]);

  const handleSelectSurah = useCallback((n: number) => {
    pendingTargetRef.current = null;
    if (n !== currentSurah) {
      setLoading(n !== loadedSurahNumber);
      setError(null);
      setTargetAyah(null);
      setCurrentSurah(n);
    }
    // Keep the surah menu open so the user can jump to an ayah right after.
    setSearchQuery('');
  }, [currentSurah, loadedSurahNumber, setSearchQuery]);

  const handleNavigateSurah = useCallback((surahNumber: number, ayahNumber?: number, query?: string, record = true) => {
    if (query) setSearchQuery(query);
    if (record && query && ayahNumber !== undefined) {
      recordAyahSearch(surahNumber, ayahNumber);
      addHistory(surahNumber, ayahNumber, query);
    }
    if (surahNumber !== loadedSurahNumber) {
      // A request for this destination may already be in flight. Update its
      // pending target instead of trying to scroll the still-visible old surah.
      setLoading(true);
      setError(null);
      setTargetAyah(null);
      pendingTargetRef.current = ayahNumber ?? null;
      if (surahNumber !== currentSurah) setCurrentSurah(surahNumber);
    } else {
      // Navigating back to the already displayed surah cancels any pending
      // destination and can use its retained data immediately.
      pendingTargetRef.current = null;
      if (currentSurah !== surahNumber) {
        setCurrentSurah(surahNumber);
        setLoading(false);
        setError(null);
      }
      if (ayahNumber !== undefined) {
        setTargetAyah(null);
        window.setTimeout(() => setTargetAyah(ayahNumber), 50);
      }
    }
  }, [currentSurah, loadedSurahNumber, setSearchQuery]);

  const handleRetrySurah = useCallback(() => {
    setLoading(true);
    setError(null);
    setSurahRetry((value) => value + 1);
  }, []);

  const retryList = useCallback(() => {
    setListLoading(true);
    setListError(false);
    setListRetry((value) => value + 1);
  }, []);

  // Keep the metadata paired with the data currently on screen while a different
  // surah is loading. The old reader remains usable until the new data is ready.
  const displayedSurahNumber = loadedSurahNumber ?? currentSurah;
  const surahMeta = displayedSurahNumber
    ? surahs.find((surah) => surah.number === displayedSurahNumber) ?? null
    : null;

  const handlePrev = useCallback(() => {
    const base = currentSurah ?? displayedSurahNumber;
    pendingTargetRef.current = null;
    if (base && base > 1) {
      setLoading(true);
      setError(null);
      setTargetAyah(null);
      setCurrentSurah(base - 1);
    }
    setSearchQuery('');
  }, [currentSurah, displayedSurahNumber, setSearchQuery]);

  const handleNext = useCallback(() => {
    const base = currentSurah ?? displayedSurahNumber;
    pendingTargetRef.current = null;
    if (base && base < 114) {
      setLoading(true);
      setError(null);
      setTargetAyah(null);
      setCurrentSurah(base + 1);
    }
    setSearchQuery('');
  }, [currentSurah, displayedSurahNumber, setSearchQuery]);

  return {
    surahs,
    currentSurah,
    loadedSurahNumber,
    listLoading,
    listError,
    retryList,
    surahData,
    loading,
    setLoading,
    error,
    setError,
    retrySurah: handleRetrySurah,
    displayedSurahNumber,
    surahMeta,
    targetAyah,
    selectSurah: handleSelectSurah,
    navigateSurah: handleNavigateSurah,
    prevSurah: handlePrev,
    nextSurah: handleNext,
  };
}

/** Preload adjacent surahs after the current one has rendered. */
export function useSurahPreload(currentSurah: number | null, loadedSurahNumber: number | null, scriptId: ScriptId) {
  useEffect(() => {
    if (currentSurah === null || loadedSurahNumber !== currentSurah) return;
    const timer = window.setTimeout(() => {
      if (currentSurah > 1) void fetchSurah(currentSurah - 1, scriptId).catch(() => undefined);
      if (currentSurah < 114) void fetchSurah(currentSurah + 1, scriptId).catch(() => undefined);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [currentSurah, loadedSurahNumber, scriptId]);
}
