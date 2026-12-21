import type { ReactNode, KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { SurahMeta } from '@/types/quran';
import { cn, SCOPE_FIELD_CLASS, SCOPE_SELECT_CLASS, TEXT_FIELD_CLASS } from '@/lib/uiClasses';

export function AdvancedChoice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-lg border px-2.5 py-1 text-xs font-medium transition-smooth',
        active
          ? 'border-(--accent) bg-(--accent)/10 text-(--accent-text)'
          : 'border-(--border) text-(--text-secondary) hover:text-(--text-primary) hover:bg-(--bg-secondary)',
      )}
    >
      {children}
    </button>
  );
}

export function AdvancedField({
  label,
  value,
  onChange,
  onEnter,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-(--text-secondary)">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>) => {
          if (event.key === 'Enter' && onEnter) {
            event.preventDefault();
            onEnter();
          }
        }}
        autoComplete="off"
        className={TEXT_FIELD_CLASS}
      />
    </label>
  );
}

export function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-1.5 text-xs font-medium rounded-t-lg transition-smooth',
        active
          ? 'text-(--accent-text) border-b-2 border-(--accent)'
          : 'text-(--text-secondary) hover:text-(--text-primary)',
      )}
    >
      {children}
    </button>
  );
}

/** Compact number field used by the advanced scope controls. */
export function ScopeNumberInput({
  label,
  value,
  onChange,
  ariaLabel,
  placeholder,
  min = 1,
  max,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  ariaLabel: string;
  placeholder: string;
  min?: number;
  max?: number;
}) {
  return (
    <label className="block text-xs text-(--text-secondary)">
      <span className="mb-1 block">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className={SCOPE_FIELD_CLASS}
      />
    </label>
  );
}

/** Compact surah picker used by the advanced scope controls. */
export function ScopeSelect({
  label,
  value,
  onChange,
  ariaLabel,
  emptyLabel,
  surahs,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  ariaLabel: string;
  emptyLabel?: string;
  surahs: SurahMeta[];
}) {
  return (
    <label className="block text-xs text-(--text-secondary)">
      <span className="mb-1 block">{label}</span>
      <select
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
        aria-label={ariaLabel}
        className={SCOPE_SELECT_CLASS}
      >
        {emptyLabel && <option value="">{emptyLabel}</option>}
        {surahs.map((surah) => (
          <option key={surah.number} value={surah.number}>
            {surah.number} - {surah.name}
          </option>
        ))}
      </select>
    </label>
  );
}
