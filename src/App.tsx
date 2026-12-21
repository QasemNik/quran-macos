import { useCallback, useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import Reader from '@/components/Reader';
import SettingsPanel from '@/components/SettingsPanel';
import BookmarksPanel from '@/components/BookmarksPanel';
import PageViewer from '@/components/PageViewer';
import UpdatePage from '@/components/UpdatePage';
import { AppListErrorState, AppLoadingState, CopyStatusToast } from '@/components/app/AppStates';
import type { PageTarget } from '@/lib/pageImages';
import type { AppSettings } from '@/types/quran';
import { loadSettings, saveSettings } from '@/lib/quranData';
import { purgeLegacyStorage } from '@/lib/viewStats';
import { useCopyStatus } from '@/app/hooks/useCopyStatus';
import { useServiceWorkerUpdate } from '@/app/hooks/useServiceWorkerUpdate';
import { useDesktopUpdate } from '@/app/hooks/useDesktopUpdate';
import { useAppTheme } from '@/app/hooks/useAppTheme';
import { useAppPanels } from '@/app/hooks/useAppPanels';
import { useQuranSession, useSurahPreload } from '@/app/hooks/useQuranSession';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewPage, setViewPage] = useState<PageTarget | null>(null);
  const copyStatus = useCopyStatus();
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate();
  const [dismissedUpdate, setDismissedUpdate] = useState(false);
  const desktopUpdate = useDesktopUpdate();
  const showDesktopPrompt = desktopUpdate.version !== null;
  const showWebUpdate = updateAvailable && !dismissedUpdate && !showDesktopPrompt;

  useEffect(() => {
    purgeLegacyStorage();
  }, []);

  const clearSearchQuery = useCallback(() => setSearchQuery(''), []);
  const { handleThemeChange, handleToggleTheme } = useAppTheme(settings, setSettings);
  const session = useQuranSession(settings.scriptId, setSearchQuery);
  const { setLoading, setError } = session;
  const panels = useAppPanels({
    viewPage,
    updateAvailable,
    dismissedUpdate,
    toggleTheme: handleToggleTheme,
    clearSearchQuery,
  });
  useSurahPreload(session.currentSurah, session.loadedSurahNumber, settings.scriptId);

  const handleSettingsChange = useCallback((next: AppSettings) => {
    const scriptChanged = next.scriptId !== settings.scriptId;
    setSettings(next);
    saveSettings(next);
    if (scriptChanged) {
      // Re-render the same surah with the newly selected script; keep the old
      // text visible under the loading overlay until the new text is ready.
      setError(null);
      setLoading(true);
    }
  }, [settings.scriptId, setError, setLoading]);

  if (session.listLoading) return <AppLoadingState />;

  if (session.listError) return <AppListErrorState onRetry={session.retryList} />;

  return (
    <div className="h-screen flex overflow-hidden bg-(--bg-primary)">
      <Sidebar
        surahs={session.surahs}
        currentSurah={session.currentSurah}
        onSelectSurah={session.selectSurah}
        onNavigateAyah={session.navigateSurah}
        isOpen={panels.sidebarOpen}
        onClose={() => panels.setSidebarOpen(false)}
      />

      {/* Reset reader-local selection state when the newly loaded surah replaces the previous one. */}
      <Reader
        key={session.loadedSurahNumber ?? 'reader'}
        surahMeta={session.surahMeta}
        surahData={session.surahData}
        loading={session.loading}
        error={session.error}
        onRetry={session.retrySurah}
        settings={settings}
        surahs={session.surahs}
        targetAyah={session.targetAyah}
        searchQuery={searchQuery}
        onPrev={session.prevSurah}
        onNext={session.nextSurah}
        onOpenSettings={panels.toggleSettings}
        bookmarksOpen={panels.bookmarksOpen}
        settingsOpen={panels.settingsOpen}
        onSearchActivate={panels.searchActivate}
        onToggleSidebar={panels.toggleSidebar}
        onOpenBookmarks={panels.openBookmarks}
        onShowPage={setViewPage}
        onThemeChange={handleThemeChange}
        onNavigateSurah={session.navigateSurah}
        hasPrev={session.displayedSurahNumber !== null && session.displayedSurahNumber > 1}
        hasNext={session.displayedSurahNumber !== null && session.displayedSurahNumber < 114}
        hasOpenOverlay={panels.sidebarOpen || panels.settingsOpen || panels.bookmarksOpen || viewPage !== null || showWebUpdate || showDesktopPrompt}
      />

      <SettingsPanel
        settings={settings}
        onChange={handleSettingsChange}
        isOpen={panels.settingsOpen}
        onClose={() => panels.setSettingsOpen(false)}
      />
      <PageViewer
        target={viewPage}
        surahs={session.surahs}
        onClose={() => setViewPage(null)}
        onChangePage={(page) => setViewPage((value) => (value ? { ...value, page } : value))}
      />
      <BookmarksPanel
        isOpen={panels.bookmarksOpen}
        onClose={() => panels.setBookmarksOpen(false)}
        onNavigate={session.navigateSurah}
        scriptId={settings.scriptId}
      />

      {copyStatus && <CopyStatusToast status={copyStatus} />}

      {showDesktopPrompt && (
        <UpdatePage
          version={desktopUpdate.version ?? ''}
          onUpdate={desktopUpdate.accept}
          onDismiss={desktopUpdate.dismiss}
          mode="download"
        />
      )}

      {showWebUpdate && (
        <UpdatePage
          version=""
          onUpdate={() => {
            void applyUpdate();
            setDismissedUpdate(true);
          }}
          onDismiss={() => setDismissedUpdate(true)}
          mode="apply"
        />
      )}
    </div>
  );
}