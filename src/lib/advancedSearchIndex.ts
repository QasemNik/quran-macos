import { QURAN_SCRIPTS, DEFAULT_SCRIPT_ID, loadScriptTexts } from '@/lib/quranScripts';
import type { QuranScriptId } from '@/types/quran';
import {
  compactAdvancedText,
  loadSearchIndex,
  normalizeAdvancedSearch,
  type AdvancedNormalizeOptions,
} from '@/lib/quranData';

/**
 * Advanced-search index built from every installed rasm at once, while keeping
 * the active script's text for display. Searching never depends on the script
 * the reader currently shows, and each ayah is represented only once.
 */
export interface AdvancedIndex {
  /** Ayah text of the currently displayed script, used for results and highlighting. */
  texts: string[][];
  /** Distinct normalized variants of each ayah, collected from all scripts. */
  compact: string[][][];
  /** Distinct normalized words of each ayah, collected from all scripts. */
  words: string[][][];
  /** Per surah: all variants joined in ayah order, for phrases spanning ayahs. */
  joined: string[];
  /** Per surah: offset of each ayah inside `joined`. */
  starts: number[][];
  /** Per surah: owning ayah of every character inside `joined`. */
  owners: number[][];
  /** Per surah: all word variants joined in ayah order. */
  flatWords: string[][];
  /** Per surah: owning ayah of every word inside `flatWords`. */
  flatOwners: number[][];
}

/**
 * Builds the search view from the texts of all supported scripts.
 * `activeScriptIndex` selects which script supplies the displayed text.
 */
export function buildAdvancedIndex(
  textsByScript: string[][][],
  activeScriptIndex = 0,
  options?: AdvancedNormalizeOptions
): AdvancedIndex {
  const active = textsByScript[activeScriptIndex] ?? textsByScript[0] ?? [];

  const compact = active.map((ayahs, surah) => ayahs.map((_, ayah) => {
    const variants = new Set<string>();
    for (const texts of textsByScript) {
      const text = texts[surah]?.[ayah];
      if (typeof text === 'string' && text) variants.add(compactAdvancedText(text, options));
    }
    variants.delete('');
    return [...variants];
  }));

  // Keep every script's words in their original order, including repeats:
  // phrase search needs consecutive words, and an ayah may repeat a word.
  const words = active.map((ayahs, surah) => ayahs.map((_, ayah) => {
    const variants: string[] = [];
    for (const texts of textsByScript) {
      const text = texts[surah]?.[ayah];
      if (typeof text !== 'string' || !text) continue;
      for (const word of normalizeAdvancedSearch(text, options).split(' ')) {
        if (word) variants.push(word);
      }
    }
    return variants;
  }));

  const starts: number[][] = [];
  const owners: number[][] = [];
  const joined: string[] = [];
  const flatOwners: number[][] = [];
  const flatWords: string[][] = [];

  compact.forEach((surah) => {
    const surahStarts: number[] = [];
    const surahOwners: number[] = [];
    let surahJoined = '';
    surah.forEach((variants, ayah) => {
      surahStarts.push(surahJoined.length);
      for (const part of variants) {
        surahJoined += part;
        for (let i = 0; i < part.length; i += 1) surahOwners.push(ayah);
      }
    });
    joined.push(surahJoined);
    starts.push(surahStarts);
    owners.push(surahOwners);
  });

  words.forEach((surah) => {
    const surahWords: string[] = [];
    const surahOwners: number[] = [];
    surah.forEach((variants, ayah) => {
      for (const word of variants) {
        surahWords.push(word);
        surahOwners.push(ayah);
      }
    });
    flatWords.push(surahWords);
    flatOwners.push(surahOwners);
  });

  return {
    texts: active,
    compact,
    words,
    joined,
    starts,
    owners,
    flatWords,
    flatOwners,
  };
}

const cache = new Map<string, Promise<AdvancedIndex>>();

async function loadAllTexts(): Promise<string[][][]> {
  return Promise.all(QURAN_SCRIPTS.map((script) => (
    script.id === DEFAULT_SCRIPT_ID
      ? loadSearchIndex(script.id).then((index) => index.texts)
      : loadScriptTexts(script.id).then((texts) => texts.surahs)
  )));
}

/** Loads every installed rasm once per option combination; later calls are offline. */
export function loadAdvancedIndex(
  activeScriptId: QuranScriptId,
  options?: AdvancedNormalizeOptions
): Promise<AdvancedIndex> {
  const activeIndex = Math.max(0, QURAN_SCRIPTS.findIndex((script) => script.id === activeScriptId));
  const key = `${activeScriptId}:${options?.unifyAlefMaksura === true ? 'maqsura' : 'strict'}`;
  let request = cache.get(key);
  if (!request) {
    request = loadAllTexts()
      .then((texts) => buildAdvancedIndex(texts, activeIndex, options))
      .catch((error: unknown) => {
        cache.delete(key);
        throw error;
      });
    cache.set(key, request);
  }
  return request;
}
