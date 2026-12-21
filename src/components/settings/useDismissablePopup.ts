import { useEffect, type RefObject } from 'react';

interface DismissablePopupOptions {
  open: boolean;
  popupRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  checkedSelector: string;
}

/** Focus the current choice, then close on an outside click or Escape. */
export function useDismissablePopup({
  open,
  popupRef,
  onClose,
  checkedSelector,
}: DismissablePopupOptions): void {
  useEffect(() => {
    if (!open) return;
    const popup = popupRef.current;
    const firstChecked = popup?.querySelector<HTMLInputElement>(checkedSelector);
    (firstChecked ?? popup?.querySelector<HTMLElement>('button, [href], input, [tabindex]:not([tabindex="-1"])'))?.focus();

    const onPointerDown = (event: PointerEvent) => {
      if (!popupRef.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, popupRef, onClose, checkedSelector]);
}
