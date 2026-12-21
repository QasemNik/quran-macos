import { useRef, useState } from 'react';

import type { SurahMeta, SurahEdition, AppSettings, Theme } from '@/types/quran';
import AyahList from '@/components/reader/AyahList';
import { useReaderContextMenu } from '@/components/reader/hooks/useReaderContextMenu';
import ReaderHeader from '@/components/reader/ReaderHeader';
import KeyboardShortcutsHelp from '@/components/KeyboardShortcutsHelp';
import ReaderFooter from '@/components/reader/ReaderFooter';
import { ReaderErrorState, ReaderLoadingState } from '@/components/reader/ReaderStates';
import ContextMenu from '@/components/ContextMenu';
import { useReaderSelection } from '@/components/reader/hooks/useReaderSelection';
import { useReaderKeyboard } from '@/components/reader/hooks/useReaderKeyboard';
import { useReaderScrollState } from '@/components/reader/hooks/useReaderScrollState';
import { hasPageImages, type PageTarget } from '@/lib/pageImages';
import { BookOpen, Copy, Ellipsis } from 'lucide-react';

interface ReaderProps {
  surahMeta: SurahMeta | null;
  surahData: SurahEdition[] | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  settings: AppSettings;
  surahs: SurahMeta[];
  targetAyah: number | null;
  searchQuery: string;
  onPrev: () => void;
  onNext: () => void;
  onOpenSettings: () => void;
  onToggleSidebar: () => void;
  onOpenBookmarks: () => void;
  onShowPage: (target: PageTarget) => void;
  onThemeChange: (theme: Theme) => void;
  onNavigateSurah: (
    surahNumber: number,
    ayahNumber?: number,
    query?: string,
    record?: boolean
  ) => void;
  hasPrev: boolean;
  hasNext: boolean;
  hasOpenOverlay: boolean;
  bookmarksOpen: boolean;
  settingsOpen: boolean;
  onSearchActivate: () => void;
}

export default function Reader({
  surahMeta,
  surahData,
  loading,
  error,
  onRetry,
  settings,
  surahs,
  targetAyah,
  searchQuery,
  onPrev,
  onNext,
  onOpenSettings,
  onToggleSidebar,
  onOpenBookmarks,
  onShowPage,
  onThemeChange,
  onNavigateSurah,
  hasPrev,
  hasNext,
  hasOpenOverlay,
  bookmarksOpen,
  settingsOpen,
  onSearchActivate,
}: ReaderProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollFrameRef = useRef<number | null>(null);
  const [keyboardHelpOpen, setKeyboardHelpOpen] = useState(false);
  const ayahRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  // Page images
  const pagesOn = hasPageImages();

  const { menu, menuItems, closeMenu, handleContextMenu } = useReaderContextMenu({
    scrollRef,
    surahMeta,
    surahData,
    settings,
  });
  const readerShortcutsBlocked = hasOpenOverlay || keyboardHelpOpen || Boolean(menu);

  const {
    selectionCopy,
    setSelectionCopy,
    selectedAyahs,
    setSelectedAyahs,
    bookmarkFeedback,
    setBookmarkFeedback,
    keyboardSelectionAnchorRef,
    handleToggleAyahSelection,
    clearReaderSelection,
    handleReaderAreaClick,
    activeCopy,
    updateMultiAyahSelection,
    handleCopySelectedAyahs,
  } = useReaderSelection({
    scrollRef,
    surahMeta,
    surahData,
    settings,
    readerShortcutsBlocked,
  });

  useReaderKeyboard({
    loading,
    readerShortcutsBlocked,
    scrollRef,
    surahData,
    ayahRefs,
    selectedAyahs,
    surahMeta,
    pagesOn,
    onShowPage,
    searchQuery,
    targetAyah,
    handleToggleAyahSelection,
    clearReaderSelection,
    hasPrev,
    hasNext,
    onPrev,
    onNext,
    setKeyboardHelpOpen,
    setSelectedAyahs,
    setSelectionCopy,
    keyboardSelectionAnchorRef,
    setBookmarkFeedback,
  });

  // Save last read position while scrolling
  const activeSurahNumber = surahMeta?.number;

  const { handleReaderScroll } = useReaderScrollState({
    scrollRef,
    scrollFrameRef,
    ayahRefs,
    activeSurahNumber,
    surahData,
    surahMetaNumber: surahMeta?.number,
    targetAyah,
    hasOpenOverlay,
    keyboardHelpOpen,
    menu,
    closeMenu,
    selectedAyahsSize: selectedAyahs.size,
    selectionCopy,
    clearReaderSelection,
  });

  // Keep the three early states separate from the reader layout.
  if (error && !surahData) {
    return <ReaderErrorState error={error} onRetry={onRetry} />;
  }
  if (loading && !surahData) return <ReaderLoadingState />;
  if (!surahMeta || !surahData || !surahData[0]) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-(--accent)/10 flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-(--accent)" />
          </div>
          <div className="flex items-center gap-2">
            <Ellipsis className=" text-(--accent) animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col min-w-0 min-h-0 h-full bg-(--study-bg)">

      <ReaderHeader
        surahMeta={surahMeta}
        surahData={surahData}
        settings={settings}
        surahs={surahs}
        pagesOn={pagesOn}
        onToggleSidebar={onToggleSidebar}
        onShowPage={onShowPage}
        onOpenBookmarks={onOpenBookmarks}
        onThemeChange={onThemeChange}
        onOpenSettings={onOpenSettings}
        onOpenKeyboardHelp={() => setKeyboardHelpOpen(true)}
        onNavigateSurah={onNavigateSurah}
        bookmarksOpen={bookmarksOpen}
        settingsOpen={settingsOpen}
        onSearchActivate={onSearchActivate}
      />

      {loading && surahData && (
       <div className="absolute inset-0 z-10 flex-1 flex items-center justify-center">
       <div className="flex flex-col items-center gap-4">
         <div className="w-16 h-16 rounded-2xl bg-(--accent)/10 flex items-center justify-center">
           <BookOpen className="w-8 h-8 text-(--accent)" />
         </div>
         <div className="flex items-center gap-2">
           <Ellipsis className="w-8 h-8 text-(--accent) animate-pulse" />
         </div>
       </div>
     </div>
      )}
      {error && surahData && (
        <div className="flex items-center justify-center gap-3 px-4 py-2 text-xs text-(--danger)" role="alert">
          <span>تعذّر تحديث السورة</span>
          <button type="button" onClick={onRetry} className="cursor-pointer underline underline-offset-2">
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* ==================== SCROLLABLE CONTENT ==================== */}

      <div
        ref={scrollRef}
        onContextMenu={handleContextMenu}
        onScroll={handleReaderScroll}
        onClick={handleReaderAreaClick}
        onMouseUp={updateMultiAyahSelection}
        onKeyUp={updateMultiAyahSelection}
        className="flex-1 min-h-0 overflow-y-auto pb-24 sm:pb-28"
      >

        <AyahList
          surahMeta={surahMeta}
          surahData={surahData}
          settings={settings}
          targetAyah={targetAyah}
          searchQuery={searchQuery}
          pagesOn={pagesOn}
          onShowPage={onShowPage}
          ayahRefs={ayahRefs}
          selectedAyahs={selectedAyahs}
          onToggleAyahSelection={handleToggleAyahSelection}
        />
      </div>

      {activeCopy && (
        <div className="absolute bottom-20 left-4 z-30">
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void handleCopySelectedAyahs()}
            className="cursor-pointer inline-flex items-center mb-7 gap-2 rounded-full bg-(--accent) px-4  
            py-2.5 text-sm font-medium text-(--accent-contrast) shadow-lg transition-smooth hover:brightness-110
            focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
          >
            <Copy className="h-4 w-4" />
            {selectionCopy
              ? activeCopy.count === 1
                ? 'نسخ النص المحدد'
                : `نسخ النص المحدد (${activeCopy.count} آيات)`
              : activeCopy.count === 1
                ? 'نسخ الآية المحددة'
                : `نسخ الآيات المحددة (${activeCopy.count})`}
          </button>
        </div>
      )}

      {bookmarkFeedback && (
        <div
          role="status"
          aria-live="polite"
          dir="rtl"
          className="pointer-events-none absolute bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-(--border) bg-(--bg-card) px-4 py-2 text-sm font-medium text-(--text-primary) shadow-lg"
        >
          {bookmarkFeedback === 'added'
            ? 'أُضيفت العلامة'
            : bookmarkFeedback === 'removed'
              ? 'أُزيلت العلامة'
              : 'تم تحديث العلامات'}
        </div>
      )}

      <ReaderFooter
        hasPrev={hasPrev}
        hasNext={hasNext}
        onPrev={onPrev}
        onNext={onNext}
      />

      {/* ==================== CONTEXT MENU ==================== */}

      {menu && menuItems.length > 0 && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems}
          onClose={closeMenu}
        />
      )}

      {keyboardHelpOpen && (
        <KeyboardShortcutsHelp onClose={() => setKeyboardHelpOpen(false)} />
      )}

    </div>
  );
}