import { useEffect, useRef, type ReactNode } from 'react';
import { IconButton } from './IconButton';
import { FULL, panBy, zoomAt, type View } from './zoom';
import './zoom-box.css';

interface Props {
  view: View;
  onView: (v: View) => void;
  enabled: boolean;
  children: ReactNode;
}

type Pt = { x: number; y: number };
const mid = (t: TouchList): Pt => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1;

// - Phone zoom for the diagram: +, - and fit buttons, plus two-finger pinch and pan.
// - One finger is left to the browser, so the page still scrolls.
export function ZoomBox({ view, onView, enabled, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef({ view, onView });
  latest.current = { view, onView };

  useEffect(() => {
    const el = box.current;
    if (!enabled || !el) return;
    let start: { view: View; d: number; m: Pt } | null = null;

    // Screen point to SVG units in a given view (the box shows exactly that view).
    const toSvg = (p: Pt, v: View): Pt => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return { x: v.x + v.w / 2, y: v.y + v.h / 2 };
      return { x: v.x + ((p.x - r.left) / r.width) * v.w, y: v.y + ((p.y - r.top) / r.height) * v.h };
    };

    const onStart = (e: TouchEvent) => {
      start = e.touches.length === 2 ? { view: latest.current.view, d: dist(e.touches), m: mid(e.touches) } : null;
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      if (!start) start = { view: latest.current.view, d: dist(e.touches), m: mid(e.touches) };
      const m = mid(e.touches);
      let next = zoomAt(start.view, dist(e.touches) / start.d, toSvg(start.m, start.view));
      const r = el.getBoundingClientRect();
      if (r.width && r.height) {
        next = panBy(next, (-(m.x - start.m.x) / r.width) * next.w, (-(m.y - start.m.y) / r.height) * next.h);
      }
      latest.current.onView(next);
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) start = null;
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [enabled]);

  const centre = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
  return (
    <div ref={box} className={`zoom-box${enabled ? ' zoom-box--on' : ''}`}>
      {children}
      {enabled && (
        <div className="zoom-ctl">
          <IconButton label="Zoom in" onClick={() => onView(zoomAt(view, 1.5, centre))}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </IconButton>
          <IconButton label="Zoom out" onClick={() => onView(zoomAt(view, 1 / 1.5, centre))}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M1 6h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </IconButton>
          <IconButton label="Fit diagram" onClick={() => onView(FULL)}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M1 4V1h3M8 1h3v3M11 8v3H8M4 11H1V8" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </IconButton>
        </div>
      )}
    </div>
  );
}
