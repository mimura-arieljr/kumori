import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { ZoomBox } from '../../src/components/player/ZoomBox';
import { FULL, zoomOf, type View } from '../../src/components/player/zoom';

function box(enabled = true, onView = vi.fn(), onNode = vi.fn()) {
  const r = render(
    <ZoomBox view={FULL} onView={onView} enabled={enabled}>
      <svg viewBox="0 0 960 540">
        <g data-node="app1" onClick={onNode} />
      </svg>
    </ZoomBox>,
  );
  const el = r.container.querySelector('.zoom-box') as HTMLElement;
  return { ...r, el, onView, onNode };
}

const touches = (...pts: [number, number][]) => pts.map(([clientX, clientY], identifier) => ({ identifier, clientX, clientY }));

describe('ZoomBox', () => {
  test('buttons only show when enabled', () => {
    box(false);
    expect(screen.queryByRole('button', { name: 'Zoom in' })).toBeNull();
    box(true);
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fit diagram' })).toBeInTheDocument();
  });

  test('zoom in calls onView with zoom 1.5', () => {
    const { onView } = box();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(zoomOf(onView.mock.calls[0][0] as View)).toBeCloseTo(1.5, 5);
  });

  test('fit returns FULL', () => {
    const { onView } = box();
    fireEvent.click(screen.getByRole('button', { name: 'Fit diagram' }));
    expect(onView).toHaveBeenCalledWith(FULL);
  });

  test('a two-finger pinch zooms', () => {
    const { el, onView } = box();
    fireEvent.touchStart(el, { touches: touches([100, 100], [200, 100]) });
    const move = new Event('touchmove', { bubbles: true, cancelable: true });
    Object.defineProperty(move, 'touches', { value: touches([50, 100], [250, 100]) });
    el.dispatchEvent(move);
    expect(move.defaultPrevented).toBe(true);
    expect(onView).toHaveBeenCalled();
    expect(zoomOf(onView.mock.calls.at(-1)![0] as View)).toBeCloseTo(2, 1);
  });

  test('one finger does nothing', () => {
    const { el, onView } = box();
    fireEvent.touchStart(el, { touches: touches([100, 100]) });
    const move = new Event('touchmove', { bubbles: true, cancelable: true });
    Object.defineProperty(move, 'touches', { value: touches([100, 160]) });
    el.dispatchEvent(move);
    expect(move.defaultPrevented).toBe(false);
    expect(onView).not.toHaveBeenCalled();
  });

  test('a tap on a part still reaches it', () => {
    const { container, onNode } = box();
    fireEvent.click(container.querySelector('[data-node="app1"]')!);
    expect(onNode).toHaveBeenCalledOnce();
  });
});
