import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Compass,
  FileImage,
  Keyboard,
  Menu,
  Settings,
} from 'lucide-react';
import SearchBar from '@/components/search/SearchBar';
import ThemeSelect from '@/components/ThemeSelect';
import GoToAyahForm from '@/components/GoToAyahForm';
import { registerReaderHeader } from '@/lib/headerHeight';
import { trapFocus } from '@/lib/focusTrap';
import type { PageTarget } from '@/lib/pageImages';
import type { Theme, AppSettings, SurahEdition, SurahMeta } from '@/types/quran';

interface ReaderHeaderProps {
  surahMeta: SurahMeta;
  surahData: SurahEdition[];
  settings: AppSettings;
  surahs: SurahMeta[];
  pagesOn: boolean;
  bookmarksOpen: boolean;
  settingsOpen: boolean;
  onToggleSidebar: () => void;
  onShowPage: (target: PageTarget) => void;
  onOpenBookmarks: () => void;
  onThemeChange: (theme: Theme) => void;
  onOpenSettings: () => void;
  onOpenKeyboardHelp: () => void;
  onSearchActivate: () => void;
  onNavigateSurah: (
    surahNumber: number,
    ayahNumber?: number,
    query?: string,
    record?: boolean,
  ) => void;
}

export default function ReaderHeader({
  surahMeta,
  surahData,
  settings,
  surahs,
  pagesOn,
  bookmarksOpen,
  settingsOpen,
  onToggleSidebar,
  onShowPage,
  onOpenBookmarks,
  onThemeChange,
  onOpenSettings,
  onOpenKeyboardHelp,
  onSearchActivate,
  onNavigateSurah,
}: ReaderHeaderProps) {
  const pageNumber = surahData[0]?.ayahs?.[0]?.page;
  const [goToOpen, setGoToOpen] = useState(false);
  const goToPanelRef = useRef<HTMLDivElement>(null);
  const goToButtonRef = useRef<HTMLButtonElement>(null);

  // Alt+G is handled in App, which closes the other panels and fires this event.
  useEffect(() => {
    const toggleGoTo = () => setGoToOpen((open) => !open);
    const closeGoTo = () => setGoToOpen(false);
    window.addEventListener('quran:toggle-goto', toggleGoTo);
    window.addEventListener('quran:close-goto', closeGoTo);
    return () => {
      window.removeEventListener('quran:toggle-goto', toggleGoTo);
      window.removeEventListener('quran:close-goto', closeGoTo);
    };
  }, []);

  useEffect(() => {
    if (!goToOpen) return;
    const panel = goToPanelRef.current;
    if (!panel) return;
    const releaseFocus = trapFocus(
      panel,
      panel.querySelector<HTMLInputElement>('input[aria-label="رقم الآية"]'),
    );
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      // React may re-render and detach the clicked surah option before this
      // document-level listener runs, so also check the path captured at
      // dispatch time. Otherwise choosing a surah would close the panel.
      const path = event.composedPath();
      if (
        panel.contains(target) ||
        path.includes(panel) ||
        goToButtonRef.current?.contains(target)
      ) return;
      setGoToOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setGoToOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      releaseFocus();
    };
  }, [goToOpen]);

  return (
    <header ref={registerReaderHeader} className="sticky top-0 z-30 border-b border-(--border) bg-(--header-bg)/95 px-2 py-2 text-(--header-text) backdrop-blur-xs sm:px-4 sm:py-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto] items-center gap-x-2 gap-y-2 min-[842px]:grid-cols-[minmax(0,1fr)_minmax(0,min(34rem,48vw))_minmax(0,1fr)] min-[842px]:grid-rows-1 min-[842px]:gap-x-3 min-[842px]:gap-y-0">
        <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-1.5 sm:gap-2 min-[842px]:justify-self-start">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-(--border-light) sm:h-9 sm:w-9"
            data-tooltip="القائمة"
            aria-label="القائمة"
          >
            <Menu className="h-4 w-4 text-(--header-text) sm:h-5 sm:w-5" />
          </button>

          <button
            ref={goToButtonRef}
            type="button"
            onClick={() => {
              if (!goToOpen) {
                window.dispatchEvent(new Event('quran:close-search'));
                onSearchActivate();
              }
              setGoToOpen((open) => !open);
            }}
            className="tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth hover:bg-(--border-light) sm:h-9 sm:w-9"
            data-tooltip="الانتقال إلى آية"
            aria-label="الانتقال إلى آية"
            aria-haspopup="dialog"
            aria-expanded={goToOpen}
            aria-controls={goToOpen ? 'go-to-ayah-panel' : undefined}
          >
            <Compass className={`h-4 w-4 sm:h-5 sm:w-5 ${goToOpen ? 'text-(--accent)' : 'text-(--header-text)'}`} />
          </button>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-(--accent)/10 sm:h-8 sm:w-8">
              <span className="text-xs font-bold text-(--accent-text) md:text-sm">
                {surahMeta.number}
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate whitespace-nowrap font-quran text-sm leading-tight text-(--surah-title-text) royal-blue-gold:border-s-2 royal-blue-gold:border-(--accent) royal-blue-gold:ps-2 sm:text-xl midnight-gold:border-s-2 midnight-gold:border-(--accent) midnight-gold:ps-2 md:text-2xl">
                {surahMeta.name}
              </h1>
              <p className="hidden truncate whitespace-nowrap text-[9px] text-(--header-text) opacity-80 min-[380px]:block sm:text-xs">
                {surahMeta.numberOfAyahs} آية -{' '}
                {surahMeta.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}
              </p>
            </div>
          </div>
        </div>

        <div className="col-span-2 row-start-2 w-full min-w-0 min-[842px]:col-span-1 min-[842px]:col-start-2 min-[842px]:row-start-1 min-[842px]:justify-self-center">
          <SearchBar
            surahs={surahs}
            currentSurah={surahMeta.number}
            onNavigateSurah={onNavigateSurah}
            onActivate={onSearchActivate}
            scriptId={settings.scriptId}
          />
        </div>

        <div className="col-start-2 row-start-1 flex min-w-0 items-center justify-end gap-0.5 min-[842px]:col-start-3 min-[842px]:justify-self-start sm:gap-1">
          {pagesOn && pageNumber && (
            <button
              type="button"
              onClick={() => onShowPage({ page: pageNumber })}
              className="tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-(--border-light) sm:h-9 sm:w-9"
              data-tooltip="المصحف"
              aria-label="المصحف"
            >
              <FileImage className="h-4 w-4 text-(--header-text) sm:h-5 sm:w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBookmarks}
            className="tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth hover:bg-(--border-light) sm:h-9 sm:w-9"
            data-tooltip="العلامات"
            aria-label="العلامات"
          >
            <Bookmark className={`h-4 w-4 ${bookmarksOpen ? 'text-(--accent)' : 'text-(--header-text)'} sm:h-5 sm:w-5`} />
          </button>

          <ThemeSelect theme={settings.theme} onChange={onThemeChange} compact />

          <button
            type="button"
            onClick={onOpenKeyboardHelp}
            className="tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth hover:bg-(--border-light) sm:h-9 sm:w-9"
            data-tooltip="اختصارات لوحة المفاتيح"
            aria-label="اختصارات لوحة المفاتيح"
          >
            <Keyboard className="h-4 w-4 text-(--header-text) sm:h-5 sm:w-5" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth hover:bg-(--border-light) sm:h-9 sm:w-9"
            data-tooltip="الإعدادات"
            aria-label="الإعدادات"
          >
            <Settings className={`h-4 w-4 ${settingsOpen ? 'text-(--accent)' : 'text-(--header-text)'} sm:h-5 sm:w-5`} />
          </button>
        </div>
      </div>

      {goToOpen && (
        <div
          ref={goToPanelRef}
          id="go-to-ayah-panel"
          role="dialog"
          aria-label="الانتقال إلى آية"
          data-nonmodal="true"
          className="absolute inset-x-0 top-full z-50 px-2 pt-2 sm:inset-x-auto sm:start-2 sm:w-80 sm:px-0 sm:pt-1"
        >
          <div className="w-full rounded-xl border border-(--border) bg-(--bg-card) p-3 shadow-2xl animate-scale-in">
            <GoToAyahForm
              surahs={surahs}
              currentSurah={surahMeta.number}
              onClose={() => setGoToOpen(false)}
              onNavigate={(surahNumber, ayahNumber) => {
                setGoToOpen(false);
                onNavigateSurah(surahNumber, ayahNumber);
              }}
              className="mt-0"
            />
          </div>
        </div>
      )}
    </header>
  );
}
