import { useEffect, type RefObject } from 'react';
import { trapFocus } from '@/lib/focusTrap';

interface DialogA11yOptions<T extends HTMLElement> {
  containerRef: RefObject<T | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Omit for always-mounted modals; provide for drawers that stay in the DOM. */
  isOpen?: boolean;
  resetScrollOnOpen?: boolean;
}

/**
 * Shared focus lifecycle for drawers and dialogs.
 * Drawers keep `inert` while closed; modals only trap focus while mounted.
 */
export function useDialogA11y<T extends HTMLElement>({
  containerRef,
  initialFocusRef,
  isOpen,
  resetScrollOnOpen = false,
}: DialogA11yOptions<T>): void {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isDrawer = isOpen !== undefined;
    if (isDrawer) {
      (container as HTMLElement & { inert: boolean }).inert = !isOpen;
      if (!isOpen) return;
      if (resetScrollOnOpen) container.scrollTop = 0;
    }

    const releaseFocus = trapFocus(container, initialFocusRef?.current ?? null);
    return () => {
      if (isDrawer) (container as HTMLElement & { inert: boolean }).inert = true;
      releaseFocus();
    };
  }, [containerRef, initialFocusRef, isOpen, resetScrollOnOpen]);
}
