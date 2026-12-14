import { describe, expect, test } from 'vitest';
import { docsAsOf } from '../../src/lib/docs-as-of';

describe('docsAsOf', () => {
  test('gives the month of the newest date', () => {
    expect(docsAsOf(['2026-11-30', '2026-12-11', '2026-10-02'])).toBe('December 2026');
  });

  test('uses UTC, so the first of a month stays in that month', () => {
    expect(docsAsOf(['2027-01-01'])).toBe('January 2027');
  });

  test('throws when there are no dates', () => {
    expect(() => docsAsOf([])).toThrow();
  });
});
