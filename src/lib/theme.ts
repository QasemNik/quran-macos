import type { Theme } from '@/types/quran';

export type ResolvedTheme = Exclude<Theme, 'system'>;

export const DARK_THEMES = new Set<ResolvedTheme>(['dark', 'pine-night', 'lapis-night', 'spiritual-green', 'midnight-gold']);

export function isDarkTheme(theme: Theme): boolean {
  return DARK_THEMES.has(resolveTheme(theme));
}

/** Resolve the optional "follow the operating system" setting to a concrete theme. */
export function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme !== 'system') return theme;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
