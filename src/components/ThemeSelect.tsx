import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Crown, Gem, Leaf, Monitor, Moon, MoonStar, Sprout, Sun, TreePine } from 'lucide-react';
import type { Theme } from '@/types/quran';

const THEME_OPTIONS = [
  { value: 'light', label: 'فاتح', Icon: Sun },
  { value: 'dark', label: 'داكن', Icon: Moon },
  { value: 'pine-night', label: 'صنوبر', Icon: TreePine },
  { value: 'lapis-night', label: 'لازوردي', Icon: Gem },
  { value: 'spiritual-green', label: 'أخضر', Icon: Leaf },
  { value: 'spiritual-green-light', label: 'الزمرد المشرق', Icon: Sprout },
  { value: 'royal-blue-gold', label: 'الأزرق الملكي', Icon: Crown },
  { value: 'midnight-gold', label: 'الليلي الذهبي', Icon: MoonStar },
  { value: 'system', label: 'حسب النظام', Icon: Monitor },
] as const satisfies ReadonlyArray<{
  value: Theme;
  label: string;
  Icon: typeof Sun;
}>;

interface ThemeSelectProps {
  theme: Theme;
  onChange: (theme: Theme) => void;
  compact?: boolean;
}

/** Dropdown used for appearance modes, both in settings and in the header. */
export default function ThemeSelect({ theme, onChange, compact = false }: ThemeSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      setMenuStyle(
        compact
          ? { position: 'fixed', top: rect.bottom + 4, left: rect.left, minWidth: 160, zIndex: 110 }
          : { position: 'fixed', top: rect.bottom + 4, left: rect.left, width: rect.width, zIndex: 110 },
      );
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, compact]);

  const current = THEME_OPTIONS.find((option) => option.value === theme) ?? THEME_OPTIONS[THEME_OPTIONS.length - 1];
  const CurrentIcon = current.Icon;

  return (
    <div ref={rootRef} className={compact ? 'relative' : 'relative w-full'}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
       aria-label={compact ? 'تغيير المظهر' : 'اختيار المظهر'}
        data-tooltip={compact ? 'المظهر' : undefined}
        className={compact
          ? 'tooltip flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-smooth hover:bg-(--border-light) sm:h-9 sm:w-9'
          : 'flex w-full items-center justify-between gap-3 rounded-lg border border-(--border) bg-(--bg-card) px-3 py-2.5 text-sm transition-smooth hover:bg-(--bg-secondary)'}
      >
        {compact ? (
          <CurrentIcon className="h-4 w-4 text-(--header-text) sm:h-5 sm:w-5" />
        ) : (
          <>
            <span className="flex items-center gap-2 text-(--text-primary)">
              <CurrentIcon className="h-4 w-4 text-(--accent-text)" />
              {current.label}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-(--text-secondary) transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </>
        )}
      </button>

      {open && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          aria-label={'المظهر'}
          style={menuStyle}
          className="min-w-40 overflow-hidden rounded-lg border border-(--border) bg-(--bg-card) p-1 shadow-xl"
        >
          {THEME_OPTIONS.map((option) => {
            const Icon = option.Icon;
            const active = option.value === theme;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-right text-sm transition-smooth hover:bg-(--border-light) ${
                  active ? 'text-(--accent-text)' : 'text-(--text-primary)'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{option.label}</span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
