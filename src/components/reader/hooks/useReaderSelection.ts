import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react';

import type { AppSettings, SurahEdition, SurahMeta } from '@/types/quran';
import { copyAyahPayload, createAyahCopyPayload, formatCopyFallback, numberSuffix, selectionCopyPayload } from '@/lib/copyText';
import { getAyahText } from '@/lib/quranData';
export function isDialogOrEditable(target: EventTarget | null): boolean {
  return (target instanceof Element && Boolean(target.closest('input, textarea, select, [role="dialog"]'))) ||
    (target instanceof HTMLElement && target.isContentEditable);
}

interface UseReaderSelectionOptions {
  scrollRef: RefObject<HTMLDivElement | null>;
  surahMeta: SurahMeta | null;
  surahData: SurahEdition[] | null;
  settings: AppSettings;
  readerShortcutsBlocked: boolean;
}

export function useReaderSelection({
  scrollRef,
  surahMeta,
  surahData,
  settings,
  readerShortcutsBlocked,
}: UseReaderSelectionOptions) {
  const [selectionCopy, setSelectionCopy] = useState<{ payload: ReturnType<typeof selectionCopyPayload>; count: number } | null>(null);
  const [selectedAyahs, setSelectedAyahs] = useState<Set<number>>(() => new Set());
  const [bookmarkFeedback, setBookmarkFeedback] = useState<'added' | 'removed' | 'updated' | null>(null);
  const keyboardSelectionAnchorRef = useRef<number | null>(null);

  // Brief Arabic confirmation after the B bookmark shortcut.
  useEffect(() => {
    if (!bookmarkFeedback) return;
    const timeoutId = window.setTimeout(() => setBookmarkFeedback(null), 1800);
    return () => window.clearTimeout(timeoutId);
  }, [bookmarkFeedback]);

  // Clicking ayah rows toggles them into a shared multi-selection.
  const handleToggleAyahSelection = useCallback((ayahNumber: number) => {
    // Remember the clicked/focused ayah as the anchor for a Shift+Arrow range.
    keyboardSelectionAnchorRef.current = ayahNumber;
    // A native text selection is handled independently by the browser-copy path.
    setSelectionCopy(null);
    setSelectedAyahs((previous) => {
      const next = new Set(previous);
      if (next.has(ayahNumber)) next.delete(ayahNumber);
      else next.add(ayahNumber);
      return next;
    });
  }, []);

  const clearReaderSelection = useCallback((clearNativeText = false) => {
    setSelectedAyahs(new Set());
    setSelectionCopy(null);
    keyboardSelectionAnchorRef.current = null;

    if (clearNativeText) {
      const selection = window.getSelection();
      const root = scrollRef.current;
      const anchorInside = Boolean(root && selection?.anchorNode && root.contains(selection.anchorNode));
      const focusInside = Boolean(root && selection?.focusNode && root.contains(selection.focusNode));
      if (selection && !selection.isCollapsed && (anchorInside || focusInside)) {
        selection.removeAllRanges();
      }
    }
  }, [scrollRef]);

  const handleReaderAreaClick = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (target instanceof Element && target.closest('[data-ayah-row]')) return;
    // A click on the empty reader canvas clears whole-ayah selection only.
    // Native text selection is left to the browser's normal mouse behavior.
    clearReaderSelection();
  }, [clearReaderSelection]);

  // Build the same copy payload used by text-range selection, but from whole clicked ayahs.
  const clickedAyahCopy = useMemo(() => {
    if (!surahMeta || !surahData || selectedAyahs.size === 0) return null;

    const numbers = [...selectedAyahs].sort((a, b) => a - b);
    const lastIndex = numbers.length - 1;
    const numberStyle = settings.copyNumberStyle;
    const text = numbers.map((number, index) => {
      const ayahText = getAyahText(surahData, number - 1);
      // When showing all numbers, append one to every selected ayah. When the
      // last number is hidden, omit it for the final ayah even if only one
      // whole ayah is selected.
      const appendNumber = numberStyle !== 'none' &&
        !(settings.omitLastAyahNumber && index === lastIndex);
      return ayahText + (appendNumber ? numberSuffix(number, numberStyle) : '');
    }).join(' ');

    return {
      payload: createAyahCopyPayload(
        text,
        surahMeta.name,
        numbers,
        settings.copyAyahBracketStyle,
      ),
      count: numbers.length,
    };
  }, [surahMeta, surahData, selectedAyahs, settings.copyNumberStyle, settings.omitLastAyahNumber, settings.copyAyahBracketStyle]);

  // Native text selection (including a partial selection inside one ayah)
  // takes precedence; clicked rows provide the whole-ayah fallback.
  const activeCopy = selectionCopy ?? clickedAyahCopy;

  const copyClickedAyahs = useCallback(async () => {
    if (!clickedAyahCopy?.payload) return;
    const result = await copyAyahPayload(
      clickedAyahCopy.payload,
      settings.copyReferenceStyle,
    );
    if (result.ok) {
      setSelectedAyahs(new Set());
      keyboardSelectionAnchorRef.current = null;
    }
  }, [clickedAyahCopy, settings.copyReferenceStyle]);

  // Handle Ctrl+C / Cmd+C explicitly so whole-ayah click selection works even
  // when the browser has no native text selection.
  useEffect(() => {
    const handleCopyShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || readerShortcutsBlocked || !clickedAyahCopy) return;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'c') return;
      if (isDialogOrEditable(event.target) || isDialogOrEditable(document.activeElement)) return;

      const nativeSelection = window.getSelection();
      if (nativeSelection && !nativeSelection.isCollapsed && nativeSelection.toString().trim()) return;

      // Suppress the browser's copy event on repeats too, so holding the key
      // cannot insert the same text again while a footnote request is pending.
      event.preventDefault();
      if (!event.repeat) void copyClickedAyahs();
    };

    document.addEventListener('keydown', handleCopyShortcut);
    return () => document.removeEventListener('keydown', handleCopyShortcut);
  }, [clickedAyahCopy, copyClickedAyahs, readerShortcutsBlocked]);

  // Track native selections in one or more ayahs and expose an explicit copy action.
  const updateMultiAyahSelection = useCallback(() => {
    const root = scrollRef.current;
    const selection = window.getSelection();
    if (!root || !selection || selection.isCollapsed || selection.rangeCount === 0) {
      setSelectionCopy(null);
      return;
    }

    const range = selection.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) {
      setSelectionCopy(null);
      return;
    }

    const selectedAyahNodes = Array.from(
      root.querySelectorAll<HTMLElement>('[data-arabic-text]')
    ).filter((node) => range.intersectsNode(node));

    if (selectedAyahNodes.length === 0) {
      setSelectionCopy(null);
      return;
    }

    const payload = selectionCopyPayload(
      root,
      settings.copyNumberStyle,
      surahMeta?.name ?? '',
      settings.copyAyahBracketStyle,
      settings.omitLastAyahNumber
    );

    setSelectionCopy(payload ? { payload, count: selectedAyahNodes.length } : null);
  }, [scrollRef, settings.copyNumberStyle, settings.copyAyahBracketStyle, settings.omitLastAyahNumber, surahMeta?.name]);

  useEffect(() => {
    document.addEventListener('selectionchange', updateMultiAyahSelection);
    return () => document.removeEventListener('selectionchange', updateMultiAyahSelection);
  }, [updateMultiAyahSelection]);

  const handleCopySelectedAyahs = useCallback(async () => {
    if (!activeCopy?.payload) return;
    const result = await copyAyahPayload(
      activeCopy.payload,
      settings.copyReferenceStyle,
    );
    if (result.ok) {
      if (selectionCopy) {
        window.getSelection()?.removeAllRanges();
        setSelectionCopy(null);
      } else if (clickedAyahCopy) {
        setSelectedAyahs(new Set());
        keyboardSelectionAnchorRef.current = null;
      }
    }
  }, [activeCopy, selectionCopy, clickedAyahCopy, settings.copyReferenceStyle]);

  // Copy selected Arabic text
  useEffect(() => {
    const onCopy = (e: ClipboardEvent) => {
      const root = scrollRef.current;

      if (
        !root || e.defaultPrevented || readerShortcutsBlocked ||
        isDialogOrEditable(e.target) || isDialogOrEditable(document.activeElement)
      ) return;

      const nativeSelection = window.getSelection();
      const hasNativeTextSelection = Boolean(
        nativeSelection && !nativeSelection.isCollapsed && nativeSelection.toString().trim()
      );

      // Preserve normal browser copying outside the Quran text. Inside the
      // reader, a native selection always wins over the clicked-row selection.
      const payload = hasNativeTextSelection
        ? selectionCopyPayload(
          root,
          settings.copyNumberStyle,
          surahMeta?.name ?? '',
          settings.copyAyahBracketStyle,
          settings.omitLastAyahNumber
        )
        : clickedAyahCopy?.payload ?? null;

      if (payload === null) return;

      e.clipboardData?.setData('text/plain', formatCopyFallback(payload, settings.copyReferenceStyle));
      e.preventDefault();
      void copyAyahPayload(payload, settings.copyReferenceStyle).then(({ ok }) => {
        if (ok && !hasNativeTextSelection && clickedAyahCopy) {
          setSelectedAyahs(new Set());
          keyboardSelectionAnchorRef.current = null;
        }
      });
    };

    document.addEventListener('copy', onCopy);

    return () => {
      document.removeEventListener('copy', onCopy);
    };
  }, [clickedAyahCopy, readerShortcutsBlocked,
    settings.copyNumberStyle, settings.omitLastAyahNumber, settings.copyReferenceStyle, settings.copyAyahBracketStyle, surahMeta?.name, scrollRef]);

  return {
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
    clickedAyahCopy,
    activeCopy,
    updateMultiAyahSelection,
    handleCopySelectedAyahs,
  };
}


