import { normalizeAdvancedSearch } from '@/lib/quranData';
import type { AdvancedIndex } from '@/lib/advancedSearchIndex';
import type { AyahScopeMetadata } from '@/lib/advancedScope';

export type AdvancedMode = 'phrase' | 'all' | 'any';
export type AdvancedMatch = 'word' | 'letters';
export type AdvancedScope = 'all' | 'current' | 'surah' | 'combined';

export interface AdvancedQuery {
  mode: AdvancedMode;
  match: AdvancedMatch;
  scope: AdvancedScope;
  currentSurah: number;
  /** optional ayah range inside the current surah; null means no boundary */
  currentFromAyah: number | null;
  currentToAyah: number | null;
  /** first surah, and an optional second surah for an inclusive surah range; null means all surahs */
  surahFrom: number | null;
  surahTo: number | null;
  /** optional ayah range: by default the first boundary applies to the first surah and the last to the final surah */
  surahFromAyah: number | null;
  surahToAyah: number | null;
  /** when true, the same ayah range is applied to every surah in the selected surah range */
  applyAyahRangeToAllSurahs: boolean;
  /** combined scope: optional juz range (1..30); reuses the surah range above */
  juzFrom: number | null;
  juzTo: number | null;
  /** combined scope: optional hizb quarter range (1..240, the data's hizbQuarter) */
  hizbFrom: number | null;
  hizbTo: number | null;
  phrase: string;
  allWords: string;
  anyWords: string;
  exclude: string;
  /** Optional: fold ى to ي. Off by default; ا/أ/إ/آ/ٱ and Persian ی are always folded. */
  unifyAlefMaksura: boolean;
}

/** Ranges that must never end before they start; a reversed pair is corrected in the UI. */
export type AdvancedRangeKey =
  | 'currentFromAyah' | 'currentToAyah'
  | 'surahFrom' | 'surahTo'
  | 'surahFromAyah' | 'surahToAyah'
  | 'juzFrom' | 'juzTo'
  | 'hizbFrom' | 'hizbTo';

const ADVANCED_RANGE_PAIRS: [AdvancedRangeKey, AdvancedRangeKey, string][] = [
  ['currentFromAyah', 'currentToAyah', 'الآيات'],
  ['surahFrom', 'surahTo', 'السور'],
  ['surahFromAyah', 'surahToAyah', 'الآيات'],
  ['juzFrom', 'juzTo', 'الأجزاء'],
  ['hizbFrom', 'hizbTo', 'أرباع الأحزاب'],
];

/** Swaps reversed ranges and reports which ones were corrected. */
export function correctAdvancedRanges(query: AdvancedQuery): { query: AdvancedQuery; labels: string[] } {
  const next = { ...query };
  const labels: string[] = [];
  for (const [fromKey, toKey, label] of ADVANCED_RANGE_PAIRS) {
    const from = next[fromKey];
    const to = next[toKey];
    if (from !== null && to !== null && from > to) {
      next[fromKey] = to;
      next[toKey] = from;
      labels.push(label);
    }
  }
  return { query: next, labels };
}

/** Arabic warning shown after any reversed range was corrected. */
export function rangeWarningText(labels: string[]): string {
  return `تنبيه: تم تصحيح ترتيب ${labels.join(' و')} (من ≤ إلى).`;
}

export interface AdvancedResult {
  surahNumber: number;
  ayahNumber: number;
  /** last ayah when a phrase continues across ayahs */
  lastAyah?: number;
  /** text in the script currently selected for display */
  text: string;
  terms: string[];
  score: number;
}

const MAX_RESULTS = 200;
const MIN_LETTER_TERM = 2;

function tokens(text: string, query: AdvancedQuery): string[] {
  return normalizeAdvancedSearch(text, query).split(' ').filter(Boolean);
}

function phraseTerm(text: string, query: AdvancedQuery): string {
  return normalizeAdvancedSearch(text, query).replace(/ /g, '');
}

/** True when the panel has at least one positive term to search for. */
export function hasAdvancedTerms(query: AdvancedQuery): boolean {
  if (query.mode === 'phrase') return phraseTerm(query.phrase, query).length > 0;
  const field = query.mode === 'all' ? query.allWords : query.anyWords;
  return tokens(field, query).length > 0;
}

interface AyahRange {
  /** zero-based surah index */
  surah: number;
  /** zero-based, inclusive ayah bounds */
  first: number;
  last: number;
}

function clamp(value: number | null, min: number, max: number, fallback: number): number {
  if (value === null || !Number.isInteger(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function orderedBounds(
  from: number | null,
  to: number | null,
  min: number,
  max: number
): [number, number] {
  let first = from === null ? min : clamp(from, min, max, min);
  let last = to === null ? max : clamp(to, min, max, max);
  if (first > last) [first, last] = [last, first];
  return [first, last];
}

/** Inclusive surah numbers selected by the panel; a null `surahFrom` means every surah. */
function selectedSurahs(query: AdvancedQuery, total: number): [number, number] {
  let from = query.surahFrom === null ? 1 : clamp(query.surahFrom, 1, total, 1);
  let to = query.surahTo === null
    ? (query.surahFrom === null ? total : from)
    : clamp(query.surahTo, 1, total, from);
  if (to < from) [from, to] = [to, from];
  return [from, to];
}

/**
 * Ayah bounds inside one surah. The default keeps the established boundary
 * behaviour (from → first surah, to → last surah); the opt-in applies the same
 * range to every selected surah so middle surahs no longer stay unrestricted.
 */
function surahAyahBounds(
  query: AdvancedQuery,
  number: number,
  from: number,
  to: number,
  count: number
): [number, number] {
  let first = 1;
  let last = count;
  if (query.applyAyahRangeToAllSurahs) {
    first = clamp(query.surahFromAyah, 1, count, 1);
    last = clamp(query.surahToAyah, 1, count, count);
  } else {
    if (number === from) first = clamp(query.surahFromAyah, 1, count, 1);
    if (number === to) last = clamp(query.surahToAyah, 1, count, count);
  }
  if (first > last) [first, last] = [last, first];
  return [first, last];
}

/**
 * Combined scope: surah AND juz AND hizbQuarter must all allow the ayah.
 * Each surah is split into contiguous allowed runs so a phrase can only cross
 * consecutive ayahs that are all inside every selected range.
 */
function combinedRanges(
  query: AdvancedQuery,
  index: AdvancedIndex,
  metadata: AyahScopeMetadata
): AyahRange[] {
  const total = index.texts.length;
  const [from, to] = selectedSurahs(query, total);
  const [juzFirst, juzLast] = orderedBounds(query.juzFrom, query.juzTo, 1, 30);
  const [hizbFirst, hizbLast] = orderedBounds(query.hizbFrom, query.hizbTo, 1, 240);

  const ranges: AyahRange[] = [];
  for (let number = from; number <= to; number += 1) {
    const surah = number - 1;
    const juzs = metadata.juz[surah] ?? [];
    const hizbs = metadata.hizbQuarter[surah] ?? [];
    const count = Math.min(index.texts[surah].length, juzs.length, hizbs.length);
    const [first, last] = surahAyahBounds(query, number, from, to, count);

    let runStart = -1;
    for (let ayah = first; ayah <= last + 1; ayah += 1) {
      const allowed = ayah <= last &&
        juzs[ayah - 1] >= juzFirst && juzs[ayah - 1] <= juzLast &&
        hizbs[ayah - 1] >= hizbFirst && hizbs[ayah - 1] <= hizbLast;
      if (allowed) {
        if (runStart < 0) runStart = ayah;
      } else if (runStart >= 0) {
        ranges.push({ surah, first: runStart - 1, last: ayah - 2 });
        runStart = -1;
      }
    }
  }
  return ranges;
}

/** Resolves the scope into inclusive ayah ranges; every boundary is optional. */
function scopeRanges(
  query: AdvancedQuery,
  index: AdvancedIndex,
  metadata?: AyahScopeMetadata
): AyahRange[] {
  const total = index.texts.length;
  if (total === 0) return [];

  if (query.scope === 'combined') {
    // Fail closed until the offline metadata is available.
    return metadata ? combinedRanges(query, index, metadata) : [];
  }

  if (query.scope === 'current') {
    const surah = clamp(query.currentSurah, 1, total, 1) - 1;
    const count = index.texts[surah].length;
    const [first, last] = orderedBounds(query.currentFromAyah, query.currentToAyah, 1, count);
    return [{ surah, first: first - 1, last: last - 1 }];
  }

  if (query.scope === 'surah') {
    const [from, to] = selectedSurahs(query, total);

    const ranges: AyahRange[] = [];
    for (let number = from; number <= to; number += 1) {
      const surah = number - 1;
      const count = index.texts[surah].length;
      const [first, last] = surahAyahBounds(query, number, from, to, count);
      ranges.push({ surah, first: first - 1, last: last - 1 });
    }
    return ranges;
  }

  return index.texts.map((ayahs, surah) => ({ surah, first: 0, last: ayahs.length - 1 }));
}

function matchesTerm(
  index: AdvancedIndex,
  surah: number,
  ayah: number,
  term: string,
  query: AdvancedQuery
): boolean {
  if (query.match === 'word') return index.words[surah][ayah].includes(term);
  return index.compact[surah][ayah].some((variant) => variant.includes(term));
}

function isExcluded(
  index: AdvancedIndex,
  surah: number,
  first: number,
  last: number,
  excludes: string[],
  query: AdvancedQuery
): boolean {
  if (excludes.length === 0) return false;
  for (let ayah = first; ayah <= last; ayah += 1) {
    if (excludes.some((term) => matchesTerm(index, surah, ayah, term, query))) return true;
  }
  return false;
}

/**
 * Advanced, ayah-level search. It is completely separate from the ordinary
 * search in `searchAyahs`; the two never share query parsing or ranking.
 * The index holds normalized variants of every supported script, so the result
 * is independent of the script selected for display.
 */
export function runAdvancedSearch(
  index: AdvancedIndex,
  query: AdvancedQuery,
  metadata?: AyahScopeMetadata
): { results: AdvancedResult[]; capped: boolean } {
  const results: AdvancedResult[] = [];
  const seen = new Set<string>();
  if (!hasAdvancedTerms(query)) return { results, capped: false };

  const ranges = scopeRanges(query, index, metadata);
  const match = query.match;
  const excludes = tokens(query.exclude, query).filter((term) =>
    match === 'word' || term.length >= MIN_LETTER_TERM
  );

  const add = (
    surah: number,
    ayah: number,
    lastAyah: number | undefined,
    terms: string[],
    score: number
  ) => {
    const key = `${surah}:${ayah}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({
      surahNumber: surah + 1,
      ayahNumber: ayah + 1,
      lastAyah: lastAyah === undefined ? undefined : lastAyah + 1,
      text: index.texts[surah][ayah],
      terms,
      score,
    });
  };

  if (query.mode === 'phrase') {
    const phrase = phraseTerm(query.phrase, query);
    if (!phrase || (match === 'letters' && phrase.length < MIN_LETTER_TERM)) {
      return { results, capped: false };
    }

    if (match === 'letters') {
      for (const range of ranges) {
        const s = range.surah;
        const joined = index.joined[s];
        const starts = index.starts[s];
        const owners = index.owners[s];
        for (let pos = joined.indexOf(phrase); pos !== -1; ) {
          const endPos = pos + phrase.length - 1;
          const first = owners[pos];
          const last = owners[endPos];
          if (first !== undefined && last !== undefined && first >= range.first && last <= range.last) {
            if (!isExcluded(index, s, first, last, excludes, query)) {
              // Highlight the typed pieces; a compact phrase can cross ayahs.
              add(s, first, last > first ? last : undefined, tokens(query.phrase, query), 1000);
            }
          }
          const next = starts[first + 1];
          pos = next === undefined ? -1 : joined.indexOf(phrase, next);
        }
      }
    } else {
      const phraseWords = tokens(query.phrase, query);
      for (const range of ranges) {
        const s = range.surah;
        const flat = index.flatWords[s];
        const owners = index.flatOwners[s];
        for (let i = 0; i + phraseWords.length <= flat.length; i += 1) {
          if (!phraseWords.every((word, offset) => flat[i + offset] === word)) continue;
          const first = owners[i];
          const last = owners[i + phraseWords.length - 1];
          if (first < range.first || last > range.last) continue;
          if (!isExcluded(index, s, first, last, excludes, query)) {
            add(s, first, last > first ? last : undefined, phraseWords, 1000);
          }
        }
      }
    }
  } else {
    const positives = tokens(query.mode === 'all' ? query.allWords : query.anyWords, query)
      .filter((term) => match === 'word' || term.length >= MIN_LETTER_TERM);
    if (positives.length === 0) return { results, capped: false };
    for (const range of ranges) {
      const s = range.surah;
      for (let a = range.first; a <= range.last; a += 1) {
        const matched = positives.filter((term) => matchesTerm(index, s, a, term, query));
        if (query.mode === 'all' && matched.length !== positives.length) continue;
        if (query.mode === 'any' && matched.length === 0) continue;
        if (isExcluded(index, s, a, a, excludes, query)) continue;
        add(s, a, undefined, matched, query.mode === 'all' ? 100 + matched.length : matched.length);
      }
    }
  }

  results.sort((left, right) =>
    right.score - left.score ||
    left.surahNumber - right.surahNumber ||
    left.ayahNumber - right.ayahNumber
  );
  const capped = results.length > MAX_RESULTS;
  return { results: results.slice(0, MAX_RESULTS), capped };
}
