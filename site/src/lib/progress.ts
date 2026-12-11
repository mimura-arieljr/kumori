import type { Lesson } from './lesson-schema';
import { initialState, stepsFor, type PlayerState } from './player-state';

// Step ids (not indexes) are stored, so edited lessons fall back safely.
interface Saved {
  v: 1;
  track: string;
  stepId: string;
  returnToStepId?: string;
  // Epoch ms; older records lack it.
  savedAt?: number;
}

export function progressKey(slug: string): string {
  return `kumori:progress:${slug}`;
}

export function saveProgress(storage: Storage | undefined, lesson: Lesson, state: PlayerState, now: number = Date.now()): void {
  if (!storage) return;
  const step = stepsFor(lesson, state.track)[state.stepIndex];
  if (!step) return;
  const saved: Saved = { v: 1, track: state.track.kind === 'main' ? 'main' : state.track.id, stepId: step.id, savedAt: now };
  if (state.track.kind === 'scenario') saved.returnToStepId = lesson.steps[state.track.returnTo]?.id;
  try {
    storage.setItem(progressKey(lesson.slug), JSON.stringify(saved));
  } catch {
    // Storage full or blocked: progress is a nicety, not a requirement.
  }
}

// The saved position, or null when nothing valid is stored.
function readSaved(storage: Storage | undefined, lesson: Lesson): { state: PlayerState; savedAt: number } | null {
  if (!storage) return null;
  let saved: Partial<Saved>;
  try {
    saved = JSON.parse(storage.getItem(progressKey(lesson.slug)) ?? 'null') ?? {};
  } catch {
    return null;
  }
  if (saved.v !== 1 || typeof saved.stepId !== 'string') return null;
  const savedAt = typeof saved.savedAt === 'number' ? saved.savedAt : 0;

  if (saved.track === 'main') {
    const stepIndex = lesson.steps.findIndex((s) => s.id === saved.stepId);
    return stepIndex < 0 ? null : { state: { track: { kind: 'main' }, stepIndex, replayNonce: 0 }, savedAt };
  }

  const scenario = lesson.scenarios.find((s) => s.id === saved.track);
  const stepIndex = scenario?.steps.findIndex((s) => s.id === saved.stepId) ?? -1;
  const returnTo = lesson.steps.findIndex((s) => s.id === saved.returnToStepId);
  if (!scenario || stepIndex < 0 || returnTo < 0) return null;
  return { state: { track: { kind: 'scenario', id: scenario.id, returnTo }, stepIndex, replayNonce: 0 }, savedAt };
}

export function restoreProgress(storage: Storage | undefined, lesson: Lesson): PlayerState {
  return readSaved(storage, lesson)?.state ?? initialState();
}

// 1-based main-story step; inside a scenario, the step it returns to.
export function mainStepOf(state: PlayerState): number {
  return (state.track.kind === 'main' ? state.stepIndex : state.track.returnTo) + 1;
}

export interface LessonProgress {
  slug: string;
  title: string;
  step: number;
  total: number;
}

export function progressFor(storage: Storage | undefined, lesson: Lesson): (LessonProgress & { savedAt: number }) | null {
  const saved = readSaved(storage, lesson);
  if (!saved) return null;
  return { slug: lesson.slug, title: lesson.title, step: mainStepOf(saved.state), total: lesson.steps.length, savedAt: saved.savedAt };
}

export function latestProgress(storage: Storage | undefined, lessons: Lesson[]): LessonProgress | null {
  let best: (LessonProgress & { savedAt: number }) | null = null;
  for (const lesson of lessons) {
    const p = progressFor(storage, lesson);
    if (p && (!best || p.savedAt > best.savedAt)) best = p;
  }
  if (!best) return null;
  const { savedAt: _, ...rest } = best;
  return rest;
}
