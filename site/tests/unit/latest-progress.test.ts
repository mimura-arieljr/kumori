import { beforeEach, describe, expect, test } from 'vitest';
import { parseLesson } from '../../src/lib/lesson-schema';
import { latestProgress, progressKey } from '../../src/lib/progress';
import { fixtureSources, rawFixture } from '../helpers';

const a = parseLesson(rawFixture(), fixtureSources());
const bRaw = rawFixture();
bRaw.slug = 'other';
bRaw.title = 'Other lesson';
const b = parseLesson(bRaw, fixtureSources());

const put = (slug: string, record: unknown) => localStorage.setItem(progressKey(slug), JSON.stringify(record));

beforeEach(() => localStorage.clear());

describe('latestProgress', () => {
  test('nothing saved, or no storage, gives null', () => {
    expect(latestProgress(localStorage, [a, b])).toBeNull();
    expect(latestProgress(undefined, [a, b])).toBeNull();
  });

  test('the most recently saved lesson wins', () => {
    put('valid-lesson', { v: 1, track: 'main', stepId: 's2', savedAt: 100 });
    put('other', { v: 1, track: 'main', stepId: 's1', savedAt: 200 });
    expect(latestProgress(localStorage, [a, b])).toEqual({ slug: 'other', title: 'Other lesson', step: 1, total: 2 });
  });

  test('a record without savedAt counts as oldest, but still counts', () => {
    put('valid-lesson', { v: 1, track: 'main', stepId: 's2' });
    put('other', { v: 1, track: 'main', stepId: 's1', savedAt: 5 });
    expect(latestProgress(localStorage, [a, b])?.slug).toBe('other');
    localStorage.removeItem(progressKey('other'));
    expect(latestProgress(localStorage, [a, b])).toEqual({ slug: 'valid-lesson', title: 'Sample lesson', step: 2, total: 2 });
  });

  test('inside a scenario it reports the main step to return to', () => {
    put('valid-lesson', { v: 1, track: 'kill-app', stepId: 'k1', returnToStepId: 's2', savedAt: 1 });
    expect(latestProgress(localStorage, [a])?.step).toBe(2);
  });

  test('junk JSON and unknown step ids are ignored', () => {
    localStorage.setItem(progressKey('valid-lesson'), '{not json');
    put('other', { v: 1, track: 'main', stepId: 'gone', savedAt: 9 });
    expect(latestProgress(localStorage, [a, b])).toBeNull();
  });

  test('storage that throws gives null', () => {
    const throwing = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(latestProgress(throwing, [a, b])).toBeNull();
  });
});
