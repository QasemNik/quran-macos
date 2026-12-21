import type { QuranFontId, QuranScriptId } from '@/types/quran';

export interface QuranFontOption {
  id: QuranFontId;
  name: string;
  hint: string;
  preview: string;
  fontFamily: string;
}

/** Must match the previous default (.font-quran) so existing installs look unchanged. */
export const DEFAULT_QURAN_FONT_ID: QuranFontId = 'kfgqpc-hafs';

export const QURAN_FONTS: QuranFontOption[] = [
  {
    id: 'kfgqpc-hafs',
    name: 'Uthmanic HAFS (الافتراضي)',
    hint: 'الحفص - العثماني',
    preview: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    fontFamily: "'KFGQPC Uthmanic Script HAFS'",
  },
  {
    id: 'amiri',
    name: 'Amiri',
    hint: 'النسخ التراثي - أميري',
    preview: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
    fontFamily: "'Amiri'",
  },
  {
    id: 'amiri-quran',
    name: 'KFGQPCUthmanic naskh',
    hint: ' خط النسخ - العثماني',
    preview: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
    fontFamily: "'Scheherazade New'",
  },
  {
    id: 'scheherazade',
    name: 'Scheherazade',
    hint: 'النسخ المفتوح - شهرزاد',
    preview: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
    fontFamily: "'Scheherazade New'",
  },
];

const FONT_IDS = new Set<string>(QURAN_FONTS.map((font) => font.id));

export function isQuranFontId(value: unknown): value is QuranFontId {
  return typeof value === 'string' && FONT_IDS.has(value);
}

export function getQuranFontOption(id: QuranFontId): QuranFontOption {
  return QURAN_FONTS.find((font) => font.id === id) ?? QURAN_FONTS[0];
}

/** Migrate removed/legacy ids to the closest available option. */
export function normalizeQuranFontId(value: unknown): QuranFontId | null {
  if (value === 'kfgqpc-naskh') return 'amiri-quran';
  return isQuranFontId(value) ? value : null;
}

/** The selected font applies to Quran text only. */
export function getQuranFontFamily(id: QuranFontId, scriptId: QuranScriptId): string {
  // Tanzil Uthmani scripts use standard Unicode Quranic marks; KFGQPC HAFS uses a
  // different glyph encoding, so use Amiri for that combination without changing data.
  if (id === 'kfgqpc-hafs' && (scriptId === 'uthmani' || scriptId === 'uthmani-min')) {
    return "'Amiri'";
  }
  return getQuranFontOption(id).fontFamily;
}
