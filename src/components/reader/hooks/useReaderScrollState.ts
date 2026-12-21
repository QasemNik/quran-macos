import { useCallback, useEffect, type RefObject } from 'react';

import type { SurahEdition } from '@/types/quran';
import { saveLastReadPosition } from '@/lib/lastRead';
function isDialogOrEditable(target: EventTarget | null): boolean {
  return (target instanceof Element && Boolean(target.closest('input, textarea, select, [role="dialog"]'))) ||
    (target instanceof HTMLElement && target.isContentEditable);
}

interface UseReaderScrollStateOptions {
  scrollRef: RefObject<HTMLDivElement | null>;
  scrollFrameRef: RefObject<number | null>;
  ayahRefs: RefObject<Map<number, HTMLDivElement>>;
  activeSurahNumber: number | undefined;
  surahData: SurahEdition[] | null;
  surahMetaNumber: number | undefined;
  targetAyah: number | null;
  hasOpenOverlay: boolean;
  keyboardHelpOpen: boolean;
  menu: unknown;
  closeMenu: () => void;
  selectedAyahsSize: number;
  selectionCopy: unknown;
  clearReaderSelection: (clearNativeText?: boolean) => void;
}

export function useReaderScrollState({
  scrollRef,
  scrollFrameRef,
  ayahRefs,
  activeSurahNumber,
  surahData,
  surahMetaNumber,
  targetAyah,
  hasOpenOverlay,
  keyboardHelpOpen,
  menu,
  closeMenu,
  selectedAyahsSize,
  selectionCopy,
  clearReaderSelection,
}: UseReaderScrollStateOptions) {
  // Escape closes the reader context menu first, then clears ayah/text selection.
  // Other open application panels keep their existing Escape behavior.
  useEffect(() => {
    const handleReaderEscape = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.key !== 'Escape' || hasOpenOverlay || keyboardHelpOpen) return;
      if (isDialogOrEditable(event.target) || isDialogOrEditable(document.activeElement)) return;

      if (menu) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        return;
      }

      const selection = window.getSelection();
      const root = scrollRef.current;
      const anchorInside = Boolean(root && selection?.anchorNode && root.contains(selection.anchorNode));
      const focusInside = Boolean(root && selection?.focusNode && root.contains(selection.focusNode));
      const hasReaderTextSelection = Boolean(
        selection && !selection.isCollapsed && (anchorInside || focusInside)
      );

      if (selectedAyahsSize === 0 && !selectionCopy && !hasReaderTextSelection) return;

      event.preventDefault();
      event.stopPropagation();
      clearReaderSelection(true);
    };

    document.addEventListener('keydown', handleReaderEscape);
    return () => document.removeEventListener('keydown', handleReaderEscape);
  }, [
    hasOpenOverlay, keyboardHelpOpen, menu, closeMenu, selectedAyahsSize,
    selectionCopy, clearReaderSelection, scrollRef,
  ]);

  const handleReaderScroll = useCallback(() => {
    if (!activeSurahNumber || !scrollRef.current || scrollFrameRef.current !== null) return;

    // Scroll events can fire many times in one frame. Coalesce them and use the
    // ordered ayah refs for a binary search instead of creating/querying a NodeList.
    scrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const root = scrollRef.current;
      const refs = ayahRefs.current;
      if (!root || refs.size === 0) return;

      const threshold = root.getBoundingClientRect().top + 48;
      const ayahNumbers = surahData?.[0]?.ayahs.length ?? refs.size;
      let low = 1;
      let high = Math.max(ayahNumbers, refs.size);
      let visibleAyah = 0;

      // Ayah wrappers are mounted in ascending document order, so their bottom
      // edges are monotonic and the first visible ayah can be found in O(log n).
      // Probe for a nearby mounted ref in case a middle index is temporarily unavailable.
      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        let probe = middle;
        let element = refs.get(probe);

        if (!element) {
          let left = middle - 1;
          while (left >= low && !refs.has(left)) left--;
          let right = middle + 1;
          while (right <= high && !refs.has(right)) right++;

          const hasLeft = left >= low;
          const hasRight = right <= high;
          if (!hasLeft && !hasRight) break;
          if (hasLeft && hasRight) {
            probe = middle - left <= right - middle ? left : right;
          } else {
            probe = hasLeft ? left : right;
          }
          element = refs.get(probe);
        }

        if (!element) break;

        if (element.getBoundingClientRect().bottom > threshold) {
          visibleAyah = probe;
          high = probe - 1;
        } else {
          low = probe + 1;
        }
      }

      if (visibleAyah > 0) saveLastReadPosition(activeSurahNumber, visibleAyah);
    });
  }, [activeSurahNumber, ayahRefs, surahData, scrollFrameRef, scrollRef]);

  useEffect(() => () => {
    if (scrollFrameRef.current !== null) {
      window.cancelAnimationFrame(scrollFrameRef.current);
      scrollFrameRef.current = null;
    }
  }, [scrollFrameRef]);

  // Keep the reader viewport at the top after a surah change. Reader-local
  // selection state is reset by the surah key on the Reader in App.tsx.
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [surahMetaNumber, scrollRef]);

  // Navigate to target ayah
  useEffect(() => {
    const el = targetAyah
      ? ayahRefs.current.get(targetAyah)
      : undefined;

    if (!el) return;

    const far =
      Math.abs(el.getBoundingClientRect().top) >
      window.innerHeight * 3;

    el.scrollIntoView({
      behavior: far ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [targetAyah, surahData, ayahRefs]);

  return { handleReaderScroll };
}


