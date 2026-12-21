/** Join conditional class fragments without pulling in an extra dependency. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** Repeated input shells. Scope fields are denser than the standalone text field. */
export const SCOPE_FIELD_CLASS = 'w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-2 py-1.5 text-sm text-(--text-primary) focus:outline-2 focus:outline-(--accent)';
export const SCOPE_SELECT_CLASS = cn('min-w-0', SCOPE_FIELD_CLASS);
export const TEXT_FIELD_CLASS = 'w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-1.5 text-sm text-(--text-primary) placeholder:text-(--text-secondary) focus:outline-2 focus:outline-(--accent)';

/** Active borders are accented; inactive borders stay neutral. */
export const OPTION_CARD_ACTIVE = 'border-(--accent) bg-(--accent)/5';
export const OPTION_CARD_INACTIVE = 'border-(--border) hover:bg-(--bg-secondary)';
export const TOGGLE_ACTIVE = 'border-(--accent) bg-(--accent) text-(--accent-contrast)';
export const TOGGLE_INACTIVE = 'border-(--border) hover:bg-(--border-light)';

/** Shared shell for the floating search panels; only the height limit differs. */
export const SEARCH_PANEL_CLASS = 'absolute top-full mt-2 w-full bg-(--bg-card) border border-(--border) rounded-xl shadow-2xl z-50 flex flex-col animate-scale-in overflow-hidden';
