/**
 * Ayah location metadata for the advanced "نطاق مركب" (combined scope).
 * It is read from the already installed surah files: no new data file is added,
 * and the Quran text/rasm is never modified.
 */

export interface AyahScopeMetadata {
  /** 1-based juz of each ayah, indexed by surah (0-based) then ayah (0-based). */
  juz: number[][];
  /** hizbQuarter 1..240 of each ayah, indexed like `juz`. */
  hizbQuarter: number[][];
}

interface RawAyah {
  juz?: unknown;
  hizbQuarter?: unknown;
}

function readLocation(value: unknown, min: number, max: number): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error('Invalid ayah location metadata');
  }
  return number;
}

let metadataPromise: Promise<AyahScopeMetadata> | null = null;

/** Loads juz/hizbQuarter once, only when the combined scope is used. */
export function loadAyahScopeMetadata(): Promise<AyahScopeMetadata> {
  if (!metadataPromise) {
    metadataPromise = Promise.all(
      Array.from({ length: 114 }, (_, index) => {
        const surahNumber = index + 1;
        return fetch(
          `${import.meta.env.BASE_URL}data/surah_${String(surahNumber).padStart(3, '0')}.json`
        ).then(async (res) => {
          if (!res.ok) throw new Error(`Failed to load surah ${surahNumber} (${res.status})`);
          const data: unknown = await res.json();
          const edition = Array.isArray(data) ? data[0] : data;
          const ayahs = edition && typeof edition === 'object'
            ? (edition as { ayahs?: unknown }).ayahs
            : undefined;
          if (!Array.isArray(ayahs)) throw new Error(`Invalid metadata for surah ${surahNumber}`);
          return {
            juz: ayahs.map((ayah: RawAyah) => readLocation(ayah.juz, 1, 30)),
            hizbQuarter: ayahs.map((ayah: RawAyah) => readLocation(ayah.hizbQuarter, 1, 240)),
          };
        });
      })
    )
      .then((surahs) => ({
        juz: surahs.map((surah) => surah.juz),
        hizbQuarter: surahs.map((surah) => surah.hizbQuarter),
      }))
      .catch((error: unknown) => {
        metadataPromise = null;
        throw error;
      });
  }
  return metadataPromise;
}
