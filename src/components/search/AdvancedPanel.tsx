import { AlertTriangle } from 'lucide-react';
import type { SurahMeta } from '@/types/quran';
import type { AdvancedQuery, AdvancedResult } from '@/lib/advancedSearch';
import { AdvancedChoice, AdvancedField, ScopeNumberInput, ScopeSelect } from './SearchPrimitives';

export function AdvancedPanel({
  surahs,
  currentSurah,
  advancedDraft,
  advancedWarning,
  advanced,
  advancedActiveIndex,
  clearAdvancedFields,
  updateAdvanced,
  handleAdvancedResultClick,
}: {
  surahs: SurahMeta[];
  currentSurah: number;
  advancedDraft: AdvancedQuery;
  advancedWarning: string | null;
  advanced: { results: AdvancedResult[]; capped: boolean };
  advancedActiveIndex: number;
  clearAdvancedFields: () => void;
  updateAdvanced: (patch: Partial<AdvancedQuery>) => void;
  handleAdvancedResultClick: (result: AdvancedResult) => void;
}) {
  const enterResult = () => {
    if (advanced.results.length > 0) {
      handleAdvancedResultClick(advanced.results[advancedActiveIndex >= 0 ? advancedActiveIndex : 0]);
    }
  };

  return (
    <div className="shrink-0 border-b border-(--border-light) px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-(--text-primary)">{'بحث متقدم'}</span>
        <button
          type="button"
          onClick={clearAdvancedFields}
          className="text-xs text-(--text-secondary) transition-smooth hover:text-(--danger)"
        >
          {'مسح الحقول'}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="طريقة البحث">
        <AdvancedChoice active={advancedDraft.mode === 'phrase'} onClick={() => updateAdvanced({ mode: 'phrase' })}>
          {'العبارة بالضبط'}
        </AdvancedChoice>
        <AdvancedChoice active={advancedDraft.mode === 'all'} onClick={() => updateAdvanced({ mode: 'all' })}>
          {'كل الكلمات'}
        </AdvancedChoice>
        <AdvancedChoice active={advancedDraft.mode === 'any'} onClick={() => updateAdvanced({ mode: 'any' })}>
          {'أي كلمة'}
        </AdvancedChoice>
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="نوع التطابق">
        <AdvancedChoice active={advancedDraft.match === 'word'} onClick={() => updateAdvanced({ match: 'word' })}>
          {'كلمة كاملة'}
        </AdvancedChoice>
        <AdvancedChoice active={advancedDraft.match === 'letters'} onClick={() => updateAdvanced({ match: 'letters' })}>
          {'جزء من الكلمة'}
        </AdvancedChoice>
      </div>

      <div className="mt-2">
        <span className="text-xs font-medium text-(--text-secondary)">{'نطاق البحث'}</span>
        <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="نطاق البحث">
          <AdvancedChoice active={advancedDraft.scope === 'all'} onClick={() => updateAdvanced({ scope: 'all' })}>
            {'كل القرآن'}
          </AdvancedChoice>
          <AdvancedChoice active={advancedDraft.scope === 'current'} onClick={() => updateAdvanced({ scope: 'current' })}>
            {'السورة الحالية'}
          </AdvancedChoice>
          <AdvancedChoice
            active={advancedDraft.scope === 'surah'}
            onClick={() => updateAdvanced({ scope: 'surah', surahFrom: currentSurah, surahTo: null, surahFromAyah: null, surahToAyah: null, applyAyahRangeToAllSurahs: false })}
          >
            {'سورة محددة'}
          </AdvancedChoice>
          <AdvancedChoice
            active={advancedDraft.scope === 'combined'}
            onClick={() => updateAdvanced({ scope: 'combined', surahFrom: null, surahTo: null, surahFromAyah: null, surahToAyah: null, applyAyahRangeToAllSurahs: false })}
          >
            {'نطاق مركب'}
          </AdvancedChoice>
        </div>
        {advancedDraft.scope === 'current' && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ScopeNumberInput
              label="من آية (اختياري)"
              value={advancedDraft.currentFromAyah}
              onChange={(value) => updateAdvanced({ currentFromAyah: value })}
              ariaLabel="من آية في السورة الحالية"
              placeholder="1"
              max={surahs[currentSurah - 1]?.numberOfAyahs ?? undefined}
            />
            <ScopeNumberInput
              label="إلى آية (اختياري)"
              value={advancedDraft.currentToAyah}
              onChange={(value) => updateAdvanced({ currentToAyah: value })}
              ariaLabel="إلى آية في السورة الحالية"
              placeholder={String(surahs[currentSurah - 1]?.numberOfAyahs ?? '')}
              max={surahs[currentSurah - 1]?.numberOfAyahs ?? undefined}
            />
          </div>
        )}

        {(advancedDraft.scope === 'surah' || advancedDraft.scope === 'combined') && (
          <div className="mt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <ScopeSelect
                label="من سورة"
                value={advancedDraft.surahFrom}
                onChange={(value) => updateAdvanced({
                  surahFrom: value,
                  ...(value === null ? { surahTo: null, surahFromAyah: null, surahToAyah: null, applyAyahRangeToAllSurahs: false } : {}),
                })}
                ariaLabel="من سورة"
                emptyLabel={advancedDraft.scope === 'combined' ? 'كل السور' : undefined}
                surahs={surahs}
              />
              {(advancedDraft.scope !== 'combined' || advancedDraft.surahFrom !== null) && (
                <ScopeSelect
                  label="إلى سورة (اختياري)"
                  value={advancedDraft.surahTo}
                  onChange={(value) => updateAdvanced({ surahTo: value })}
                  ariaLabel="إلى سورة"
                  emptyLabel="نفس السورة"
                  surahs={surahs}
                />
              )}
            </div>
            {(advancedDraft.scope !== 'combined' || advancedDraft.surahFrom !== null) && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <ScopeNumberInput
                    label="من آية (اختياري)"
                    value={advancedDraft.surahFromAyah}
                    onChange={(value) => updateAdvanced({ surahFromAyah: value })}
                    ariaLabel="من آية"
                    placeholder="1"
                  />
                  <ScopeNumberInput
                    label="إلى آية (اختياري)"
                    value={advancedDraft.surahToAyah}
                    onChange={(value) => updateAdvanced({ surahToAyah: value })}
                    ariaLabel="إلى آية"
                    placeholder="آخر آية"
                  />
                </div>
                <label className="inline-flex items-start gap-2 cursor-pointer text-xs text-(--text-secondary)">
                  <input
                    type="checkbox"
                    checked={advancedDraft.applyAyahRangeToAllSurahs}
                    onChange={(event) => updateAdvanced({ applyAyahRangeToAllSurahs: event.target.checked })}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-(--accent) cursor-pointer"
                    aria-label="تطبيق نطاق الآيات على كل سورة"
                  />
                  <span>{'تطبيق نطاق الآيات على كل سورة'}</span>
                </label>
              </>
            )}
            {advancedDraft.scope === 'combined' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <ScopeNumberInput
                    label="من جزء (اختياري)"
                    value={advancedDraft.juzFrom}
                    onChange={(value) => updateAdvanced({ juzFrom: value })}
                    ariaLabel="من جزء"
                    placeholder="1"
                    max={30}
                  />
                  <ScopeNumberInput
                    label="إلى جزء (اختياري)"
                    value={advancedDraft.juzTo}
                    onChange={(value) => updateAdvanced({ juzTo: value })}
                    ariaLabel="إلى جزء"
                    placeholder="30"
                    max={30}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ScopeNumberInput
                    label="من ربع حزب (اختياري)"
                    value={advancedDraft.hizbFrom}
                    onChange={(value) => updateAdvanced({ hizbFrom: value })}
                    ariaLabel="من ربع حزب"
                    placeholder="1"
                    max={240}
                  />
                  <ScopeNumberInput
                    label="إلى ربع حزب (اختياري)"
                    value={advancedDraft.hizbTo}
                    onChange={(value) => updateAdvanced({ hizbTo: value })}
                    ariaLabel="إلى ربع حزب"
                    placeholder="240"
                    max={240}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {advancedWarning && (
        <div className="mt-2 flex items-start gap-2 rounded-lg border border-(--danger)/30 bg-(--danger)/10 px-3 py-2 text-xs text-(--danger)" role="alert">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{advancedWarning}</span>
        </div>
      )}

      <div className="mt-3 space-y-2">
        {advancedDraft.mode === 'phrase' && (
          <AdvancedField
            label="العبارة بالضبط"
            value={advancedDraft.phrase}
            onChange={(value) => updateAdvanced({ phrase: value })}
            onEnter={enterResult}
          />
        )}
        {advancedDraft.mode === 'all' && (
          <AdvancedField
            label="كل هذه الكلمات"
            value={advancedDraft.allWords}
            onChange={(value) => updateAdvanced({ allWords: value })}
            onEnter={enterResult}
          />
        )}
        {advancedDraft.mode === 'any' && (
          <AdvancedField
            label="أي كلمة من هذه"
            value={advancedDraft.anyWords}
            onChange={(value) => updateAdvanced({ anyWords: value })}
            onEnter={enterResult}
          />
        )}
        <AdvancedField
          label="بدون هذه الكلمات"
          value={advancedDraft.exclude}
          onChange={(value) => updateAdvanced({ exclude: value })}
        />
        <p className="text-[11px] leading-relaxed text-(--text-secondary)">
          {advancedDraft.match === 'word'
            ? 'كلمة كاملة: يطابق الكلمة بعينها فقط.'
            : 'جزء من الكلمة: يبحث داخل الكلمات أيضًا، مثل «لم» داخل «علم». حرفان على الأقل.'}
        </p>
        <label className="mt-2 inline-flex items-start gap-2 cursor-pointer text-xs text-(--text-secondary)">
          <input
            type="checkbox"
            checked={advancedDraft.unifyAlefMaksura}
            onChange={(event) => updateAdvanced({ unifyAlefMaksura: event.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 accent-(--accent) cursor-pointer"
            aria-label="توحيد الألف المقصورة والياء"
          />
          <span>{'توحيد الألف المقصورة والياء (ى / ي)'}</span>
        </label>
      </div>
    </div>
  );
}
