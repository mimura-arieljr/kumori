import { fireEvent, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Diagram, type PartEvent } from '../../src/components/player/Diagram';
import type { View } from '../../src/components/player/zoom';
import { parseLesson, type Lesson, type Step } from '../../src/lib/lesson-schema';
import { fixtureSources, rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture(), fixtureSources());
const [s1, s2] = lesson.steps;

function draw(opts: Partial<{ l: Lesson; step: Step; mode: 'interactive' | 'static'; animate: boolean; onPart: (e: PartEvent) => void; replayNonce: number; view: View; badgeMode: 'text' | 'dot' }> = {}) {
  const l = opts.l ?? lesson;
  return render(
    <Diagram
      lesson={l}
      step={opts.step ?? l.steps[0]}
      mode={opts.mode ?? 'interactive'}
      animate={opts.animate ?? true}
      paused={false}
      replayNonce={opts.replayNonce ?? 0}
      onPart={opts.onPart}
      view={opts.view}
      badgeMode={opts.badgeMode}
    />,
  );
}

describe('Diagram', () => {
  test('view sets the viewBox', () => {
    const { container: c } = draw({ view: { x: 240, y: 135, w: 480, h: 270 } });
    expect(c.querySelector('svg')).toHaveAttribute('viewBox', '240 135 480 270');
  });

  test('dot mode draws dots named by the badge text', () => {
    const { getByRole } = draw({ step: s2, badgeMode: 'dot' });
    const dot = getByRole('img', { name: 'unreachable', hidden: true });
    expect(dot).toHaveClass('badge', 'badge--dot');
    expect(dot).toHaveAttribute('data-tone', 'bad');
    expect(dot.textContent).toBe('');
  });

  test('text mode is the default', () => {
    const { container: c } = draw({ step: s2 });
    const b = c.querySelector('[data-badge="app1"]')!;
    expect(b).not.toHaveClass('badge--dot');
    expect(b).toHaveTextContent('unreachable');
  });

  test('VPC and subnet frames get their own classes', () => {
    const raw = rawFixture();
    raw.diagram.frames.push(
      { id: 'vpc', kind: 'vpc', label: 'VPC', rect: { x: 2, y: 2, w: 950, h: 530 } },
      { id: 'pub', kind: 'public-subnet', label: 'Public subnets', rect: { x: 900, y: 10, w: 40, h: 40 } },
      { id: 'priv', kind: 'private-subnet', label: 'Private subnets', rect: { x: 900, y: 60, w: 40, h: 40 } },
    );
    const { container: c } = draw({ l: parseLesson(raw, fixtureSources()) });
    expect(c.querySelector('[data-frame="vpc"]')).toHaveClass('frame--vpc');
    expect(c.querySelector('[data-frame="pub"]')).toHaveClass('frame--public-subnet');
    expect(c.querySelector('[data-frame="priv"]')).toHaveClass('frame--private-subnet');
  });

  test('draws one group per frame, node and edge', () => {
    const { container: c } = draw();
    expect(c.querySelectorAll('[data-frame]')).toHaveLength(3);
    expect(c.querySelectorAll('[data-node]')).toHaveLength(4);
    expect(c.querySelectorAll('path[data-edge]')).toHaveLength(4);
    expect(c.querySelector('svg')).toHaveAttribute('viewBox', '0 0 960 540');
    expect(c.querySelector('svg')).toHaveAttribute('aria-label', s1.title);
  });

  test('a down frame is marked and its label says unreachable', () => {
    const { container: c } = draw({ step: s2 });
    const zone = c.querySelector('[data-frame="zone-a"]')!;
    expect(zone).toHaveClass('frame--down');
    expect(zone.querySelector('text')!.textContent).toMatch(/: unreachable$/);
    expect(c.querySelector('[data-frame="zone-b"]')).toHaveClass('frame--normal');
  });

  test('nodes carry their state class, defaulting to normal', () => {
    const { container: c } = draw({ step: s2 });
    expect(c.querySelector('[data-node="app1"]')).toHaveClass('node--down');
    expect(c.querySelector('[data-node="app2"]')).toHaveClass('node--normal');
  });

  test('a hidden node is hidden and its edges are gone; state new reveals it', () => {
    const raw = rawFixture();
    raw.diagram.nodes.push({ id: 'spare', label: 'New server', icon: 'ec2', at: { x: 700, y: 270 }, role: 'Spare.', defaultState: 'hidden' });
    raw.diagram.edges.push({ id: 'lb-spare', from: 'lb', to: 'spare' });
    const l = parseLesson(raw, fixtureSources());
    const { container: c, unmount } = draw({ l });
    expect(c.querySelector('[data-node="spare"]')).toHaveClass('node--hidden');
    expect(c.querySelector('[data-edge="lb-spare"]')).toHaveClass('edge--gone');
    unmount();
    const shown = draw({ l, step: { ...l.steps[0], state: { spare: 'new' }, highlight: ['lb-spare'] } }).container;
    expect(shown.querySelector('[data-node="spare"]')).toHaveClass('node--new');
    expect(shown.querySelector('[data-edge="lb-spare"]')).toHaveClass('edge--active');
  });

  test('a hidden line is gone and gets no request dots', () => {
    const step = { ...s1, state: { 'users-lb': 'hidden' as const }, highlight: ['users-lb'] };
    const { container: c } = draw({ step });
    expect(c.querySelector('[data-edge="users-lb"]')).toHaveClass('edge--gone');
    expect(c.querySelector('[data-edge="users-lb"]')).not.toHaveClass('edge--active');
    expect(c.querySelectorAll('circle.packet[data-edge="users-lb"]')).toHaveLength(0);
  });

  test('highlighted edges are active; sync edges are marked', () => {
    const { container: c } = draw({ step: s2 });
    expect(c.querySelector('[data-edge="lb-app2"]')).toHaveClass('edge--active');
    expect(c.querySelector('[data-edge="lb-app1"]')).not.toHaveClass('edge--active');
    expect(c.querySelector('[data-edge="app1-app2"]')).toHaveClass('edge--sync');
  });

  test('two request dots per active flow edge, none on sync edges', () => {
    const step = { ...s1, highlight: ['users-lb', 'lb-app1', 'app1-app2'] };
    const { container: c } = draw({ step });
    expect(c.querySelectorAll('.packet')).toHaveLength(4);
    expect(c.querySelectorAll('.packet[data-edge="app1-app2"]')).toHaveLength(0);
  });

  test('no request dots when animation is off (reduced motion)', () => {
    const { container: c } = draw({ animate: false });
    expect(c.querySelectorAll('.packet')).toHaveLength(0);
    expect(c.querySelector('.diagram')).toHaveClass('diagram--static');
  });

  test('replay remounts the request dots', () => {
    const { container: c, rerender } = draw();
    const before = c.querySelector('.packet');
    rerender(<Diagram lesson={lesson} step={s1} mode="interactive" animate paused={false} replayNonce={1} />);
    expect(c.querySelector('.packet')).not.toBe(before);
  });

  test('renders a badge per step badge, with its tone', () => {
    const { container: c } = draw({ step: s2 });
    const badge = c.querySelector('[data-badge="app1"]')!;
    expect(badge).toHaveTextContent('unreachable');
    expect(badge).toHaveAttribute('data-tone', 'bad');
  });

  test('a badge on a node near the right edge sits on its left, so it is not cut off', () => {
    const raw = rawFixture();
    raw.diagram.nodes[2].at.x = 860;
    const l = parseLesson(raw, fixtureSources());
    const { container: c } = draw({ l, step: l.steps[1] });
    expect(c.querySelector('[data-badge="app1"]')).toHaveClass('badge--left');
    const { container: c2 } = draw({ step: s2 });
    expect(c2.querySelector('[data-badge="app1"]')).not.toHaveClass('badge--left');
  });

  test('a node can ask for its badge below it', () => {
    const raw = rawFixture();
    raw.diagram.nodes[2].badgeSide = 'below';
    const l = parseLesson(raw, fixtureSources());
    const { container: c } = draw({ l, step: l.steps[1] });
    expect(c.querySelector('[data-badge="app1"]')).toHaveClass('badge--below');
  });

  test('request dots start mid-path, not parked at the corner', () => {
    const step = { ...s1, highlight: ['users-lb', 'lb-app1', 'lb-app2'] };
    const { container: c } = draw({ step });
    const begins = [...c.querySelectorAll('animateMotion')].map((a) => a.getAttribute('begin'));
    expect(begins.length).toBe(6);
    for (const b of begins) expect(b).toMatch(/^-\d/);
  });

  test('part events carry the container size', () => {
    const onPart = vi.fn();
    const { container: c } = draw({ onPart });
    fireEvent.focus(c.querySelector('[data-node="lb"]')!);
    expect(onPart.mock.calls[0][0].bounds).toEqual({ w: expect.any(Number), h: expect.any(Number) });
  });

  test('draws node icons from the icon registry and marks the icon name', () => {
    const { container: c } = draw();
    const users = c.querySelector('[data-node="users"]')!;
    expect(users).toHaveAttribute('data-icon', 'users');
    expect(users.querySelector('image')!.getAttribute('href')).toBeTruthy();
  });

  test('marks general icons so dark mode can lighten them', () => {
    const { container: c } = draw();
    expect(c.querySelector('[data-node="users"]')).toHaveAttribute('data-general');
    expect(c.querySelector('[data-node="lb"]')).not.toHaveAttribute('data-general');
  });

  test('static mode: no dots, no badges, nothing focusable', () => {
    const { container: c } = draw({ mode: 'static', step: s2 });
    expect(c.querySelectorAll('.packet')).toHaveLength(0);
    expect(c.querySelectorAll('[data-badge]')).toHaveLength(0);
    expect(c.querySelectorAll('[tabindex]')).toHaveLength(0);
  });

  test('interactive mode: parts are buttons with a "more about this" label', () => {
    const { container: c } = draw();
    for (const el of c.querySelectorAll('[data-node], [data-frame]')) {
      expect(el).toHaveAttribute('tabindex', '0');
      expect(el).toHaveAttribute('role', 'button');
      expect(el.getAttribute('aria-label')).toMatch(/: more about this$/);
    }
    expect(c.querySelector('[data-node="app1"]')).toHaveAttribute('aria-label', 'App 1: more about this');
  });

  test('clicking a node or pressing Enter on it selects it', async () => {
    const onPart = vi.fn();
    const { container: c } = draw({ onPart });
    await userEvent.click(c.querySelector('[data-node="app1"]')!);
    expect(onPart).toHaveBeenCalledWith(expect.objectContaining({ type: 'select', part: { kind: 'node', id: 'app1' } }));
    onPart.mockClear();
    fireEvent.keyDown(c.querySelector('[data-frame="zone-a"]')!, { key: 'Enter' });
    expect(onPart).toHaveBeenCalledWith(expect.objectContaining({ type: 'select', part: { kind: 'frame', id: 'zone-a' } }));
  });

  test('Space on a part selects it and does not bubble to the page', () => {
    const onPart = vi.fn();
    const onWindowKey = vi.fn();
    window.addEventListener('keydown', onWindowKey);
    const { container: c } = draw({ onPart });
    fireEvent.keyDown(c.querySelector('[data-node="lb"]')!, { key: ' ' });
    window.removeEventListener('keydown', onWindowKey);
    expect(onPart).toHaveBeenCalledWith(expect.objectContaining({ type: 'select' }));
    expect(onWindowKey).not.toHaveBeenCalled();
  });

  test('focus and blur report the part', () => {
    const onPart = vi.fn();
    const { container: c } = draw({ onPart });
    const node = c.querySelector('[data-node="lb"]')!;
    fireEvent.focus(node);
    fireEvent.blur(node);
    expect(onPart.mock.calls.map((a) => a[0].type)).toEqual(['focus', 'blur']);
    expect(onPart.mock.calls[0][0].anchor).toEqual({ x: expect.any(Number), y: expect.any(Number) });
  });
});
