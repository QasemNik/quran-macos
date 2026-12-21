import { useEffect, type RefObject } from 'react';

import type { SurahEdition, SurahMeta } from '@/types/quran';
import type { PageTarget } from '@/lib/pageImages';
import { isBookmarked, toggleBookmarks } from '@/lib/bookmarks';
function isDialogOrEditable(target: EventTarget | null): boolean {
  return (target instanceof Element && Boolean(target.closest('input, textarea, select, [role="dialog"]'))) ||
    (target instanceof HTMLElement && target.isContentEditable);
}

interface UseReaderKeyboardOptions {
  loading: boolean;
  readerShortcutsBlocked: boolean;
  scrollRef: RefObject<HTMLDivElement | null>;
  surahData: SurahEdition[] | null;
  ayahRefs: RefObject<Map<number, HTMLDivElement>>;
  selectedAyahs: Set<number>;
  surahMeta: SurahMeta | null;
  pagesOn: boolean;
  onShowPage: (target: PageTarget) => void;
  searchQuery: string;
  targetAyah: number | null;
  handleToggleAyahSelection: (ayahNumber: number) => void;
  clearReaderSelection: (clearNativeText?: boolean) => void;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  setKeyboardHelpOpen: (value: boolean) => void;
  setSelectedAyahs: (value: Set<number> | ((previous: Set<number>) => Set<number>)) => void;
  setSelectionCopy: (value: null) => void;
  keyboardSelectionAnchorRef: RefObject<number | null>;
  setBookmarkFeedback: (value: 'added' | 'removed' | 'updated' | null) => void;
}

export function useReaderKeyboard({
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
}: UseReaderKeyboardOptions) {
  // Keyboard navigation is scoped to the reader and never hijacks typing,
  // native text selection, or controls elsewhere in the application.
  useEffect(() => {
    const handleAyahKeyboard = (event: KeyboardEvent) => {
      if (event.defaultPrevented || loading || readerShortcutsBlocked) return;

      const activeElement = document.activeElement;
      if (isDialogOrEditable(event.target) || isDialogOrEditable(activeElement)) return;

      // Alt+H opens the Arabic keyboard-shortcuts guide.
      if (
        !event.repeat && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
        event.code === 'KeyH'
      ) {
        event.preventDefault();
        setKeyboardHelpOpen(true);
        return;
      }

      if (event.altKey) return;

      // A mouse-created text range takes priority over whole-ayah shortcuts.
      // This keeps Shift+Arrow available for extending a partial Arabic selection.
      const nativeSelection = window.getSelection();
      const readerRoot = scrollRef.current;
      const hasNativeTextSelection = Boolean(
        readerRoot && nativeSelection && !nativeSelection.isCollapsed &&
        nativeSelection.toString().trim() && (
          (nativeSelection.anchorNode && readerRoot.contains(nativeSelection.anchorNode)) ||
          (nativeSelection.focusNode && readerRoot.contains(nativeSelection.focusNode))
        )
      );
      if (hasNativeTextSelection) return;

      const totalAyahs = surahData?.[0]?.ayahs.length ?? 0;
      if (totalAyahs < 1) return;

      const focusAyah = (ayahNumber: number) => {
        const row = ayahRefs.current.get(ayahNumber)?.querySelector<HTMLElement>('[data-ayah-row]');
        if (!row) return false;
        row.focus({ preventScroll: true });
        row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return true;
      };

      // With no ayah row focused, a plain Up/Down starts navigation at the first ayah.
      // This leaves focused controls and every modified arrow shortcut unchanged.
      const plainVerticalArrow =
        !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
        (event.key === 'ArrowUp' || event.key === 'ArrowDown');
      const focusedAyahRow =
        activeElement instanceof HTMLElement &&
        Boolean(readerRoot?.contains(activeElement)) &&
        activeElement.matches('[data-ayah-row]');
      // Plain Up/Down only jumps to the first ayah when nothing is focused,
      // there is no active search and no ayah is selected. This gives the
      // user a keyboard way to start ayah navigation from scratch.
      if (
        plainVerticalArrow && !focusedAyahRow &&
        (activeElement === document.body || activeElement === document.documentElement) &&
        !searchQuery?.trim() && selectedAyahs.size === 0
      ) {
        event.preventDefault();
        setSelectionCopy(null);
        keyboardSelectionAnchorRef.current = 1;
        setSelectedAyahs(new Set([1]));
        focusAyah(1);
        return;
      }

      // During an active search, when no ayah row is focused, focus the
      // currently displayed searched ayah so subsequent arrow keys can
      // navigate from it instead of doing nothing.
      if (
        plainVerticalArrow && !focusedAyahRow &&
        searchQuery?.trim() && targetAyah &&
        (activeElement === document.body || activeElement === document.documentElement)
      ) {
        event.preventDefault();
        setSelectionCopy(null);
        keyboardSelectionAnchorRef.current = targetAyah;
        focusAyah(targetAyah);
        return;
      }

      const isCommandKey = event.ctrlKey || event.metaKey;

      // Ctrl+Left / Ctrl+Right: move to the previous / next surah.
      if (isCommandKey && !event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        clearReaderSelection();
        if (event.key === 'ArrowRight' && hasPrev) onPrev();
        if (event.key === 'ArrowLeft' && hasNext) onNext();
        return;
      }

      // Ctrl+Home / Ctrl+End: focus the first / last ayah in this surah.
      if (isCommandKey && !event.shiftKey && (event.key === 'Home' || event.key === 'End')) {
        event.preventDefault();
        const targetAyah = event.key === 'Home' ? 1 : totalAyahs;
        setSelectedAyahs(new Set());
        setSelectionCopy(null);
        keyboardSelectionAnchorRef.current = targetAyah;
        focusAyah(targetAyah);
        return;
      }

      // Ayah-to-ayah movement and range selection require an ayah row to be focused.
      if (
        !(activeElement instanceof HTMLElement) ||
        !readerRoot?.contains(activeElement) ||
        !activeElement.matches('[data-ayah-row]')
      ) return;

      const currentAyah = Number(activeElement.dataset.ayahRow);
      if (!Number.isInteger(currentAyah) || currentAyah < 1) return;

      const plainKey = !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;

      if (plainKey && (event.code === 'KeyS' || event.key.toLowerCase() === 's')) {
        event.preventDefault();
        handleToggleAyahSelection(currentAyah);
        return;
      }

      // B toggles the focused ayah, or every currently selected ayah, in bookmarks.
      // Pressing it again removes the same ayah(s) from the bookmarks.
      if (plainKey && event.code === 'KeyB' && surahMeta) {
        event.preventDefault();
        const numbers = selectedAyahs.size > 0 ? [...selectedAyahs] : [currentAyah];
        const bookmarkStates = numbers.map((number) => isBookmarked(surahMeta.number, number));
        const allBookmarked = bookmarkStates.every(Boolean);
        const noneBookmarked = bookmarkStates.every((bookmarked) => !bookmarked);
        toggleBookmarks(numbers.map((number) => ({
          surahNumber: surahMeta.number,
          ayahNumber: number,
        })));
        setBookmarkFeedback(allBookmarked ? 'removed' : noneBookmarked ? 'added' : 'updated');
        setSelectionCopy(null);
        return;
      }

      // M opens the Mushaf page and highlights the focused ayah.
      if (plainKey && event.code === 'KeyM' && pagesOn) {
        const page = surahData?.[0]?.ayahs[currentAyah - 1]?.page;
        if (page && surahMeta) {
          event.preventDefault();
          onShowPage({ page, surah: surahMeta.number, ayah: currentAyah });
        }
        return;
      }

      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      if (isCommandKey && !event.shiftKey) return;

      event.preventDefault();
      const direction = event.key === 'ArrowUp' ? -1 : 1;
      const anchor = keyboardSelectionAnchorRef.current ?? currentAyah;
      let nextAyah: number;

      if (event.shiftKey) {
        // Shift+Arrow adds a contiguous ayah range. Ctrl/Cmd+Shift+Arrow
        // extends that range to the beginning/end of the current surah.
        nextAyah = isCommandKey
          ? direction < 0 ? 1 : totalAyahs
          : Math.min(totalAyahs, Math.max(1, currentAyah + direction));

        const first = Math.min(anchor, nextAyah);
        const last = Math.max(anchor, nextAyah);
        const nextSelection = new Set<number>();
        for (let number = first; number <= last; number += 1) nextSelection.add(number);

        keyboardSelectionAnchorRef.current = anchor;
        setSelectionCopy(null);
        setSelectedAyahs(nextSelection);
        focusAyah(nextAyah);
        return;
      }

      // Plain arrows move focus and clear the previous whole-ayah selection.
      nextAyah = Math.min(totalAyahs, Math.max(1, currentAyah + direction));
      if (nextAyah === currentAyah) return;

      setSelectedAyahs(new Set());
      setSelectionCopy(null);
      keyboardSelectionAnchorRef.current = nextAyah;
      focusAyah(nextAyah);
    };

    document.addEventListener('keydown', handleAyahKeyboard);
    return () => document.removeEventListener('keydown', handleAyahKeyboard);
  }, [
    loading, readerShortcutsBlocked, surahData, ayahRefs,
    selectedAyahs, surahMeta, pagesOn, onShowPage, searchQuery, targetAyah,
    handleToggleAyahSelection, clearReaderSelection, hasPrev, hasNext, onPrev, onNext,
    keyboardSelectionAnchorRef, scrollRef, setBookmarkFeedback, setKeyboardHelpOpen,
    setSelectedAyahs, setSelectionCopy,
  ]);
}

