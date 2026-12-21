import {
  SyntheticEvent, useEffect, useId, useMemo, useRef, useState,
   type KeyboardEvent, type Ref,
} from 'react';
import { ArrowLeft, Check, ChevronDown, X } from 'lucide-react';
import type { SurahMeta } from '@/types/quran';
import { DIGITS_ONLY, filterSurahs, parseJumpNumber } from '@/lib/surahSearch';

export interface GoToAyahFormProps {
  surahs: SurahMeta[];
  currentSurah: number | null;
  onNavigate: (surahNumber: number, ayahNumber: number) => void;
  /** When provided, a close button appears in the form header. */
  onClose?: () => void;
  /**
   * The sidebar already lists every surah, so it hides this picker and only
   * asks for the ayah number of the surah that is open there.
   */
  showSurahPicker?: boolean;
  /** Lets the sidebar focus the ayah field after a surah is chosen. */
  ayahInputRef?: Ref<HTMLInputElement>;
  className?: string;
}

/** Shared surah/ayah jump form used by the surah list and the header popover. */
export default function GoToAyahForm({
  surahs,
  currentSurah,
  onNavigate,
  onClose,
  showSurahPicker = true,
  ayahInputRef,
  className = 'mt-3',
}: GoToAyahFormProps) {
  const [pickedSurah, setPickedSurah] = useState(currentSurah);
  const [query, setQuery] = useState(() => (
    surahs.find((surah) => surah.number === currentSurah)?.name ?? ''
  ));
  const [typing, setTyping] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [ayahValue, setAyahValue] = useState('');
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLFormElement>(null);
  const surahInputRef = useRef<HTMLInputElement>(null);
  const localAyahRef = useRef<HTMLInputElement>(null);
  // Moving focus to the ayah field blurs the surah input before React applies
  // the new surah, so the blur handler must not restore the old surah name.
  const skipBlurResetRef = useRef(false);
  const listboxId = useId();

  const selectedNumber = showSurahPicker ? pickedSurah : currentSurah;
  const selectedSurah = selectedNumber === null
    ? null
    : surahs.find((surah) => surah.number === selectedNumber) ?? null;

  // A new surah resets the ayah field so a number from another surah is not
  // submitted by accident.
  const [prevSelectedNumber, setPrevSelectedNumber] = useState(selectedNumber);
  if (selectedNumber !== prevSelectedNumber) {
    setPrevSelectedNumber(selectedNumber);
    setAyahValue('');
    setError('');
  }

  const filtered = useMemo(() => {
    if (!showSurahPicker) return [];
    if (!typing) return surahs;
    return filterSurahs(surahs, query.trim());
  }, [surahs, query, showSurahPicker, typing]);

  // Close the surah list when the user clicks anywhere outside the form.
  useEffect(() => {
    if (!listOpen || !showSurahPicker) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setListOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [listOpen, showSurahPicker]);

  // Keep the highlighted surah visible while the list is navigated by keyboard.
  useEffect(() => {
    if (!listOpen || activeIndex < 0) return;
    document.getElementById(`${listboxId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, listOpen, listboxId]);

  const selectSurah = (surah: SurahMeta) => {
    setPickedSurah(surah.number);
    setQuery(surah.name);
    setTyping(false);
    setListOpen(false);
    setActiveIndex(-1);
    setError('');
    skipBlurResetRef.current = true;
    localAyahRef.current?.focus();
  };

  const handleSurahFocus = () => {
    if (!showSurahPicker) return;
    setTyping(false);
    setListOpen(true);
    setActiveIndex(surahs.findIndex((surah) => surah.number === selectedNumber));
    surahInputRef.current?.select();
  };

  const handleSurahBlur = () => {
    setListOpen(false);
    setTyping(false);
    if (skipBlurResetRef.current) {
      skipBlurResetRef.current = false;
      return;
    }
    if (selectedSurah) setQuery(selectedSurah.name);
  };

  const handleSurahKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!listOpen) {
        setTyping(false);
        setListOpen(true);
        setActiveIndex(event.key === 'ArrowDown' ? 0 : filtered.length - 1);
        return;
      }
      if (filtered.length === 0) return;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) => {
        if (index < 0) return direction > 0 ? 0 : filtered.length - 1;
        return (index + direction + filtered.length) % filtered.length;
      });
      return;
    }

    if (event.key === 'Enter' && listOpen) {
      event.preventDefault();
      const choice = filtered[activeIndex] ?? filtered[0];
      if (choice) selectSurah(choice);
      return;
    }

    if (event.key === 'Escape' && listOpen) {
      event.preventDefault();
      event.stopPropagation();
      setListOpen(false);
      return;
    }

    if (event.key === 'Tab') setListOpen(false);
  };
const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
  event.preventDefault();

  if (!selectedSurah) {
    setError('اختر سورة أولاً.');
    return;
  }

  const ayahNumber = parseJumpNumber(ayahValue);

  if (
    ayahNumber === null ||
    ayahNumber < 1 ||
    ayahNumber > selectedSurah.numberOfAyahs
  ) {
    setError(`رقم الآية يجب أن يكون بين ١ و ${selectedSurah.numberOfAyahs}.`);
    return;
  }

  setError('');
  setAyahValue('');
  onNavigate(selectedSurah.number, ayahNumber);
};

  return (
    <form
      ref={rootRef}
      onSubmit={handleSubmit}
      aria-label="الانتقال إلى آية"
      className={className}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="shrink-0 text-[11px] font-semibold text-(--text-primary)">الانتقال إلى آية</span>
        <span className="flex min-w-0 items-center gap-1.5">
          {selectedSurah && (
            <span className="min-w-0 truncate text-[11px] text-(--text-secondary)">
              {showSurahPicker ? `${selectedSurah.numberOfAyahs} آية` : `${selectedSurah.name} · ${selectedSurah.numberOfAyahs} آية`}
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الانتقال إلى آية"
              className="flex shrink-0 cursor-pointer items-center justify-center rounded p-1 text-(--text-secondary) transition-smooth hover:bg-(--border-light)"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </span>
      </div>

      <div className="flex items-end gap-2">
        {showSurahPicker && (
          <div className="relative min-w-0 flex-1">
            <label className="block">
              <span className="mb-1 block text-[11px] text-(--text-secondary)">السورة</span>
              <span className="relative block">
                <input
                  ref={surahInputRef}
                  type="text"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setTyping(true);
                    setListOpen(true);
                    setActiveIndex(-1);
                    setError('');
                  }}
                  onFocus={handleSurahFocus}
                  onBlur={handleSurahBlur}
                  onKeyDown={handleSurahKeyDown}
                  role="combobox"
                  aria-label="اسم السورة"
                  aria-autocomplete="list"
                  aria-expanded={listOpen}
                  aria-controls={listOpen ? listboxId : undefined}
                  aria-activedescendant={
                    listOpen && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
                  }
                  placeholder="ابحث باسم السورة"
                  autoComplete="off"
                  className="w-full min-w-0 rounded-lg border border-(--border) text-(--text-primary) bg-(--bg-card) py-1.5 pe-7 ps-2 text-sm focus:outline-hidden focus:border-(--accent) transition-smooth"
                />
                <ChevronDown className="pointer-events-none absolute inset-y-0 inset-e-2 my-auto h-3.5 w-3.5 text-(--text-secondary)" />
              </span>
            </label>

            {listOpen && (
              <ul
                id={listboxId}
                role="listbox"
                aria-label="السور"
                className="absolute inset-x-0 top-full z-20 mt-1 max-h-[min(16rem,50vh)] overflow-y-auto overscroll-contain rounded-lg border border-(--border) bg-(--bg-card) py-1 shadow-xl"
              >
                {filtered.map((surah, index) => {
                  const isSelected = surah.number === selectedSurah?.number;
                  const isActive = index === activeIndex;
                  return (
                    <li
                      key={surah.number}
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        selectSurah(surah);
                      }}
                      onMouseEnter={() => setActiveIndex(index)}
                      className={`flex cursor-pointer items-center gap-2 px-2 py-1.5 text-right transition-colors ${
                        isActive || isSelected ? 'bg-(--accent)/12' : 'hover:bg-(--accent)/8'
                      }`}
                    >
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-semibold ${
                        isSelected ? 'bg-(--accent) text-(--accent-contrast)' : 'bg-(--border-light) text-(--text-secondary)'
                      }`}
                      >
                        {isSelected ? <Check className="h-3 w-3" /> : surah.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-quran text-sm leading-tight text-(--text-primary)">
                          {surah.name}
                        </span>
                        <span className="block truncate text-[10px] text-(--text-secondary)">
                          {surah.number} · {surah.numberOfAyahs} آية
                        </span>
                      </span>
                    </li>
                  );
                })}
                {filtered.length === 0 && (
                  <li className="px-3 py-3 text-center text-xs text-(--text-secondary)">
                    لا توجد نتائج
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        <label className={showSurahPicker ? 'w-20 shrink-0' : 'min-w-0 flex-1'}>
          <span className="mb-1 block text-[11px] text-(--text-secondary)">الآية</span>
          <input
            ref={showSurahPicker ? localAyahRef : ayahInputRef}
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={ayahValue}
            onChange={(event) => {
              if (!DIGITS_ONLY.test(event.target.value)) return;
              setAyahValue(event.target.value);
              setError('');
            }}
            aria-label="رقم الآية"
            placeholder={selectedSurah ? `1–${selectedSurah.numberOfAyahs}` : '1'}
            className="w-full min-w-0 rounded-lg border border-(--border) bg-(--bg-card) text-(--text-primary) px-2 py-1.5 text-center text-sm focus:outline-hidden focus:border-(--accent) transition-smooth"
          />
        </label>

        <button
          type="submit"
          aria-label="انتقال"
          data-tooltip="انتقال"
          className="tooltip flex h-8.5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-(--accent) text-(--accent-contrast) transition-smooth hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--accent)"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-[11px] leading-4 text-(--danger)">
          {error}
        </p>
      )}
    </form>
  );
}
