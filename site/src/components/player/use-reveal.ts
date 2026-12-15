import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

// Rail steps, plus the heading, the lesson label and the Break it card around them.
const STEP = '.rail-step, .sources-head, .lane-lesson > .eyebrow, .lane-break';
// - "scroll": reached the screen while scrolling, so it animates in.
// - "now": shown as is (on screen at load, deep link, or after a jump).
type How = 'scroll' | 'now';
const reveal = (el: Element, how: How) => el.setAttribute('data-revealed', how);

// - Marks each rail step (and the parts around the rail) `data-revealed` the first time it reaches the screen.
// - Returns true once that is running; CSS hides unrevealed steps only then.
// - Off under reduced motion or without IntersectionObserver: everything stays shown.
export function useReveal(root: RefObject<HTMLElement | null>, revealAll: boolean): boolean {
  const [ready, setReady] = useState(false);
  const all = useRef(revealAll);
  all.current = revealAll;

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver !== 'function') return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // A deep link to a step: show everything, so the target doesn't fade in after load.
    const deepLink = window.location.hash.startsWith('#sources-');

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          reveal(e.target, 'scroll');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    // New steps appear when a Break it scenario opens, so scan on every change.
    const scan = () => {
      for (const s of el.querySelectorAll(`:is(${STEP}):not([data-revealed])`)) {
        if (all.current || deepLink) reveal(s, 'now');
        else io.observe(s);
      }
    };
    // Steps on screen, even partly, or above it at mount stay shown, so they don't blink after a reload.
    for (const s of el.querySelectorAll(STEP)) {
      const r = s.getBoundingClientRect();
      if (r.height > 0 && r.top < window.innerHeight) reveal(s, 'now');
    }
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(el, { childList: true, subtree: true });
    setReady(true);
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [root]);

  // Layout effect: a jump reveals before it scrolls (it renders with flushSync first).
  useLayoutEffect(() => {
    if (revealAll) root.current?.querySelectorAll(`:is(${STEP}):not([data-revealed])`).forEach((s) => reveal(s, 'now'));
  }, [root, revealAll]);

  return ready;
}
