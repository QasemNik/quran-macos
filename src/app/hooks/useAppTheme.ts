import { useCallback, useEffect, type Dispatch, type SetStateAction } from 'react';
import type { AppSettings, Theme } from '@/types/quran';
import { saveSettings } from '@/lib/quranData';
import { resolveTheme } from '@/lib/theme';

/**
 * Keeps the document theme in sync with the setting and exposes the theme
 * actions used by the header button and the settings panel.
 */
export function useAppTheme(
  settings: AppSettings,
  setSettings: Dispatch<SetStateAction<AppSettings>>,
) {
  useEffect(() => {
    const applyTheme = () => {
      document.documentElement.setAttribute('data-theme', resolveTheme(settings.theme));
    };
    applyTheme();
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    if (settings.theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const applyTheme = useCallback((theme: Theme) => {
    const next = { ...settings, theme };
    setSettings(next);
    saveSettings(next);
  }, [settings, setSettings]);

  const handleThemeChange = useCallback((theme: Theme) => {
    applyTheme(theme);
  }, [applyTheme]);

  const handleToggleTheme = useCallback(() => {
    const theme: 'light' | 'dark' = resolveTheme(settings.theme) === 'light' ? 'dark' : 'light';
    applyTheme(theme);
  }, [applyTheme, settings.theme]);

  return { handleThemeChange, handleToggleTheme };
}
