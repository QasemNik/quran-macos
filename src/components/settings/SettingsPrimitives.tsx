import type { ReactNode, RefObject } from 'react';
import { Check, X, type LucideIcon } from 'lucide-react';
import { cn, OPTION_CARD_ACTIVE, OPTION_CARD_INACTIVE, TOGGLE_ACTIVE, TOGGLE_INACTIVE } from '@/lib/uiClasses';

export function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <Icon className="h-4 w-4 text-(--text-secondary)" />
        <h3 className="text-xs font-semibold uppercase tracking-wide text-(--text-secondary)">
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

export function Toggle({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-smooth',
        active ? TOGGLE_ACTIVE : TOGGLE_INACTIVE,
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  preview?: string;
  previewFontFamily?: string;
}

/** Radio cards used both in the settings list and in the script/font pickers. */
export function RadioOptionList<T extends string>({
  name,
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'settings',
  listClassName = 'space-y-2',
}: {
  name: string;
  options: RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  variant?: 'settings' | 'popup';
  listClassName?: string;
}) {
  const isPopup = variant === 'popup';
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={listClassName}>
      {options.map((option) => {
        const active = value === option.value;
        const stateClass = active ? OPTION_CARD_ACTIVE : OPTION_CARD_INACTIVE;
        return (
          <label
            key={option.value}
            className={cn(
              isPopup
                ? 'flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-smooth'
                : 'w-full flex items-start gap-3 px-3 py-3 rounded-lg border cursor-pointer transition-smooth',
              stateClass,
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={active}
              onChange={() => onChange(option.value)}
              className="mt-1 accent-(--accent)"
            />
            <span className="flex-1 min-w-0">
              {isPopup ? (
                <>
                  <span className="flex items-start justify-between gap-2">
                    <span className="block text-sm font-medium">{option.label}</span>
                    {active && <Check className="h-4 w-4 mt-0.5 shrink-0 text-(--accent-text)" />}
                  </span>
                  <span className="mt-0.5 block text-xs text-(--text-secondary)">{option.hint}</span>
                  <span
                    className="mt-1.5 block text-sm leading-relaxed text-(--text-primary)"
                    dir="rtl"
                    style={{ fontFamily: option.previewFontFamily }}
                  >
                    {option.preview}
                  </span>
                </>
              ) : (
                <span className="block text-sm font-medium">{option.label}</span>
              )}
            </span>
            {!isPopup && active && <Check className="w-4 h-4 mt-0.5 shrink-0 text-(--accent-text)" />}
          </label>
        );
      })}
    </div>
  );
}

/** Shared script/font picker shell. */
export function PickerModal<T extends string>({
  id,
  title,
  ariaLabel,
  closeLabel,
  radioName,
  options,
  value,
  onSelect,
  onClose,
  popupRef,
}: {
  id: string;
  title: string;
  ariaLabel: string;
  closeLabel: string;
  radioName: string;
  options: RadioOption<T>[];
  value: T;
  onSelect: (value: T) => void;
  onClose: () => void;
  popupRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4" dir="rtl">
      <button
        type="button"
        aria-label={closeLabel}
        className="absolute inset-0"
        style={{ background: 'var(--overlay)' }}
        onClick={onClose}
      />
      <div
        ref={popupRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className="relative z-10 w-full max-w-[18.5rem] rounded-2xl border border-(--border) bg-(--bg-card) p-3 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <span className="text-sm font-semibold text-(--text-primary)">{title}</span>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className="rounded-md p-1 text-(--text-secondary) hover:bg-(--bg-secondary) transition-smooth"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <RadioOptionList
          name={radioName}
          options={options}
          value={value}
          onChange={onSelect}
          ariaLabel={title}
          variant="popup"
          listClassName="max-h-[min(60vh,26rem)] space-y-1.5 overflow-y-auto"
        />
      </div>
    </div>
  );
}
