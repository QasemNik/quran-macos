import { useCallback, useEffect, useState } from 'react';
import type { PageTarget } from '@/lib/pageImages';

/** Ask the header search box to close itself (it listens for this event). */
function closeSearchBox() {
  window.dispatchEvent(new Event('quran:close-search'));
}

/** Ask the header "go to ayah" panel to close itself (it listens for this event). */
function closeGoToAyah() {
  window.dispatchEvent(new Event('quran:close-goto'));
}

interface AppPanelsOptions {
  viewPage: PageTarget | null;
  updateAvailable: boolean;
  dismissedUpdate: boolean;
  toggleTheme: () => void;
  clearSearchQuery: () => void;
}

/** Owns the mutually exclusive side panels and the global keyboard shortcuts. */
export function useAppPanels({
  viewPage,
  updateAvailable,
  dismissedUpdate,
  toggleTheme,
  clearSearchQuery,
}: AppPanelsOptions) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);

  const handleToggleSidebar = useCallback(() => {
    closeSearchBox();
    closeGoToAyah();
    setSidebarOpen((open) => {
      if (open) {
        setSettingsOpen(false);
        setBookmarksOpen(false);
        clearSearchQuery();
        return false;
      }
      setSettingsOpen(false);
      setBookmarksOpen(false);
      clearSearchQuery();
      return true;
    });
  }, [clearSearchQuery]);

  const handleOpenBookmarks = useCallback(() => {
    closeSearchBox();
    closeGoToAyah();
    setSidebarOpen(false);
    setSettingsOpen(false);
    clearSearchQuery();
    setBookmarksOpen((open) => !open);
  }, [clearSearchQuery]);

  const handleToggleSettings = useCallback(() => {
    closeSearchBox();
    closeGoToAyah();
    setSidebarOpen(false);
    setBookmarksOpen(false);
    clearSearchQuery();
    setSettingsOpen((open) => !open);
  }, [clearSearchQuery]);

  // Focusing the search box closes every open panel.
  const handleSearchActivate = useCallback(() => {
    closeGoToAyah();
    setSidebarOpen(false);
    setBookmarksOpen(false);
    setSettingsOpen(false);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        setBookmarksOpen(false);
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Global application shortcuts. They stay inactive while typing in an editable
  // control or while the Mushaf image / update overlay is open.
  useEffect(() => {
    const handleGlobalShortcuts = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.key === 'Escape') return;

      const target = event.target instanceof HTMLElement ? event.target : null;
      const command = event.ctrlKey || event.metaKey;
      const isSearchShortcut = command && !event.altKey && !event.shiftKey && event.code === 'KeyF';
      const plainAlt = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      const isSearchInput = Boolean(target?.hasAttribute('data-quran-search'));
      const isEditable = Boolean(target && (
        target.matches('input, textarea, select, [contenteditable="true"]') ||
        target.isContentEditable
      ));

      // Do not hijack typing or controls. Ctrl/Cmd+F alone is allowed in the
      // search input itself so the current query can be selected again. Plain
      // Alt shortcuts (S/G/B/T) are also allowed because they do not type text.
      if (target?.closest('[role="dialog"]:not([data-nonmodal="true"])')) return;
      if (isEditable && !(isSearchShortcut && isSearchInput) && !plainAlt) return;

      if (viewPage !== null || (updateAvailable && !dismissedUpdate)) return;

      // Ctrl/Cmd+F: focus the Quran search box directly.
      if (isSearchShortcut) {
        event.preventDefault();
        setSidebarOpen(false);
        setBookmarksOpen(false);
        setSettingsOpen(false);
        window.dispatchEvent(new Event('quran:focus-search'));
        return;
      }

      // Alt+S: open/close the surah list.
      if (plainAlt && event.code === 'KeyS') {
        event.preventDefault();
        closeSearchBox();
        closeGoToAyah();
        setBookmarksOpen(false);
        setSettingsOpen(false);
        setSidebarOpen((open) => !open);
        return;
      }

      // Alt+G: open/close the "go to ayah" panel.
      if (plainAlt && event.code === 'KeyG') {
        event.preventDefault();
        closeSearchBox();
        setSidebarOpen(false);
        setBookmarksOpen(false);
        setSettingsOpen(false);
        window.dispatchEvent(new Event('quran:toggle-goto'));
        return;
      }

      // Alt+B: open/close saved bookmarks.
      if (plainAlt && event.code === 'KeyB') {
        event.preventDefault();
        closeSearchBox();
        closeGoToAyah();
        setSidebarOpen(false);
        setSettingsOpen(false);
        setBookmarksOpen((open) => !open);
        return;
      }

      // Ctrl/Cmd+Comma: open/close settings.
      if (command && !event.altKey && !event.shiftKey && event.code === 'Comma') {
        event.preventDefault();
        closeSearchBox();
        closeGoToAyah();
        setSidebarOpen(false);
        setBookmarksOpen(false);
        setSettingsOpen((open) => !open);
        return;
      }

      // Alt+T: switch between light and dark appearance.
      if (plainAlt && event.code === 'KeyT') {
        event.preventDefault();
        toggleTheme();
      }
    };

    window.addEventListener('keydown', handleGlobalShortcuts);
    return () => window.removeEventListener('keydown', handleGlobalShortcuts);
  }, [viewPage, updateAvailable, dismissedUpdate, toggleTheme]);

  return {
    sidebarOpen,
    setSidebarOpen,
    settingsOpen,
    setSettingsOpen,
    bookmarksOpen,
    setBookmarksOpen,
    toggleSidebar: handleToggleSidebar,
    openBookmarks: handleOpenBookmarks,
    toggleSettings: handleToggleSettings,
    searchActivate: handleSearchActivate,
  };
}
