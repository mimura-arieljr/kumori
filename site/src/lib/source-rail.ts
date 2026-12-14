import type { Lesson, Source, Step } from './lesson-schema';
import type { Track } from './player-state';

export interface RailSource {
  source: Source;
  // 1-based position in lesson.sources, the same wherever the source repeats.
  ref: number;
}

export interface RailStep {
  key: string;
  // Element id of this step in the rail, for jump links.
  anchor: string;
  n: number;
  title: string;
  sources: RailSource[];
  active: boolean;
}

export interface RailGroup {
  // "main" or a scenario id.
  id: string;
  // Scenario label; null for the main steps.
  label: string | null;
  steps: RailStep[];
}

export const railAnchor = (groupId: string, stepId: string) => `sources-${groupId}-${stepId}`;

// The Sources rail: main steps, then one group per Break it scenario.
export function sourceRail(lesson: Lesson, track: Track, stepIndex: number): RailGroup[] {
  const refs = new Map(lesson.sources.map((s, i) => [s.id, { source: s, ref: i + 1 }]));
  const activeGroup = track.kind === 'main' ? 'main' : track.id;

  const group = (id: string, label: string | null, steps: Step[]): RailGroup => ({
    id,
    label,
    steps: steps.map((step, i) => ({
      key: `${id}/${step.id}`,
      anchor: railAnchor(id, step.id),
      n: i + 1,
      title: step.title,
      sources: step.sourceRefs.flatMap((r) => refs.get(r) ?? []),
      active: id === activeGroup && i === stepIndex,
    })),
  });

  return [group('main', null, lesson.steps), ...lesson.scenarios.map((sc) => group(sc.id, sc.label, sc.steps))];
}
