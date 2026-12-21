import { useCallback, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { BookOpen, Download, X } from 'lucide-react';
import { useDialogA11y } from '@/lib/dialogA11y';

type UpdatePageProps = {
  version: string;
  onUpdate: () => void;
  onDismiss: () => void;
  /** `download` opens the release page; `apply` refreshes the web app. */
  mode?: 'download' | 'apply';
};

/** Full-screen Arabic update prompt. Desktop updates are installed by the user. */
export default function UpdatePage({
  version,
  onUpdate,
  onDismiss,
  mode = 'download',
}: UpdatePageProps) {
  const isDownload = mode === 'download';
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  const handleUpdate = useCallback(() => {
    onUpdate();
  }, [onUpdate]);

  const handleKeyDown = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    onDismiss();
  }, [onDismiss]);

  useDialogA11y({ containerRef: dialogRef, initialFocusRef: primaryRef });

  return (
    <div
      dir="rtl"
      lang="ar"
      className="fixed inset-0 z-120 flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-dialog-title"
      onKeyDown={handleKeyDown}
    >
      {/* backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onDismiss}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative z-10 max-w-md w-full rounded-3xl border border-(--border) bg-(--bg-card) p-6 shadow-2xl animate-scale-in text-right"
      >
        <div className="flex flex-col items-center gap-3 mb-3">
          <div className="w-14 h-14 rounded-2xl bg-(--accent)/10 flex items-center justify-center text-(--accent)">
            {isDownload ? (
              <Download className="w-7 h-7" />
            ) : (
              <BookOpen className="w-7 h-7" />
            )}
          </div>
          <div className="text-(--text-secondary) text-xs tracking-wide">
            قارئ القرآن بدون اتصال
          </div>
        </div>

        <h2 id="update-dialog-title" className="text-xl font-bold text-(--text-primary) mb-1">
          {isDownload ? 'إصدار جديد متاح' : 'تحديث جديد متاح'}
        </h2>
        <p className="text-(--text-secondary) text-sm mb-4 leading-relaxed">
          {isDownload
            ? `يتوفّر إصدار جديد من البرنامج${version ? ` (الإصدار ${version})` : ''}. سيبدأ تنزيل النسخة المناسبة في متصفحك، ويمكنك تثبيتها يدويًا بعد اكتمال التنزيل.`
            : `هناك إصدار جديد من البرنامج${version ? ` (الإصدار ${version})` : ''}. هل تريد التحديث الآن؟`}
        </p>

        <div className="text-(--text-secondary) text-xs mb-6 text-right">
          {isDownload ? 'لا يتم تحديث البرنامج تلقائيًا' : 'قارئ القرآن الكريم'}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            ref={primaryRef}
            type="button"
            onClick={handleUpdate}
            className="flex-1 rounded-xl bg-(--accent) px-4 py-2.5 text-sm font-medium text-(--accent-contrast) transition-smooth hover:bg-(--accent-hover)"
          >
            {isDownload ? 'تنزيل النسخة الجديدة' : 'تحديث الآن'}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="flex-1 rounded-xl border border-(--border) px-4 py-2.5 text-sm font-medium text-(--text-primary) bg-(--bg-secondary) transition-smooth hover:bg-(--border-light)"
          >
            في وقت لاحق
          </button>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="absolute left-4 top-4 p-2 rounded-md text-(--text-secondary) hover:text-(--text-primary) transition-smooth"
          aria-label="إغلاق"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
