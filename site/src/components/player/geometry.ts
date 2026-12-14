import type { Point } from '../../lib/lesson-schema';

export const VIEW = { w: 960, h: 540 } as const;
export const TILE = 60;
// Edges start and end just outside the node tile.
const GAP = TILE / 2 + 4;
// How far a bent edge swings past its lowest (or highest) end.
const BEND = 110;

const r = (n: number) => Math.round(n * 10) / 10;

// Start, two control points and end of an edge's cubic curve.
export function edgeCurve(from: Point, to: Point, bend?: 'above' | 'below'): [Point, Point, Point, Point] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let s: Point;
  let e: Point;
  let c1: Point;
  let c2: Point;

  if (Math.abs(dx) >= Math.abs(dy)) {
    const dir = Math.sign(dx) || 1;
    s = { x: from.x + dir * GAP, y: from.y };
    e = { x: to.x - dir * GAP, y: to.y };
    const mid = (s.x + e.x) / 2;
    c1 = { x: mid, y: s.y };
    c2 = { x: mid, y: e.y };
  } else {
    const dir = Math.sign(dy) || 1;
    s = { x: from.x, y: from.y + dir * GAP };
    e = { x: to.x, y: to.y - dir * GAP };
    const mid = (s.y + e.y) / 2;
    c1 = { x: s.x, y: mid };
    c2 = { x: e.x, y: mid };
  }

  if (bend) {
    const y =
      bend === 'below'
        ? Math.min(VIEW.h, Math.max(s.y, e.y) + BEND)
        : Math.max(0, Math.min(s.y, e.y) - BEND);
    c1 = { x: s.x + (e.x - s.x) * 0.25, y };
    c2 = { x: s.x + (e.x - s.x) * 0.75, y };
  }

  return [s, c1, c2, e];
}

export function edgePath(from: Point, to: Point, bend?: 'above' | 'below'): string {
  const [s, c1, c2, e] = edgeCurve(from, to, bend);
  return `M${r(s.x)},${r(s.y)} C${r(c1.x)},${r(c1.y)} ${r(c2.x)},${r(c2.y)} ${r(e.x)},${r(e.y)}`;
}
