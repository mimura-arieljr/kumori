import type { Lesson, Step } from './lesson-schema';

export type Track = { kind: 'main' } | { kind: 'scenario'; id: string; returnTo: number };

export interface PlayerState {
  track: Track;
  stepIndex: number;
  replayNonce: number;
}

export type PlayerAction =
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'replay' }
  | { type: 'enterScenario'; id: string }
  | { type: 'exitScenario' }
  | { type: 'goTo'; index: number }
  | { type: 'restore'; state: PlayerState };

export function initialState(): PlayerState {
  return { track: { kind: 'main' }, stepIndex: 0, replayNonce: 0 };
}

export function stepsFor(lesson: Lesson, track: Track): Step[] {
  if (track.kind === 'main') return lesson.steps;
  return lesson.scenarios.find((s) => s.id === track.id)?.steps ?? lesson.steps;
}

export function currentStep(lesson: Lesson, state: PlayerState): Step {
  const steps = stepsFor(lesson, state.track);
  return steps[Math.min(state.stepIndex, steps.length - 1)];
}

export function isLastMainStep(lesson: Lesson, state: PlayerState): boolean {
  return state.track.kind === 'main' && state.stepIndex === lesson.steps.length - 1;
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max));

export function playerReducer(lesson: Lesson) {
  return (state: PlayerState, action: PlayerAction): PlayerState => {
    const last = stepsFor(lesson, state.track).length - 1;
    switch (action.type) {
      case 'next':
        return { ...state, stepIndex: clamp(state.stepIndex + 1, last) };
      case 'back':
        return { ...state, stepIndex: clamp(state.stepIndex - 1, last) };
      case 'goTo':
        return { ...state, stepIndex: clamp(action.index, last) };
      case 'replay':
        return { ...state, replayNonce: state.replayNonce + 1 };
      case 'enterScenario': {
        if (!lesson.scenarios.some((s) => s.id === action.id)) return state;
        // Keep the main-story position even when hopping between scenarios.
        const returnTo = state.track.kind === 'scenario' ? state.track.returnTo : state.stepIndex;
        return { ...state, track: { kind: 'scenario', id: action.id, returnTo }, stepIndex: 0 };
      }
      case 'exitScenario':
        if (state.track.kind === 'main') return state;
        return { ...state, track: { kind: 'main' }, stepIndex: state.track.returnTo };
      case 'restore':
        return action.state;
    }
  };
}
