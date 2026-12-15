import { describe, expect, test } from 'vitest';
import { parseLesson } from '../../src/lib/lesson-schema';
import {
  currentStep,
  initialState,
  isLastMainStep,
  playerReducer,
  type PlayerAction,
  type PlayerState,
} from '../../src/lib/player-state';
import { fixtureSources, rawFixture } from '../helpers';

// Fixture: main track has 2 steps (s1, s2); scenario "kill-app" has 1 step (k1).
const lesson = parseLesson(rawFixture(), fixtureSources());
const reduce = playerReducer(lesson);
const run = (actions: PlayerAction[], from: PlayerState = initialState()) => actions.reduce(reduce, from);

describe('playerReducer', () => {
  test('next advances by one', () => {
    expect(run([{ type: 'next' }]).stepIndex).toBe(1);
  });

  test('next on the last step stays on the last step', () => {
    const s = run(Array.from({ length: 5 }, () => ({ type: 'next' }) as const));
    expect(s.stepIndex).toBe(1);
    expect(currentStep(lesson, s).id).toBe('s2');
  });

  test('back goes back by one', () => {
    expect(run([{ type: 'next' }, { type: 'back' }]).stepIndex).toBe(0);
  });

  test('back on the first step stays on step 0', () => {
    expect(run([{ type: 'back' }, { type: 'back' }]).stepIndex).toBe(0);
  });

  test('replay increments replayNonce and keeps the step', () => {
    const s = run([{ type: 'next' }, { type: 'replay' }]);
    expect(s.replayNonce).toBe(1);
    expect(s.stepIndex).toBe(1);
  });

  test('enterScenario switches track, starts at 0, remembers returnTo', () => {
    const s = run([{ type: 'next' }, { type: 'enterScenario', id: 'kill-app' }]);
    expect(s.track).toEqual({ kind: 'scenario', id: 'kill-app', returnTo: 1 });
    expect(s.stepIndex).toBe(0);
    expect(currentStep(lesson, s).id).toBe('k1');
  });

  test('enterScenario with an unknown id returns the same state', () => {
    const before = run([{ type: 'next' }]);
    expect(reduce(before, { type: 'enterScenario', id: 'nope' })).toBe(before);
  });

  test('enterScenario while already in a scenario keeps the original main returnTo', () => {
    const s = run([{ type: 'next' }, { type: 'enterScenario', id: 'kill-app' }, { type: 'enterScenario', id: 'kill-app' }]);
    expect(s.track).toEqual({ kind: 'scenario', id: 'kill-app', returnTo: 1 });
  });

  test('exitScenario returns to the main track at returnTo', () => {
    const s = run([{ type: 'next' }, { type: 'enterScenario', id: 'kill-app' }, { type: 'exitScenario' }]);
    expect(s.track).toEqual({ kind: 'main' });
    expect(s.stepIndex).toBe(1);
  });

  test('exitScenario on the main track returns the same state', () => {
    const before = initialState();
    expect(reduce(before, { type: 'exitScenario' })).toBe(before);
  });

  test('goTo clamps to [0, last]', () => {
    expect(run([{ type: 'goTo', index: 99 }]).stepIndex).toBe(1);
    expect(run([{ type: 'goTo', index: -3 }]).stepIndex).toBe(0);
  });

  test('restore replaces the state', () => {
    const saved: PlayerState = { track: { kind: 'main' }, stepIndex: 1, replayNonce: 0 };
    expect(run([{ type: 'restore', state: saved }])).toEqual(saved);
  });

  test('isLastMainStep is true only on the main track last step', () => {
    expect(isLastMainStep(lesson, initialState())).toBe(false);
    const last = run([{ type: 'next' }]);
    expect(isLastMainStep(lesson, last)).toBe(true);
    const inScenario = run([{ type: 'next' }, { type: 'enterScenario', id: 'kill-app' }]);
    expect(isLastMainStep(lesson, inScenario)).toBe(false);
  });
});
