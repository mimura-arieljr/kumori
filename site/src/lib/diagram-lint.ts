import { TILE, VIEW, edgeCurve } from '../components/player/geometry';
import type { Lesson, Point } from './lesson-schema';

type Diagram = Lesson['diagram'];
type Box = { x: number; y: number; w: number; h: number };

const SAMPLES = 64;
const half = TILE / 2;
const tile = (at: Point): Box => ({ x: at.x - half, y: at.y - half, w: TILE, h: TILE });
// Touching edges count as inside (contains) and as apart (not overlapping).
const contains = (o: Box, i: Box) => i.x >= o.x && i.y >= o.y && i.x + i.w <= o.x + o.w && i.y + i.h <= o.y + o.h;
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Does the straight piece p-q enter the box's interior? (Liang-Barsky clipping.)
function segmentHits(p: Point, q: Point, b: Box): boolean {
  let lo = 0;
  let hi = 1;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  for (const [d, near, far] of [
    [dx, b.x - p.x, b.x + b.w - p.x],
    [dy, b.y - p.y, b.y + b.h - p.y],
  ]) {
    if (d === 0) {
      if (near >= 0 || far <= 0) return false;
      continue;
    }
    const [t1, t2] = d > 0 ? [near / d, far / d] : [far / d, near / d];
    lo = Math.max(lo, t1);
    hi = Math.min(hi, t2);
  }
  return lo < hi;
}

function cubic([p0, p1, p2, p3]: [Point, Point, Point, Point], t: number): Point {
  const u = 1 - t;
  const f = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) };
}

// Layout mistakes the eye would catch; hidden nodes count, since they appear later.
export function diagramIssues(diagram: Diagram): string[] {
  const issues: string[] = [];
  const canvas: Box = { x: 0, y: 0, w: VIEW.w, h: VIEW.h };
  const { nodes, frames, edges } = diagram;

  for (const n of nodes) if (!contains(canvas, tile(n.at))) issues.push(`node "${n.id}": tile is off the canvas`);
  for (const f of frames) if (!contains(canvas, f.rect)) issues.push(`frame "${f.id}": goes past the canvas`);

  nodes.forEach((a, i) => {
    for (const b of nodes.slice(i + 1)) if (overlaps(tile(a.at), tile(b.at))) issues.push(`nodes "${a.id}" and "${b.id}": tiles overlap`);
  });

  for (const n of nodes) {
    for (const f of frames) {
      const t = tile(n.at);
      if (overlaps(t, f.rect) && !contains(f.rect, t)) issues.push(`node "${n.id}": crosses the border of frame "${f.id}"`);
    }
  }

  frames.forEach((a, i) => {
    for (const b of frames.slice(i + 1)) {
      if (!overlaps(a.rect, b.rect) || contains(a.rect, b.rect) || contains(b.rect, a.rect)) continue;
      // An Auto Scaling group may span Availability Zones.
      const kinds = [a.kind, b.kind].sort().join();
      if (kinds !== 'group,zone') issues.push(`frames "${a.id}" and "${b.id}": partly overlap`);
    }
  });

  const at = new Map(nodes.map((n) => [n.id, n.at]));
  for (const e of edges) {
    const from = at.get(e.from);
    const to = at.get(e.to);
    if (!from || !to) continue;
    const curve = edgeCurve(from, to, e.bend);
    const points = Array.from({ length: SAMPLES + 1 }, (_, k) => cubic(curve, k / SAMPLES));
    for (const n of nodes) {
      if (n.id === e.from || n.id === e.to) continue;
      // Check the pieces between samples too, so a clipped corner is not missed.
      if (points.some((p, k) => k > 0 && segmentHits(points[k - 1], p, tile(n.at)))) issues.push(`edge "${e.id}": passes through node "${n.id}"`);
    }
  }
  return issues;
}

// Issues accepted for now, per lesson slug. The list only shrinks:
// - a new issue still fails the build;
// - an entry that no longer happens fails too, so it gets removed.
export const KNOWN_ISSUES: Record<string, readonly string[]> = {
  // Lines under other server tiles; fix in a redraw of the diagram.
  'az-failure': [
    'edge "alb-app5": passes through node "app4"',
    'edge "app4-dbp": passes through node "app3"',
    'edge "app1-dbs": passes through node "app2"',
    'edge "app3-dbs": passes through node "app5"',
    'edge "app4-dbs": passes through node "app5"',
  ],
};

export function knownIssueProblems(slug: string, issues: string[]): string[] {
  const known = KNOWN_ISSUES[slug] ?? [];
  return [
    ...issues.filter((i) => !known.includes(i)),
    ...known.filter((k) => !issues.includes(k)).map((k) => `known diagram issue no longer happens, remove it from KNOWN_ISSUES: ${k}`),
  ];
}
