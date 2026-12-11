import { describe, expect, it } from 'vitest';
import { THEME_KEY, initialTheme, saveTheme } from '../../src/lib/theme';

function store(value: string | null): Storage {
  return { getItem: () => value, setItem: () => {} } as unknown as Storage;
}
const throwing = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
} as unknown as Storage;

describe('initialTheme', () => {
  it('follows the system setting when nothing is stored', () => {
    expect(initialTheme(undefined, true)).toBe('dark');
    expect(initialTheme(undefined, false)).toBe('light');
    expect(initialTheme(store(null), true)).toBe('dark');
  });

  it('prefers a stored choice over the system setting', () => {
    expect(initialTheme(store('dark'), false)).toBe('dark');
    expect(initialTheme(store('light'), true)).toBe('light');
  });

  it('ignores junk in storage', () => {
    expect(initialTheme(store('junk'), true)).toBe('dark');
  });

  it('falls back when storage throws', () => {
    expect(initialTheme(throwing, false)).toBe('light');
  });
});

describe('saveTheme', () => {
  it('stores the choice under kumori:theme', () => {
    localStorage.clear();
    saveTheme(localStorage, 'dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(THEME_KEY).toBe('kumori:theme');
  });

  it('does not throw when storage throws', () => {
    expect(() => saveTheme(throwing, 'dark')).not.toThrow();
    expect(() => saveTheme(undefined, 'dark')).not.toThrow();
  });
});
