import { BookOpen, RefreshCw } from 'lucide-react';
import type { CopyStatus } from '@/app/hooks/useCopyStatus';

export function AppLoadingState() {
  return (
    <div className="min-h-screen bg-(--bg-primary) flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-(--accent)/10 flex items-center justify-center">
          <BookOpen className="w-8 h-8 text-(--accent)" />
        </div>
        <div className="flex items-center gap-2" aria-label="Loading">
          <span className="loading-dot" />
          <span className="loading-dot" />
          <span className="loading-dot" />
        </div>
      </div>
    </div>
  );
}

export function AppListErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-(--bg-primary) p-6" role="alert">
      <div className="max-w-md text-center space-y-3">
        <BookOpen className="w-10 h-10 text-(--accent) mx-auto" />
        <p className="text-(--text-primary)">
          تعذّر تحميل قائمة السور.
        </p>
        <button onClick={onRetry} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-(--accent) text-(--accent-contrast)">
          <RefreshCw className="w-4 h-4" />
          إعادة المحاولة
        </button>
      </div>
    </div>
  );
}

export function CopyStatusToast({ status }: { status: CopyStatus }) {
  return (
    <div
      className={`fixed bottom-24 right-6 z-120 w-fit max-w-[calc(100vw-2rem)] max-h-[40vh] overflow-y-auto whitespace-pre-wrap wrap-break-word rounded-xl border border-(--border) bg-(--bg-card) px-4 py-3 text-sm leading-6 shadow-xl
            ${status.success ? 'border-(--accent)' : 'border-(--danger)'}`}
      dir="auto"
      role={status.success ? 'status' : 'alert'}
      aria-live={status.success ? 'polite' : 'assertive'}
    >
      {status.message}
    </div>
  );
}
