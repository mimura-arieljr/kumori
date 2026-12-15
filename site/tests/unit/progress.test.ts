import { beforeEach, describe, expect, test } from 'vitest';
import { parseLesson } from '../../src/lib/lesson-schema';
import { initialState, type PlayerState } from '../../src/lib/player-state';
import { progressKey, restoreProgress, saveProgress } from '../../src/lib/progress';
import { fixtureSources, rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture(), fixtureSources());

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

function throwingStorage(): Storage {
  const s = memoryStorage();
  s.getItem = () => { throw new Error('SecurityError'); };
  s.setItem = () => { throw new Error('QuotaExceededError'); };
  return s;
}

let storage: Storage;
beforeEach(() => { storage = memoryStorage(); });

describe('progress', () => {
  test('uses a per-lesson key', () => {
    expect(progressKey('az-failure')).toBe('kumori:progress:az-failure');
  });

  test('round-trips a main-track position', () => {
    const s: PlayerState = { track: { kind: 'main' }, stepIndex: 1, replayNonce: 4 };
    saveProgress(storage, lesson, s);
    expect(restoreProgress(storage, lesson)).toEqual({ ...s, replayNonce: 0 });
  });

  test('round-trips a scenario position including returnTo', () => {
    const s: PlayerState = { track: { kind: 'scenario', id: 'kill-app', returnTo: 1 }, stepIndex: 0, replayNonce: 0 };
    saveProgress(storage, lesson, s);
    expect(restoreProgress(storage, lesson)).toEqual(s);
  });

  test('returns initialState when nothing is saved', () => {
    expect(restoreProgress(storage, lesson)).toEqual(initialState());
  });

  test('returns initialState when the saved step id no longer exists', () => {
    storage.setItem(progressKey(lesson.slug), JSON.stringify({ v: 1, track: 'main', stepId: 'gone' }));
    expect(restoreProgress(storage, lesson)).toEqual(initialState());
  });

  test('returns initialState when the saved scenario no longer exists', () => {
    storage.setItem(progressKey(lesson.slug), JSON.stringify({ v: 1, track: 'old-scenario', stepId: 'k1', returnToStepId: 's1' }));
    expect(restoreProgress(storage, lesson)).toEqual(initialState());
  });

  test('returns initialState on corrupt JSON', () => {
    storage.setItem(progressKey(lesson.slug), '{not json');
    expect(restoreProgress(storage, lesson)).toEqual(initialState());
  });

  test('returns initialState when storage is undefined', () => {
    expect(restoreProgress(undefined, lesson)).toEqual(initialState());
    expect(() => saveProgress(undefined, lesson, initialState())).not.toThrow();
  });

  test('does not throw when storage.setItem throws', () => {
    expect(() => saveProgress(throwingStorage(), lesson, initialState())).not.toThrow();
  });

  test('does not throw when storage.getItem throws', () => {
    expect(restoreProgress(throwingStorage(), lesson)).toEqual(initialState());
  });

  test('stores the time it was saved', () => {
    saveProgress(storage, lesson, { ...initialState(), stepIndex: 1 }, 1234);
    expect(JSON.parse(storage.getItem(progressKey(lesson.slug))!).savedAt).toBe(1234);
  });

  test('restores a record saved before savedAt existed', () => {
    storage.setItem(progressKey(lesson.slug), JSON.stringify({ v: 1, track: 'main', stepId: 's2' }));
    expect(restoreProgress(storage, lesson).stepIndex).toBe(1);
  });
});

