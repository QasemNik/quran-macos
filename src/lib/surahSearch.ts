import type { SurahMeta } from '@/types/quran';
import { normalizeSearch, toAsciiDigits } from '@/lib/quranData';

/** Arabic-Indic and Extended Arabic-Indic digits are accepted in number fields. */
export const DIGITS_ONLY = /^[\d\u0660-\u0669\u06F0-\u06F9]*$/;

export function parseJumpNumber(value: string): number | null {
  const ascii = toAsciiDigits(value.trim());
  return /^\d+$/.test(ascii) ? Number(ascii) : null;
}

export function matchesSurahQuery(surah: SurahMeta, query: string): boolean {
  const raw = toAsciiDigits(query.trim());
  if (/^\d+$/.test(raw)) return String(surah.number) === raw;
  const q = normalizeSearch(query);
  if (!q) return true;
  return (
    normalizeSearch(surah.name).includes(q) ||
    surah.englishName.toLowerCase().includes(query.toLowerCase().trim()) ||
    normalizeSearch(surah.englishNameTranslation).includes(q)
  );
}

/** Single filter used by the sidebar and the go-to surah combobox. */
export function filterSurahs(surahs: SurahMeta[], query: string): SurahMeta[] {
  if (!query.trim()) return surahs;
  const raw = toAsciiDigits(query.trim());
  if (/^\d+$/.test(raw)) return surahs.filter((surah) => String(surah.number) === raw);
  const q = normalizeSearch(query);
  if (!q) return surahs;
  return surahs.filter((surah) => matchesSurahQuery(surah, query));
}
