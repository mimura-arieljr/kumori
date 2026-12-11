import type { Lesson } from './lesson-schema';
import { initialState, stepsFor, type PlayerState } from './player-state';

// Step ids (not indexes) are stored, so edited lessons fall back safely.
interface Saved {
  v: 1;
  track: string;
  stepId: string;
  returnToStepId?: string;
}

export function progressKey(slug: string): string {
  return `kumori:progress:${slug}`;
}

export function saveProgress(storage: Storage | undefined, lesson: Lesson, state: PlayerState): void {
  if (!storage) return;
  const step = stepsFor(lesson, state.track)[state.stepIndex];
  if (!step) return;
  const saved: Saved = { v: 1, track: state.track.kind === 'main' ? 'main' : state.track.id, stepId: step.id };
  if (state.track.kind === 'scenario') saved.returnToStepId = lesson.steps[state.track.returnTo]?.id;
  try {
    storage.setItem(progressKey(lesson.slug), JSON.stringify(saved));
  } catch {
    // Storage full or blocked: progress is a nicety, not a requirement.
  }
}

export function restoreProgress(storage: Storage | undefined, lesson: Lesson): PlayerState {
  if (!storage) return initialState();
  let saved: Partial<Saved>;
  try {
    saved = JSON.parse(storage.getItem(progressKey(lesson.slug)) ?? 'null') ?? {};
  } catch {
    return initialState();
  }
  if (saved.v !== 1 || typeof saved.stepId !== 'string') return initialState();

  if (saved.track === 'main') {
    const stepIndex = lesson.steps.findIndex((s) => s.id === saved.stepId);
    return stepIndex < 0 ? initialState() : { track: { kind: 'main' }, stepIndex, replayNonce: 0 };
  }

  const scenario = lesson.scenarios.find((s) => s.id === saved.track);
  const stepIndex = scenario?.steps.findIndex((s) => s.id === saved.stepId) ?? -1;
  const returnTo = lesson.steps.findIndex((s) => s.id === saved.returnToStepId);
  if (!scenario || stepIndex < 0 || returnTo < 0) return initialState();
  return { track: { kind: 'scenario', id: scenario.id, returnTo }, stepIndex, replayNonce: 0 };
}
