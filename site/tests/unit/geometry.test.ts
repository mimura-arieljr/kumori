import { describe, expect, test } from 'vitest';
import { TILE, VIEW, edgePath } from '../../src/components/player/geometry';

// "M sx,sy C c1x,c1y c2x,c2y ex,ey" -> numbers
function parse(d: string) {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  expect(n).toHaveLength(8);
  const [sx, sy, c1x, c1y, c2x, c2y, ex, ey] = n;
  return { sx, sy, c1x, c1y, c2x, c2y, ex, ey };
}

describe('geometry', () => {
  test('canvas and tile sizes', () => {
    expect(VIEW).toEqual({ w: 960, h: 540 });
    expect(TILE).toBe(60);
  });

  test('a mostly horizontal edge is a horizontal S-curve between the tile sides', () => {
    const p = parse(edgePath({ x: 332, y: 270 }, { x: 520, y: 100 }));
    expect(p.sx).toBe(332 + 34);
    expect(p.ex).toBe(520 - 34);
    expect(p.sy).toBe(270);
    expect(p.ey).toBe(100);
    expect(p.c1y).toBe(270);
    expect(p.c2y).toBe(100);
  });

  test('a right-to-left edge leaves the left side and enters the right side', () => {
    const p = parse(edgePath({ x: 600, y: 100 }, { x: 300, y: 120 }));
    expect(p.sx).toBe(600 - 34);
    expect(p.ex).toBe(300 + 34);
  });

  test('a mostly vertical edge is a vertical S-curve', () => {
    const down = parse(edgePath({ x: 820, y: 145 }, { x: 830, y: 405 }));
    expect(down.sy).toBe(145 + 34);
    expect(down.ey).toBe(405 - 34);
    expect(down.c1x).toBe(820);
    expect(down.c2x).toBe(830);
    const up = parse(edgePath({ x: 820, y: 405 }, { x: 820, y: 145 }));
    expect(up.sy).toBe(405 - 34);
    expect(up.ey).toBe(145 + 34);
  });

  test('bend below puts both control points below both ends', () => {
    const p = parse(edgePath({ x: 332, y: 270 }, { x: 648, y: 405 }, 'below'));
    expect(p.c1y).toBeGreaterThan(405);
    expect(p.c2y).toBeGreaterThan(405);
    expect(p.c1y).toBeLessThanOrEqual(540);
  });

  test('bend above puts both control points above both ends', () => {
    const p = parse(edgePath({ x: 332, y: 270 }, { x: 648, y: 405 }, 'above'));
    expect(p.c1y).toBeLessThan(270);
    expect(p.c2y).toBeLessThan(270);
    expect(p.c1y).toBeGreaterThanOrEqual(0);
  });
});
