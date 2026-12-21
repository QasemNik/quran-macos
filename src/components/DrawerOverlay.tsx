interface DrawerOverlayProps {
  className: string;
  onClose: () => void;
  ariaHidden?: boolean;
}

/** Backdrop shared by the sliding drawers; geometry follows the header/footer. */
export default function DrawerOverlay({ className, onClose, ariaHidden }: DrawerOverlayProps) {
  return (
    <div
      className={className}
      style={{
        top: 'var(--header-bottom, 0px)',
        bottom: 'var(--footer-height, 0px)',
        left: 0,
        right: 0,
        background: 'var(--overlay)',
      }}
      onClick={onClose}
      aria-hidden={ariaHidden}
    />
  );
}
