import { describe, expect, test } from 'vitest';
import { TRACK, trackNodes } from '../../src/lib/step-track';

describe('trackNodes', () => {
  test('main: evenly spaced from 12 to 380 on the line', () => {
    const nodes = trackNodes('main', 7, 1);
    expect(nodes.map((n) => n.x)).toEqual([12, 73.33, 134.67, 196, 257.33, 318.67, 380]);
    expect(nodes.every((n) => n.y === TRACK.main.y)).toBe(true);
  });

  test('main: completed and current nodes are filled, upcoming ones hollow', () => {
    expect(trackNodes('main', 4, 1).map((n) => n.filled)).toEqual([true, true, false, false]);
  });

  test('break: evenly spaced from 130 to 360 on the branch; only the current node is filled', () => {
    const nodes = trackNodes('break', 3, 1);
    expect(nodes.map((n) => n.x)).toEqual([130, 245, 360]);
    expect(nodes.map((n) => n.filled)).toEqual([false, true, false]);
    expect(nodes.every((n) => n.y === TRACK.break.y)).toBe(true);
  });

  test('works for 1 to 10 steps and stays inside the range', () => {
    for (const variant of ['main', 'break'] as const) {
      const { from, to } = TRACK[variant];
      for (let count = 1; count <= 10; count++) {
        const xs = trackNodes(variant, count, 0).map((n) => n.x);
        expect(xs).toHaveLength(count);
        expect(Math.min(...xs)).toBeGreaterThanOrEqual(from);
        expect(Math.max(...xs)).toBeLessThanOrEqual(to);
        expect(new Set(xs).size).toBe(count);
      }
    }
  });

  test('a single step sits at the start', () => {
    expect(trackNodes('break', 1, 0)[0].x).toBe(130);
  });
});
