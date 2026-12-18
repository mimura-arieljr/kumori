// Geometry of the step card's track, designed on a 392 x 28 box (x scales with the width, y does not).
export type TrackVariant = 'main' | 'break';

export const TRACK = {
  width: 392,
  height: 28,
  main: { from: 12, to: 380, y: 14 },
  // The branch leaves the dotted main line and runs right, below it.
  break: { from: 130, to: 360, y: 20, mainY: 6 },
} as const;

export interface TrackNode {
  x: number;
  y: number;
  filled: boolean;
  current: boolean;
}

const round = (n: number) => Math.round(n * 100) / 100;

// Main: done and current steps are filled. Break: only the current step is.
export function trackNodes(variant: TrackVariant, count: number, current: number): TrackNode[] {
  const { from, to, y } = TRACK[variant];
  const gap = count > 1 ? (to - from) / (count - 1) : 0;
  return Array.from({ length: count }, (_, i) => ({
    x: round(from + gap * i),
    y,
    current: i === current,
    filled: variant === 'main' ? i <= current : i === current,
  }));
}
