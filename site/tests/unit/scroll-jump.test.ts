import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { jumpTo } from '../../src/lib/scroll-jump';

function target(id: string) {
  const el = document.createElement('li');
  el.id = id;
  el.tabIndex = -1;
  el.scrollIntoView = vi.fn();
  document.body.append(el);
  return el;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  window.history.replaceState(null, '', window.location.pathname);
});

describe('jumpTo', () => {
  test('smooth jump: scrolls smoothly, sets the hash, focuses without scrolling', () => {
    const t = target('t');
    const focus = vi.spyOn(t, 'focus');
    jumpTo(t, { smooth: true });
    expect(t.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(window.location.hash).toBe('#t');
    expect(document.activeElement).toBe(t);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  test('arrival pulse after scrollend, or 800 ms', () => {
    const a = target('a');
    jumpTo(a, { smooth: true });
    vi.advanceTimersByTime(799);
    expect(a).not.toHaveAttribute('data-arrived');
    vi.advanceTimersByTime(1);
    expect(a).toHaveAttribute('data-arrived');

    const b = target('b');
    jumpTo(b, { smooth: true });
    window.dispatchEvent(new Event('scrollend'));
    expect(b).toHaveAttribute('data-arrived');
  });

  test('the pulse mark clears after its animation, or 1000 ms', () => {
    const a = target('a');
    jumpTo(a, { smooth: true });
    vi.advanceTimersByTime(800);
    a.dispatchEvent(new Event('animationend'));
    expect(a).not.toHaveAttribute('data-arrived');
    const b = target('b');
    jumpTo(b, { smooth: true });
    vi.advanceTimersByTime(800 + 1000);
    expect(b).not.toHaveAttribute('data-arrived');
  });

  test('instant jump: no pulse', () => {
    const t = target('t');
    jumpTo(t, { smooth: false });
    expect(t.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
    vi.advanceTimersByTime(2000);
    window.dispatchEvent(new Event('scrollend'));
    expect(t).not.toHaveAttribute('data-arrived');
  });

  test('a newer jump cancels the older pulse', () => {
    const a = target('a');
    const b = target('b');
    jumpTo(a, { smooth: true });
    jumpTo(b, { smooth: true });
    vi.advanceTimersByTime(800);
    expect(a).not.toHaveAttribute('data-arrived');
    expect(b).toHaveAttribute('data-arrived');
  });
});
