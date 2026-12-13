import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PHONE, useMediaQuery } from '../../src/lib/use-media';

function stubMedia(matches: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  const mql = {
    matches,
    media: PHONE,
    addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.delete(fn),
  };
  vi.stubGlobal('matchMedia', () => mql);
  return (next: boolean) => {
    mql.matches = next;
    listeners.forEach((fn) => fn({ matches: next }));
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('useMediaQuery', () => {
  test('is false until mounted, then follows matchMedia', () => {
    stubMedia(true);
    const seen: boolean[] = [];
    const { result } = renderHook(() => {
      const v = useMediaQuery(PHONE);
      seen.push(v);
      return v;
    });
    expect(seen[0]).toBe(false);
    expect(result.current).toBe(true);
  });

  test('a change event updates it', () => {
    const fire = stubMedia(false);
    const { result } = renderHook(() => useMediaQuery(PHONE));
    expect(result.current).toBe(false);
    act(() => fire(true));
    expect(result.current).toBe(true);
  });
});
