import { useEffect, useState } from 'react';
import type { QuranScriptId, SurahMeta } from '@/types/quran';
import { fetchSurah, fetchSurahList } from '@/lib/quranData';

export interface SurahDisplayData {
  meta: SurahMeta;
  ayahs: string[];
}

type LoadState =
  | { key: string; status: 'loaded'; data: Record<number, SurahDisplayData> }
  | { key: string; status: 'error' };

interface Options {
  isOpen: boolean;
  surahNumbersKey: string;
  scriptId: QuranScriptId;
}

/**
 * Bookmark entries only store IDs, so display labels are loaded from the
 * canonical files and reloaded when the chosen script changes.
 */
export function useBookmarkedSurahDisplay({ isOpen, surahNumbersKey, scriptId }: Options) {
  const loadKey = `${scriptId}:${surahNumbersKey}`;
  const [loadState, setLoadState] = useState<LoadState | null>(null);

  const loading = Boolean(isOpen && surahNumbersKey && loadState?.key !== loadKey);
  const loadError = Boolean(surahNumbersKey && loadState?.key === loadKey && loadState.status === 'error');
  const displaySurahData = loadState?.key === loadKey && loadState.status === 'loaded'
    ? loadState.data
    : {};

  useEffect(() => {
    if (!isOpen || !surahNumbersKey) return;

    let active = true;
    const numbers = surahNumbersKey.split(',').map(Number);

    Promise.all([
      fetchSurahList(),
      ...numbers.map(async (number) => ({
        number,
        data: await fetchSurah(number, scriptId),
      })),
    ])
      .then((results) => {
        if (!active) return;

        const list = results[0] as SurahMeta[];
        const entries = results.slice(1) as Array<{
          number: number;
          data: Awaited<ReturnType<typeof fetchSurah>>;
        }>;
        const next: Record<number, SurahDisplayData> = {};

        for (const entry of entries) {
          const meta = list[entry.number - 1];
          const edition = entry.data[0];
          if (meta && edition) {
            next[entry.number] = {
              meta,
              ayahs: edition.ayahs.map((ayah) => ayah.text),
            };
          }
        }

        setLoadState({ key: loadKey, status: 'loaded', data: next });
      })
      .catch(() => {
        if (active) setLoadState({ key: loadKey, status: 'error' });
      });

    return () => {
      active = false;
    };
  }, [isOpen, loadKey, surahNumbersKey, scriptId]);

  return { loading, loadError, displaySurahData };
}
