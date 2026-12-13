import { describe, expect, test } from 'vitest';
import { DOT_UNTIL, FULL, MAX_ZOOM, panBy, zoomAt, zoomOf, type View } from '../../src/components/player/zoom';

const inside = (v: View) => {
  expect(v.x).toBeGreaterThanOrEqual(0);
  expect(v.y).toBeGreaterThanOrEqual(0);
  expect(v.x + v.w).toBeLessThanOrEqual(960 + 1e-9);
  expect(v.y + v.h).toBeLessThanOrEqual(540 + 1e-9);
};

describe('zoom', () => {
  test('zoomOf(FULL) is 1', () => {
    expect(FULL).toEqual({ x: 0, y: 0, w: 960, h: 540 });
    expect(zoomOf(FULL)).toBe(1);
    expect(MAX_ZOOM).toBe(3);
    expect(DOT_UNTIL).toBe(1.8);
  });

  test('zoomAt keeps the pinch point still', () => {
    const start = zoomAt(FULL, 1.5, { x: 480, y: 270 });
    for (const at of [
      { x: start.x + start.w * 0.5, y: start.y + start.h * 0.5 },
      { x: start.x + start.w * 0.3, y: start.y + start.h * 0.6 },
      { x: start.x + start.w * 0.7, y: start.y + start.h * 0.4 },
    ]) {
      const next = zoomAt(start, 1.3, at);
      expect((at.x - next.x) / next.w).toBeCloseTo((at.x - start.x) / start.w, 2);
      expect((at.y - next.y) / next.h).toBeCloseTo((at.y - start.y) / start.h, 2);
      expect(zoomOf(next)).toBeCloseTo(1.95, 5);
    }
  });

  test('zoom is clamped to 1..3', () => {
    expect(zoomOf(zoomAt(FULL, 0.2, { x: 100, y: 100 }))).toBe(1);
    expect(zoomOf(zoomAt(FULL, 50, { x: 100, y: 100 }))).toBe(3);
    expect(zoomAt(FULL, 0.5, { x: 300, y: 200 })).toEqual(FULL);
  });

  test('the view never leaves the diagram', () => {
    inside(zoomAt(FULL, 2, { x: 0, y: 0 }));
    inside(zoomAt(FULL, 2, { x: 960, y: 540 }));
    const z = zoomAt(FULL, 2.5, { x: 900, y: 500 });
    inside(z);
    for (const [dx, dy] of [
      [10000, 10000],
      [-10000, -10000],
      [10000, -10000],
      [-10000, 10000],
    ]) {
      const p = panBy(z, dx, dy);
      inside(p);
      expect(p.w).toBe(z.w);
      expect(p.h).toBe(z.h);
    }
  });

  test('panBy moves the view in SVG units', () => {
    const z = zoomAt(FULL, 2, { x: 480, y: 270 });
    const p = panBy(z, 20, -10);
    expect(p.x).toBeCloseTo(z.x + 20);
    expect(p.y).toBeCloseTo(z.y - 10);
  });
});
