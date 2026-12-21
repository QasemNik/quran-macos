import { useRef, useState } from 'react';
import { Bookmark, X, Trash2, BookOpen } from 'lucide-react';
import type { QuranScriptId } from '@/types/quran';
import { clearBookmarks, getBookmarks, removeBookmark, useBookmarksVersion, type BookmarkEntry } from '@/lib/bookmarks';
import { useDialogA11y } from '@/lib/dialogA11y';
import DrawerOverlay from '@/components/DrawerOverlay';
import { useBookmarkedSurahDisplay } from '@/components/bookmarks/useBookmarkedSurahDisplay';

interface BookmarksPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (surahNumber: number, ayahNumber: number) => void;
  scriptId: QuranScriptId;
}

export default function BookmarksPanel({ isOpen, onClose, onNavigate, scriptId }
  : BookmarksPanelProps) {
  useBookmarksVersion();

  const bookmarks = getBookmarks().sort(
    (a, b) => b.createdAt - a.createdAt
  );
  
  const surahNumbersKey = [
    ...new Set(bookmarks.map((item) => item.surahNumber)),
  ]
    .sort((a, b) => a - b)
    .join(','); 
  // The displayed ayah text follows the selected script, so a script change
  // reloads the labels even when the bookmark list itself is unchanged.
  const { loading, loadError, displaySurahData } = useBookmarkedSurahDisplay({
    isOpen,
    surahNumbersKey,
    scriptId,
  });
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useDialogA11y({ containerRef: dialogRef, initialFocusRef: closeButtonRef, isOpen });
  
  const handleRemove = (surahNumber: number, ayahNumber: number) => {
    removeBookmark(surahNumber, ayahNumber);
  };

  const closePanel = () => {
    setConfirmClear(false);
    onClose();
  };

  const handleNavigate = (surahNumber: number, ayahNumber: number) => {
    onNavigate(surahNumber, ayahNumber);
    closePanel();
  };

  return (
    <>
      {isOpen && <DrawerOverlay className="fixed z-40" onClose={closePanel} ariaHidden />}
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal={isOpen}
        aria-label="الآيات المعلّمة"
        aria-hidden={!isOpen}
        className={`fixed right-0 w-80 bg-(--bg-card) shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out overflow-hidden ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          top: 'var(--header-bottom, 0px)',
          bottom: 'var(--footer-height, 0px)',
        }}
      >
        <div className="sticky top-0 bg-(--bg-card) border-b border-(--border) px-4 py-3 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-(--accent)" />
            <h2 className="text-sm font-semibold">
              {'الآيات المعلّمة'}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {bookmarks.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                aria-label="حذف كل العلامات"
                className="px-2 py-1.5 rounded-lg text-xs text-(--text-secondary) hover:text-(--danger) hover:bg-(--danger-hover) transition-smooth focus-visible:outline-2 focus-visible:outline-(--accent)"
              >
                {'حذف الكل'}
              </button>
            )}
            {bookmarks.length > 0 && confirmClear && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => { clearBookmarks(); setConfirmClear(false); }}
                  className="px-2 py-1.5 rounded-lg text-xs font-medium text-(--danger) hover:bg-(--danger-hover) transition-smooth focus-visible:outline-2 focus-visible:outline-(--accent)"
                >
                  {'تأكيد الحذف'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1.5 rounded-lg text-xs text-(--text-secondary) hover:bg-(--bg-secondary) transition-smooth focus-visible:outline-2 focus-visible:outline-(--accent)"
                >
                  {'إلغاء'}
                </button>
              </div>
            )}
            <button
              ref={closeButtonRef}
              onClick={closePanel}
              aria-label="إغلاق العلامات"
              className="p-1.5 rounded-lg hover:bg-(--border-light) transition-smooth focus-visible:outline-2 focus-visible:outline-(--accent)"
            >
              <X className="w-5 h-5 text-(--text-secondary)" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {bookmarks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full px-8 text-center">
              <Bookmark className="w-12 h-12 text-(--border) mb-3" />
              <p className="text-sm text-(--text-secondary)">
                {'لا توجد آيات معلّمة بعد'}
              </p>
              <p className="text-xs text-(--text-secondary) mt-1">
                {'اضغط على علامة الآية لحفظها'}
              </p>
            </div>
          ) : (
            <div className="p-2">
              {loading && <p className="px-3 py-2 text-xs text-(--text-secondary)" role="status">{'جارٍ تحميل الآيات…'}</p>}
              {loadError && <p className="px-3 py-2 text-xs text-(--danger)" role="alert">{'تعذّر تحميل بعض الآيات؛ يمكنك الانتقال إليها بأرقامها.'}</p>}
              {bookmarks.map((bm: BookmarkEntry) => {
                const detail = displaySurahData[bm.surahNumber];
                const name = detail?.meta.name ?? `سورة ${bm.surahNumber}`;
                const englishName = detail?.meta.englishName ?? '';
                const text = detail?.ayahs[bm.ayahNumber - 1] ?? '';
                return (
                  <div
                    key={bm.key}
                    className="group flex items-start gap-3 px-3 py-3 rounded-lg mb-1 hover:bg-(--bg-secondary) transition-smooth"
                  >
                    <div className="w-9 h-9 rounded-lg bg-(--accent)/10 flex items-center justify-center shrink-0 mt-0.5">
                      <BookOpen className="w-4 h-4 text-(--accent)" />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigate(bm.surahNumber, bm.ayahNumber)}
                      className="flex-1 min-w-0 text-start  focus-visible:outline-2 focus-visible:outline-(--accent) rounded"
                      aria-label={`الانتقال إلى ${name}، الآية ${bm.ayahNumber}`}
                    >
                      <div className="flex items-center justify-between mb-1 gap-2">
                        <span className="text-xs font-medium text-(--accent-text)">
                          {name} · {bm.surahNumber}:{bm.ayahNumber}
                        </span>
                        <span className="text-xs text-(--text-secondary)">
                          {englishName}
                        </span>
                      </div>
                      <p className="font-quran text-sm text-(--text-primary) leading-relaxed line-clamp-2" dir="rtl">
                        {text || (loading ? '…' : '')}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemove(bm.surahNumber, bm.ayahNumber)}
                      className="shrink-0 p-1.5 rounded-lg hover:bg-(--danger-hover) transition-smooth opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100  focus-visible:outline-2 focus-visible:outline-(--accent)"
                      aria-label={`حذف علامة الآية ${bm.ayahNumber}`}
                    >
                      <Trash2 className="w-4 h-4 text-(--danger)" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
