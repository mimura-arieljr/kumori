import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

const STEP = '.rail-step';
const reveal = (el: Element) => el.setAttribute('data-revealed', '');

// - Marks each rail step `data-revealed` the first time it reaches the screen.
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
          reveal(e.target);
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    // New steps appear when a Break it scenario opens, so scan on every change.
    const scan = () => {
      for (const s of el.querySelectorAll(`${STEP}:not([data-revealed])`)) {
        if (all.current || deepLink) reveal(s);
        else io.observe(s);
      }
    };
    // Steps already on screen (or above it) at mount stay shown, so they don't blink after a reload.
    for (const s of el.querySelectorAll(STEP)) {
      const r = s.getBoundingClientRect();
      if (r.height > 0 && r.top < window.innerHeight * 0.9) reveal(s);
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
    if (revealAll) root.current?.querySelectorAll(STEP).forEach(reveal);
  }, [root, revealAll]);

  return ready;
}
