// The latest jump; an older jump's pending pulse checks this and gives up.
let latest = 0;

const ARRIVE_FALLBACK_MS = 800;
const PULSE_CLEAR_MS = 1000;

// - Scroll to `target`, put its id in the URL and move focus there.
// - With `smooth`, pulse it (`data-arrived`) once the scroll has finished.
export function jumpTo(target: HTMLElement, opts: { smooth: boolean }): void {
  const token = ++latest;
  target.scrollIntoView?.({ behavior: opts.smooth ? 'smooth' : 'auto', block: 'start' });
  window.history.pushState(null, '', `#${target.id}`);
  target.focus({ preventScroll: true });
  if (!opts.smooth) return;

  let done = false;
  const arrive = () => {
    if (done) return;
    done = true;
    window.removeEventListener('scrollend', arrive);
    clearTimeout(fallback);
    if (token !== latest) return;
    target.setAttribute('data-arrived', '');
    const clear = () => target.removeAttribute('data-arrived');
    target.addEventListener('animationend', clear, { once: true });
    setTimeout(clear, PULSE_CLEAR_MS);
  };
  window.addEventListener('scrollend', arrive);
  const fallback = setTimeout(arrive, ARRIVE_FALLBACK_MS);
}
