// The diagram's visible window, in SVG viewBox units.
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL: View = { x: 0, y: 0, w: 960, h: 540 };
export const MAX_ZOOM = 3;
// Below this zoom, phone badges are dots.
export const DOT_UNTIL = 1.8;

export const zoomOf = (v: View): number => FULL.w / v.w;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// Keep the view inside the diagram.
function fit(v: View): View {
  return { x: clamp(v.x, 0, FULL.w - v.w), y: clamp(v.y, 0, FULL.h - v.h), w: v.w, h: v.h };
}

// Zoom by `factor` (clamped to 1..MAX_ZOOM) so the point `at` stays where it is.
export function zoomAt(v: View, factor: number, at: { x: number; y: number }): View {
  const z = clamp(zoomOf(v) * factor, 1, MAX_ZOOM);
  const w = FULL.w / z;
  const h = FULL.h / z;
  const rx = (at.x - v.x) / v.w;
  const ry = (at.y - v.y) / v.h;
  return fit({ x: at.x - rx * w, y: at.y - ry * h, w, h });
}

export function panBy(v: View, dx: number, dy: number): View {
  return fit({ ...v, x: v.x + dx, y: v.y + dy });
}
