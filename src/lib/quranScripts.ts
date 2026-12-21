import type { QuranScriptId } from '@/types/quran';

export interface QuranScriptOption {
  id: QuranScriptId;
  /** Arabic label shown in the settings panel. */
  name: string;
  /** One-line Arabic explanation of the difference. */
  hint: string;
  /** Short sample from 2:3, used as a visual preview in the settings panel. */
  preview: string;
}

/** The installed Simple text in public/data/surah_*.json is the default and is never replaced. */
export const DEFAULT_SCRIPT_ID: QuranScriptId = 'simple';

export const QURAN_SCRIPTS: QuranScriptOption[] = [
  {
    id: 'simple',
    name: 'المبسّط (الافتراضي)',
    hint: 'النص الحالي المعتمد في التطبيق',
    preview: 'وَمِمَّا رَزَقْنَاهُمْ يُنفِقُونَ',
  },
  {
    id: 'simple-min',
    name: 'المبسّط — حركات مختصرة',
    hint: 'حركات أساسية فقط',
    preview: 'وَمِمّا رَزَقناهُم يُنفِقونَ',
  },
  {
    id: 'simple-plain',
    name: 'المبسّط — سكون ظاهر',
    hint: 'إظهار السكون في مواضع الإدغام',
    preview: 'وَمِمَّا رَزَقْنَاهُمْ يُنْفِقُونَ',
  },
  {
    id: 'uthmani',
    name: 'الرسم العثماني',
    hint: 'رسم عثماني كامل مع علامات الوقف',
    preview: 'وَمِمَّا رَزَقْنَٰهُمْ يُنفِقُونَ',
  },
  {
    id: 'uthmani-min',
    name: 'الرسم العثماني — حركات مختصرة',
    hint: 'رسم عثماني بحركات أساسية',
    preview: 'وَمِمّا رَزَقنٰهُم يُنفِقونَ',
  },
];

const SCRIPT_IDS = new Set<string>(QURAN_SCRIPTS.map((script) => script.id));

export function isQuranScriptId(value: unknown): value is QuranScriptId {
  return typeof value === 'string' && SCRIPT_IDS.has(value);
}

/** One generated script bundle: all ayah texts, already without the Basmala heading. */
export interface ScriptTexts {
  id: QuranScriptId;
  name: string;
  /** The script's own text of 1:1, shown once above surahs 2-114 (except 9). */
  bismillah: string;
  surahs: string[][];
}

const cache = new Map<QuranScriptId, Promise<ScriptTexts>>();

function parseScriptTexts(id: QuranScriptId, raw: unknown): ScriptTexts {
  if (!raw || typeof raw !== 'object') throw new Error(`Invalid script data: ${id}`);
  const data = raw as { bismillah?: unknown; surahs?: unknown };
  if (typeof data.bismillah !== 'string' || !data.bismillah.trim()) {
    throw new Error(`Invalid Bismillah in script data: ${id}`);
  }
  if (!Array.isArray(data.surahs) || data.surahs.length !== 114) {
    throw new Error(`Script ${id} must contain 114 surahs`);
  }
  let total = 0;
  for (const surah of data.surahs) {
    if (!Array.isArray(surah) || surah.length === 0) {
      throw new Error(`Invalid surah in script data: ${id}`);
    }
    for (const ayah of surah) {
      if (typeof ayah !== 'string' || !ayah.trim()) {
        throw new Error(`Invalid ayah text in script data: ${id}`);
      }
    }
    total += surah.length;
  }
  if (total !== 6236) throw new Error(`Script ${id} must contain 6236 ayahs`);
  return {
    id,
    name: QURAN_SCRIPTS.find((script) => script.id === id)?.name ?? id,
    bismillah: data.bismillah,
    surahs: data.surahs as string[][],
  };
}

/** Loads one alternate script bundle once. The default is served by the existing surah files. */
export function loadScriptTexts(id: QuranScriptId): Promise<ScriptTexts> {
  if (id === DEFAULT_SCRIPT_ID) {
    return Promise.reject(new Error('The default script is not stored as a bundle'));
  }
  let request = cache.get(id);
  if (!request) {
    request = fetch(`${import.meta.env.BASE_URL}data/scripts/${id}.json`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Failed to load script ${id} (${res.status})`);
        return parseScriptTexts(id, await res.json());
      })
      .catch((error: unknown) => {
        cache.delete(id);
        throw error;
      });
    cache.set(id, request);
  }
  return request;
}
