export type Theme = 'light' | 'dark';
export const THEME_KEY = 'kumori:theme';

const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark';

export function initialTheme(storage: Storage | undefined, prefersDark: boolean): Theme {
  const fallback: Theme = prefersDark ? 'dark' : 'light';
  if (!storage) return fallback;
  try {
    const stored = storage.getItem(THEME_KEY);
    return isTheme(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

export function saveTheme(storage: Storage | undefined, theme: Theme): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    // Blocked storage: the choice lasts for this page only.
  }
}
