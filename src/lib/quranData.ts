import type { SurahMeta, SurahEdition, AppSettings, QuranScriptId } from '@/types/quran';
import { DEFAULT_SCRIPT_ID, isQuranScriptId, loadScriptTexts } from './quranScripts';
import { DEFAULT_QURAN_FONT_ID, normalizeQuranFontId } from './quranFonts';

let surahListPromise: Promise<SurahMeta[]> | null = null;
const surahCache = new Map<number, Promise<SurahEdition[]>>();
const scriptedSurahCache = new Map<string, Promise<SurahEdition[]>>();

export async function fetchSurahList(): Promise<SurahMeta[]> {
  if (!surahListPromise) {
    surahListPromise = fetch(`${import.meta.env.BASE_URL}data/surahs.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load surah list (${res.status})`);
        const data: unknown = await res.json();
        if (!Array.isArray(data) || data.length !== 114) throw new Error('Invalid surah catalogue');
        return data as SurahMeta[];
      })
      .catch((error: unknown) => {
        surahListPromise = null;
        throw error;
      });
  }
  return surahListPromise;
}

function fetchBaseSurah(surahNumber: number): Promise<SurahEdition[]> {
  let request = surahCache.get(surahNumber);
  if (!request) {
    request = fetch(`${import.meta.env.BASE_URL}data/surah_${String(surahNumber).padStart(3, '0')}.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load surah ${surahNumber} (${res.status})`);
        const data: unknown = await res.json();
        if (!Array.isArray(data) || !data[0] || !Array.isArray(data[0].ayahs)) {
          throw new Error(`Invalid data for surah ${surahNumber}`);
        }
        return data as SurahEdition[];
      })
      .catch((error: unknown) => {
        surahCache.delete(surahNumber);
        throw error;
      });
    surahCache.set(surahNumber, request);
  }
  return request;
}

export async function fetchSurah(
  surahNumber: number,
  scriptId: QuranScriptId = DEFAULT_SCRIPT_ID,
): Promise<SurahEdition[]> {
  if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    throw new RangeError(`Invalid surah number: ${surahNumber}`);
  }
  if (!isQuranScriptId(scriptId)) throw new RangeError(`Invalid Quran script: ${String(scriptId)}`);
  if (scriptId === DEFAULT_SCRIPT_ID) return fetchBaseSurah(surahNumber);

  const cacheKey = `${scriptId}:${surahNumber}`;
  let request = scriptedSurahCache.get(cacheKey);
  if (!request) {
    request = Promise.all([fetchBaseSurah(surahNumber), loadScriptTexts(scriptId)])
      .then(([base, script]) => {
        const edition = base[0];
        const texts = script.surahs[surahNumber - 1];
        if (!texts || texts.length !== edition.ayahs.length) {
          throw new Error(`Script ${scriptId} does not match surah ${surahNumber}`);
        }
        const next: SurahEdition = {
          ...edition,
          ayahs: edition.ayahs.map((ayah, index) => ({ ...ayah, text: texts[index] })),
        };
        if (surahNumber === 1 || surahNumber === 9) delete next.bismillah;
        else next.bismillah = script.bismillah;
        return [next, ...base.slice(1)];
      })
      .catch((error: unknown) => {
        scriptedSurahCache.delete(cacheKey);
        throw error;
      });
    scriptedSurahCache.set(cacheKey, request);
  }
  return request;
}

/** Text of one ayah. The data files are already clean (see tools/build_data.py), so it is used as is. */
export function getAyahText(surah: SurahEdition[], ayahIndex: number): string {
  return surah[0].ayahs[ayahIndex].text;
}

export const DEFAULT_SETTINGS: AppSettings = {
  fontSize: 28,
  theme: 'system',
  scriptId: DEFAULT_SCRIPT_ID,
  quranFontId: DEFAULT_QURAN_FONT_ID,
  copyNumberStyle: 'plain',
  omitLastAyahNumber: true,
  copyReferenceStyle: 'indesignFootnote',
  copyAyahBracketStyle: 'curly',
};

const STORAGE_KEY = 'quran-reader-settings';
const COPY_STYLES: AppSettings['copyNumberStyle'][] = ['plain', 'brackets', 'none'];
const COPY_REFERENCE_STYLES: AppSettings['copyReferenceStyle'][] = ['inline', 'wordFootnote', 'indesignFootnote', 'none'];
const COPY_AYAH_BRACKET_STYLES: AppSettings['copyAyahBracketStyle'][] = ['curly', 'ornate', 'none'];

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    // Older builds had a separate-line reference option; migrate it to the closest current mode.
    // A separate text line was not a real footnote, so the new default is inline reference.
    if (parsed.copyReferenceStyle === 'footer' || parsed.copyReferenceStyle === 'separateLine') {
      parsed.copyReferenceStyle = 'inline';
    }

    const requestedFontSize = Number(parsed.fontSize);
    const settings: AppSettings = {
      // This edition ships with the Arabic interface only.
      theme:
        parsed.theme === 'dark' ||
        parsed.theme === 'light' ||
        parsed.theme === 'system' ||
        parsed.theme === 'pine-night' ||
        parsed.theme === 'lapis-night' ||
        parsed.theme === 'spiritual-green' ||
        parsed.theme === 'spiritual-green-light' ||
        parsed.theme === 'royal-blue-gold' ||
        parsed.theme === 'midnight-gold'
          ? parsed.theme
          : DEFAULT_SETTINGS.theme,
      fontSize: Number.isFinite(requestedFontSize)
        ? Math.min(56, Math.max(16, Math.round(requestedFontSize / 2) * 2))
        : DEFAULT_SETTINGS.fontSize,
      scriptId: isQuranScriptId(parsed.scriptId)
        ? parsed.scriptId
        : DEFAULT_SETTINGS.scriptId,
      quranFontId: normalizeQuranFontId(parsed.quranFontId)
        ?? DEFAULT_SETTINGS.quranFontId,
      copyNumberStyle: COPY_STYLES.includes(parsed.copyNumberStyle as AppSettings['copyNumberStyle'])
        ? (parsed.copyNumberStyle as AppSettings['copyNumberStyle'])
        : DEFAULT_SETTINGS.copyNumberStyle,
      omitLastAyahNumber: typeof parsed.omitLastAyahNumber === 'boolean'
        ? parsed.omitLastAyahNumber
        : DEFAULT_SETTINGS.omitLastAyahNumber,
      copyReferenceStyle: COPY_REFERENCE_STYLES.includes(parsed.copyReferenceStyle as AppSettings['copyReferenceStyle'])
        ? (parsed.copyReferenceStyle as AppSettings['copyReferenceStyle'])
        : DEFAULT_SETTINGS.copyReferenceStyle,
      copyAyahBracketStyle: COPY_AYAH_BRACKET_STYLES.includes(parsed.copyAyahBracketStyle as AppSettings['copyAyahBracketStyle'])
        ? (parsed.copyAyahBracketStyle as AppSettings['copyAyahBracketStyle'])
        : DEFAULT_SETTINGS.copyAyahBracketStyle,
    };
    return settings;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

/** Converts Arabic-Indic (٠–٩) and Persian (۰–۹) digits to ASCII digits. */
export function toAsciiDigits(text: string): string {
  return text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

// ── Search normalization ──────────────────────────────────────────────

/** Marks and tatweel that are ignored when searching (harakat, Quranic signs, tatweel) */
function isIgnorable(code: number): boolean {
  return (
    (code >= 0x610 && code <= 0x61a) ||
    (code >= 0x64b && code <= 0x65f) ||
    code === 0x670 ||
    (code >= 0x6d6 && code <= 0x6e0) ||
    (code >= 0x8d6 && code <= 0x8e1) ||
    code === 0x640
  );
}

/** Letter variants that count as the same letter (Arabic / Persian keyboards) */
const ALWAYS_LETTER_MAP: Record<string, string> = {
  '\u06A9': '\u0643', // Persian kaf ک
  '\u0624': '\u0648', // ؤ
  '\u0629': '\u0647', // ة
};

// Legacy equivalence used by the ordinary search only. Advanced search has its
// own strict normalizer below and never uses these broad letter mergers.
const ALEF_YAA_MAP: Record<string, string> = {
  // Alef variants -> ا
  '\u0622': '\u0627', // آ
  '\u0623': '\u0627', // أ
  '\u0625': '\u0627', // إ
  '\u0671': '\u0627', // ٱ
  '\u0672': '\u0627', // ٲ
  '\u0673': '\u0627', // ٳ
  // Yaa variants -> ي
  '\u0649': '\u064A', // ى
  '\u06CC': '\u064A', // Persian yeh ی
  '\u0626': '\u064A', // ئ
  '\u06CD': '\u064A', // ۍ
  '\u06D0': '\u064A', // ې
};

export interface NormalizeOptions {
  /** Fold alef/yaa variants to ا/ي. Default: true (keeps existing behavior). */
  normalizeAlefYaa?: boolean;
}

const LETTER_RE = /\p{L}/u;

/** Normalized form of one character; '' when it is ignored (marks, digits, brackets, punctuation...) */
function normChar(ch: string, options?: NormalizeOptions): string {
  // Default keeps existing behavior (fold alef/yaa variants).
  const alefYaa = options?.normalizeAlefYaa !== false;
  const mapped = (alefYaa ? ALEF_YAA_MAP[ch] : undefined) ?? ALWAYS_LETTER_MAP[ch];
  if (mapped) return mapped;
  if (ch === '\u0621' || isIgnorable(ch.charCodeAt(0)) || !LETTER_RE.test(ch)) return '';
  return ch.toLowerCase();
}

/** Letters only, one space between words: "قُلْ هُوَ اللَّهُ أَحَدٌ )" and "قل هو الله احد" are the same. */
export function normalizeSearch(text: string, options?: NormalizeOptions): string {
  let out = '';
  let pendingSpace = false;
  for (const ch of text) {
    if (/\s/.test(ch)) {
      pendingSpace = out.length > 0;
      continue;
    }
    const n = normChar(ch, options);
    if (!n) continue;
    if (pendingSpace) {
      out += ' ';
      pendingSpace = false;
    }
    out += n;
  }
  return out;
}

/** Removes the marks of a word but keeps its letters as written (used to show suggestions). */
export function stripMarks(word: string): string {
  let out = '';
  for (const ch of word) if (!isIgnorable(ch.charCodeAt(0))) out += ch;
  return out;
}

/** Normalized text without spaces: spaces are ignored when searching (typos like "أ فحسب" still match). */
function compactText(original: string, options?: NormalizeOptions): { text: string; toOrig: number[] } {
  let text = '';
  const toOrig: number[] = [];
  for (let i = 0; i < original.length; i++) {
    const n = normChar(original[i], options);
    if (!n) continue;
    text += n;
    toOrig.push(i);
  }
  return { text, toOrig };
}

/** Same normalization as compactText, without building the source-position map.
 * Search-index construction only needs the normalized string; the position map
 * is reserved for result highlighting, where it is actually consumed.
 */
export function compactSearchText(original: string, options?: NormalizeOptions): string {
  let text = '';
  for (let i = 0; i < original.length; i++) {
    const normalized = normChar(original[i], options);
    if (normalized) text += normalized;
  }
  return text;
}

// ── Advanced-search-only normalization ──────────────────────────────
// Deliberately separate from the ordinary search above: only the transformations
// requested for advanced search are applied, and query + every script variant use
// the exact same rules. The original ayah text is never changed.

export interface AdvancedNormalizeOptions {
  /** Fold ى (alef maqsura) to ي. Off by default: ى and ي stay distinct. */
  unifyAlefMaksura?: boolean;
}

/** ا أ إ آ ٱ -> ا. Nothing else is merged into ا (notably ء stays distinct). */
const ADV_ALEF_MAP: Record<string, string> = {
  '\u0623': '\u0627', // أ
  '\u0625': '\u0627', // إ
  '\u0622': '\u0627', // آ
  '\u0671': '\u0627', // ٱ
};

const ADV_PERSIAN_YEH = '\u06CC'; // ی -> ي, always
const ADV_ALEF_MAQSURA = '\u0649'; // ى -> ي, only when opted in
const ADV_YEH = '\u064A';

function advancedNormChar(ch: string, unifyAlefMaksura: boolean): string {
  const alef = ADV_ALEF_MAP[ch];
  if (alef) return alef;
  // Dagger alef is the Uthmani spelling of the alef written explicitly in the
  // simple rasm, so it becomes ا rather than being dropped as a mark.
  if (ch === '\u0670') return '\u0627';
  if (ch === ADV_PERSIAN_YEH || (unifyAlefMaksura && ch === ADV_ALEF_MAQSURA)) return ADV_YEH;
  // ء (hamza) stays a distinct letter; only diacritics and marks are dropped.
  if (isIgnorable(ch.charCodeAt(0)) || !LETTER_RE.test(ch)) return '';
  return ch.toLowerCase();
}

/** Letters only, one space between words, using advanced-search rules. */
export function normalizeAdvancedSearch(text: string, options?: AdvancedNormalizeOptions): string {
  const unify = options?.unifyAlefMaksura === true;
  let out = '';
  let pendingSpace = false;
  for (const ch of text) {
    if (/\s/.test(ch)) {
      pendingSpace = out.length > 0;
      continue;
    }
    const n = advancedNormChar(ch, unify);
    if (!n) continue;
    if (pendingSpace) {
      out += ' ';
      pendingSpace = false;
    }
    out += n;
  }
  return out;
}

/** Advanced equivalent of compactText, including the map back to source offsets. */
function advancedCompactText(original: string, options?: AdvancedNormalizeOptions): {
  text: string;
  toOrig: number[];
} {
  const unify = options?.unifyAlefMaksura === true;
  let text = '';
  const toOrig: number[] = [];
  for (let i = 0; i < original.length; i++) {
    const n = advancedNormChar(original[i], unify);
    if (!n) continue;
    text += n;
    toOrig.push(i);
  }
  return { text, toOrig };
}

/** Advanced equivalent of compactSearchText, without the source map. */
export function compactAdvancedText(original: string, options?: AdvancedNormalizeOptions): string {
  const unify = options?.unifyAlefMaksura === true;
  let text = '';
  for (let i = 0; i < original.length; i++) {
    const n = advancedNormChar(original[i], unify);
    if (n) text += n;
  }
  return text;
}

/** Advanced equivalent of findMatches; highlights in the text actually displayed. */
function advancedFindMatches(
  original: string,
  query: string,
  options?: AdvancedNormalizeOptions
): { start: number; end: number }[] {
  const normalized = normalizeAdvancedSearch(query, options);
  const phrase = normalized.replace(/ /g, '');
  if (!phrase) return [];
  const { text, toOrig } = advancedCompactText(original, options);
  const terms = text.includes(phrase) ? [phrase] : normalized.split(' ').filter((w) => w.length >= 2);
  const found: { start: number; end: number }[] = [];
  for (const term of terms) {
    for (let pos = text.indexOf(term); pos !== -1; pos = text.indexOf(term, pos + term.length)) {
      const next = pos + term.length;
      let end = next < toOrig.length ? toOrig[next] : original.length;
      while (end > toOrig[pos] && original[end - 1] === ' ') end--;
      found.push({ start: toOrig[pos], end });
    }
  }
  found.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const m of found) {
    const last = merged[merged.length - 1];
    if (last && m.start <= last.end) last.end = Math.max(last.end, m.end);
    else merged.push({ ...m });
  }
  return merged;
}

// ── Search highlight ─────────────────────────────────────────────────

export interface HighlightSegment {
  text: string;
  highlight: boolean;
}

/** Where the query is found in the original text: the whole phrase, else each of its words. */
function findMatches(original: string, query: string): { start: number; end: number }[] {
  const normalized = normalizeSearch(query);
  const phrase = normalized.replace(/ /g, '');
  if (!phrase) return [];
  const { text, toOrig } = compactText(original);
  const terms = text.includes(phrase) ? [phrase] : normalized.split(' ').filter((w) => w.length >= 2);
  const found: { start: number; end: number }[] = [];
  for (const term of terms) {
    for (let pos = text.indexOf(term); pos !== -1; pos = text.indexOf(term, pos + term.length)) {
      const next = pos + term.length;
      let end = next < toOrig.length ? toOrig[next] : original.length;
      while (end > toOrig[pos] && original[end - 1] === ' ') end--; // do not highlight the space after the match
      found.push({ start: toOrig[pos], end });
    }
  }
  found.sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const m of found) {
    const last = merged[merged.length - 1];
    if (last && m.start <= last.end) last.end = Math.max(last.end, m.end);
    else merged.push({ ...m });
  }
  return merged;
}

/** Splits the original text into segments, marking where the (normalized) query matches. */
export function getHighlightedSegments(originalText: string, query: string): HighlightSegment[] {
  const matches = findMatches(originalText, query);
  if (matches.length === 0) return [{ text: originalText, highlight: false }];
  const segments: HighlightSegment[] = [];
  let last = 0;
  for (const m of matches) {
    if (m.start > last) segments.push({ text: originalText.slice(last, m.start), highlight: false });
    segments.push({ text: originalText.slice(m.start, m.end), highlight: true });
    last = m.end;
  }
  if (last < originalText.length) segments.push({ text: originalText.slice(last), highlight: false });
  return segments;
}

/** Merged match ranges of several independent terms, plus their segments. */
function buildAdvancedSegments(text: string, terms: string[], options?: AdvancedNormalizeOptions): {
  segments: HighlightSegment[];
  ranges: { start: number; end: number }[];
} {
  const found: { start: number; end: number }[] = [];
  for (const term of terms) {
    const normalized = normalizeAdvancedSearch(term, options);
    if (!normalized) continue;
    found.push(...advancedFindMatches(text, normalized, options));
  }
  found.sort((a, b) => a.start - b.start);
  const ranges: { start: number; end: number }[] = [];
  for (const match of found) {
    const last = ranges[ranges.length - 1];
    if (last && match.start <= last.end) last.end = Math.max(last.end, match.end);
    else ranges.push({ ...match });
  }

  const segments: HighlightSegment[] = [];
  let last = 0;
  for (const match of ranges) {
    if (match.start > last) segments.push({ text: text.slice(last, match.start), highlight: false });
    segments.push({ text: text.slice(match.start, match.end), highlight: true });
    last = match.end;
  }
  if (last < text.length) segments.push({ text: text.slice(last), highlight: false });
  return { segments, ranges };
}

/**
 * Highlight several independent search terms at once. This is used only by the
 * advanced search panel; the ordinary single-query search above is unchanged.
 */
export function getAdvancedHighlight(originalText: string, terms: string[], options?: AdvancedNormalizeOptions): {
  segments: HighlightSegment[];
  snippet: string;
  /** segments aligned with `snippet`, for compact result rows */
  snippetSegments: HighlightSegment[];
} {
  const { segments, ranges } = buildAdvancedSegments(originalText, terms, options);
  const LIMIT = 110;
  let snippet = originalText;
  const first = ranges[0];
  if (first && originalText.length > LIMIT) {
    let lo = Math.max(0, first.start - 40);
    let hi = Math.min(originalText.length, Math.max(first.end, lo + LIMIT));
    if (lo > 0) lo = originalText.indexOf(' ', lo) + 1 || lo;
    if (hi < originalText.length) hi = originalText.lastIndexOf(' ', hi) > first.end ? originalText.lastIndexOf(' ', hi) : hi;
    snippet = (lo > 0 ? '… ' : '') + originalText.slice(lo, hi) + (hi < originalText.length ? ' …' : '');
  }
  const fullSegments: HighlightSegment[] = segments.length
    ? segments
    : [{ text: originalText, highlight: false }];
  // The snippet may start in the middle of the ayah; highlight it separately so
  // the marks stay aligned with the text that is actually displayed.
  const snippetSegments = snippet === originalText
    ? fullSegments
    : buildAdvancedSegments(snippet, terms, options).segments;
  return {
    segments: fullSegments,
    snippet,
    snippetSegments: snippetSegments.length ? snippetSegments : [{ text: snippet, highlight: false }],
  };
}

// ── Search ────────────────────────────────────────────────────────────

export interface SurahSearchResult {
  type: 'surah';
  surahNumber: number;
  surahName: string;
  englishName: string;
}

export interface AyahSearchResult {
  type: 'ayah';
  surahNumber: number;
  surahName: string;
  ayahNumberInSurah: number;
  /** last ayah when the phrase runs across several ayahs (e.g. 112:1–2) */
  lastAyah?: number;
  /** the complete ayah text, including the match */
  text: string;
}

export type SearchResult = SurahSearchResult | AyahSearchResult;

export function searchSurahNames(surahs: SurahMeta[], query: string): SurahSearchResult[] {
  const q = normalizeSearch(query);
  const english = query.trim().toLowerCase();
  if (!q && !english) return [];
  const results: SurahSearchResult[] = [];
  for (const s of surahs) {
    const matches =
      (q !== '' && normalizeSearch(s.name).includes(q)) ||
      s.englishName.toLowerCase().includes(english) ||
      (q !== '' && normalizeSearch(s.englishNameTranslation).includes(q));
    if (matches) {
      results.push({ type: 'surah', surahNumber: s.number, surahName: s.name, englishName: s.englishName });
    }
  }
  return results;
}

/** All ayah texts of the Quran (data/search-index.json) in the forms the search needs. */
export interface SearchIndex {
  /** original ayah texts, per surah */
  texts: string[][];
  /** normalized text without spaces, per surah and ayah */
  compact: string[][];
  /** normalized whole words, per surah and ayah (used by advanced search only) */
  words: string[][][];
  /** per surah: all its ayahs one after the other, to find phrases that run across ayahs */
  joined: string[];
  /** per surah: where each ayah starts inside `joined` */
  starts: number[][];
}

function buildIndex(texts: string[][]): SearchIndex {
  const compact = texts.map((surah) => surah.map((ayah) => compactSearchText(ayah)));
  // Built alongside the existing compact text; ordinary search never reads it.
  const words = texts.map((surah) => surah.map((ayah) =>
    ayah.split(/\s+/).map((word) => normalizeSearch(word)).filter(Boolean)
  ));
  const starts = compact.map((surah) => {
    let offset = 0;
    return surah.map((t) => {
      const start = offset;
      offset += t.length;
      return start;
    });
  });
  return { texts, compact, words, joined: compact.map((surah) => surah.join('')), starts };
}

const searchIndexCache = new Map<QuranScriptId, Promise<SearchIndex>>();

function fetchDefaultSearchIndex(): Promise<SearchIndex> {
  return fetch(`${import.meta.env.BASE_URL}data/search-index.json`)
    .then((res) => {
      if (!res.ok) throw new Error('Failed to load search index');
      return res.json() as Promise<string[][]>;
    })
    .then(buildIndex);
}

/** One file per script, loaded and indexed once; searching afterwards needs no network. */
export function loadSearchIndex(scriptId: QuranScriptId = DEFAULT_SCRIPT_ID): Promise<SearchIndex> {
  let request = searchIndexCache.get(scriptId);
  if (!request) {
    request = (
      scriptId === DEFAULT_SCRIPT_ID
        ? fetchDefaultSearchIndex()
        : loadScriptTexts(scriptId).then((script) => buildIndex(script.surahs))
    ).catch((error: unknown) => {
      searchIndexCache.delete(scriptId);
      throw error;
    });
    searchIndexCache.set(scriptId, request);
  }
  return request;
}

const MAX_AYAH_RESULTS = 200;

/**
 * Checks only whether a normalized phrase occurs anywhere in the Quran index.
 * This avoids constructing result objects, snippets, and loose-word matches
 * when the typo-correction engine only needs a yes/no answer.
 */
export function hasExactAyahMatch(index: SearchIndex, query: string): boolean {
  const phrase = normalizeSearch(query).replace(/ /g, '');
  if (!phrase) return false;
  return index.joined.some((surahText) => surahText.includes(phrase));
}

/** Index of the ayah (inside its surah) that contains the character at `position` of `joined`. */
function ayahAt(starts: number[], position: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= position) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * Ayahs that contain the whole phrase come first, in Quran order. The phrase may run across ayahs
 * ("قل هو الله احد الله الصمد" = 112:1–2), and spaces, numbers, brackets and marks are ignored.
 * Only when the phrase is found nowhere (`exact` = 0) and has several words, ayahs that contain all of its
 * words in any place are listed instead, so a good exact match is never buried under loose ones.
 */
export function searchAyahs(
  index: SearchIndex,
  surahs: SurahMeta[],
  query: string
): { results: AyahSearchResult[]; capped: boolean; exact: number } {
  const normalized = normalizeSearch(query);
  const phrase = normalized.replace(/ /g, '');
  const results: AyahSearchResult[] = [];
  if (!phrase) return { results, capped: false, exact: 0 };
  const words = normalized.split(' ').filter((w) => w.length >= 2);
  const seen = new Set<string>();

  const add = (s: number, first: number, last: number): boolean => {
    const key = `${s}:${first}`;
    if (seen.has(key)) return true;
    if (results.length === MAX_AYAH_RESULTS) return false;
    seen.add(key);
    results.push({
      type: 'ayah',
      surahNumber: s + 1,
      surahName: surahs[s]?.name ?? '',
      ayahNumberInSurah: first + 1,
      lastAyah: last > first ? last + 1 : undefined,
      text: index.texts[s][first],
    });
    return true;
  };

  for (let s = 0; s < index.joined.length; s++) {
    const starts = index.starts[s];
    for (let pos = index.joined[s].indexOf(phrase); pos !== -1; ) {
      const first = ayahAt(starts, pos);
      if (!add(s, first, ayahAt(starts, pos + phrase.length - 1))) return { results, capped: true, exact: results.length };
      // the next ayah is the earliest place for a match that adds something new
      const next = starts[first + 1];
      pos = next === undefined ? -1 : index.joined[s].indexOf(phrase, next);
    }
  }
  const exact = results.length;
  if (exact === 0 && words.length > 1) {
    for (let s = 0; s < index.compact.length; s++) {
      for (let a = 0; a < index.compact[s].length; a++) {
        if (words.every((w) => index.compact[s][a].includes(w)) && !add(s, a, a)) return { results, capped: true, exact };
      }
    }
  }
  return { results, capped: false, exact };
}