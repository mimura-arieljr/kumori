import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { iconSrc } from '../../src/assets/aws-icons';
import { Diagram } from '../../src/components/player/Diagram';
import { parseLesson } from '../../src/lib/lesson-schema';
import { rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture());
const [s1, s2] = lesson.steps;

function draw(step = s1, opts: { animate?: boolean; replayNonce?: number } = {}) {
  return render(
    <Diagram diagram={lesson.diagram} step={step} animate={opts.animate ?? true} replayNonce={opts.replayNonce ?? 0} />,
  ).container;
}

describe('Diagram', () => {
  test('renders every node, zone and edge', () => {
    const c = draw();
    expect(c.querySelectorAll('[data-node]')).toHaveLength(4);
    expect(c.querySelectorAll('[data-zone]')).toHaveLength(2);
    expect(c.querySelectorAll('[data-edge]')).toHaveLength(3);
  });

  test('marks highlighted edges active', () => {
    const c = draw(s2);
    expect(c.querySelector('[data-edge="lb-app2"]')).toHaveClass('edge--active');
    expect(c.querySelector('[data-edge="lb-app1"]')).not.toHaveClass('edge--active');
  });

  test('applies state classes from the step', () => {
    const c = draw(s2);
    expect(c.querySelector('[data-node="app1"]')).toHaveClass('node--down');
    expect(c.querySelector('[data-zone="zone-a"]')).toHaveClass('zone--down');
  });

  test('defaults unlisted items to normal', () => {
    const c = draw(s2);
    expect(c.querySelector('[data-node="app2"]')).toHaveClass('node--normal');
    expect(c.querySelector('[data-zone="zone-b"]')).toHaveClass('zone--normal');
  });

  test('aria-label is the step title', () => {
    expect(draw(s2).querySelector('svg')).toHaveAttribute('aria-label', 'Zone A fails');
  });

  test('adds diagram--static when animate is false', () => {
    expect(draw(s1, { animate: false }).querySelector('svg')).toHaveClass('diagram--static');
    expect(draw(s1, { animate: true }).querySelector('svg')).not.toHaveClass('diagram--static');
  });

  test('re-keys the edge layer when replayNonce changes', () => {
    expect(draw(s1, { replayNonce: 3 }).querySelector('[data-replay]')).toHaveAttribute('data-replay', '3');
  });

  test('draws each node icon from the registry', () => {
    const img = draw().querySelector('[data-node="users"] image');
    expect(img?.getAttribute('href')).toBe(iconSrc.users);
  });
});
