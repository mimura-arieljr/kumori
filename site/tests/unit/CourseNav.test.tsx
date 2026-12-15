import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { CourseNav } from '../../src/components/player/CourseNav';
import { parseCourse } from '../../src/lib/course';

const course = parseCourse(
  {
    sections: [
      { title: 'Foundations', icon: 'layers', lessons: [{ slug: 'first', title: 'First lesson', blurb: 'One.' }] },
      {
        title: 'Reliability',
        icon: 'shield',
        lessons: [
          { slug: 'az-failure', title: 'Surviving an Availability Zone failure', blurb: 'Two.' },
          { slug: 'more', title: 'More reliability', blurb: 'Three.' },
        ],
      },
      { title: 'Performance and cost', icon: 'gauge', lessons: [{ slug: 'caching', title: 'Caching lesson', blurb: 'Four.' }] },
    ],
  },
  [{ slug: 'az-failure', pillar: 'Reliability' }, { slug: 'caching', pillar: 'Reliability' }],
);

const draw = () => render(<CourseNav course={course} slug="az-failure" />);

describe('CourseNav', () => {
  test('ready lessons are links and the current one is marked', () => {
    draw();
    const link = screen.getByRole('link', { name: 'Surviving an Availability Zone failure' });
    expect(link).toHaveAttribute('href', '/lessons/az-failure/');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Caching lesson').closest('a')).toHaveAttribute('href', '/lessons/caching/');
    expect(screen.getByText('Caching lesson').closest('a')).not.toHaveAttribute('aria-current');
  });

  test("lessons that aren't ready are not links and say soon", () => {
    draw();
    const row = screen.getByText('More reliability').closest('.cn-item')!;
    expect(row.tagName).toBe('SPAN');
    expect(row).toHaveClass('cn-item--soon');
    expect(within(row as HTMLElement).getByText('soon')).toBeInTheDocument();
  });

  test('no lesson numbers are shown', () => {
    const { container } = draw();
    expect(container.textContent).not.toMatch(/\b[0-9]\b/);
  });

  test("only the current lesson's section starts open", () => {
    draw();
    const head = (name: string) => screen.getByRole('button', { name });
    expect(head('Reliability')).toHaveAttribute('aria-expanded', 'true');
    expect(head('Foundations')).toHaveAttribute('aria-expanded', 'false');
    expect(head('Performance and cost')).toHaveAttribute('aria-expanded', 'false');
    const body = (name: string) => document.getElementById(head(name).getAttribute('aria-controls')!)!;
    expect(body('Foundations')).toHaveAttribute('inert');
    expect(body('Reliability')).not.toHaveAttribute('inert');
  });

  test('each course name has its own icon, hidden from screen readers', () => {
    draw();
    const heads = [...document.querySelectorAll('.cn-head')];
    expect(heads.map((h) => h.querySelector('svg.cn-icon')?.getAttribute('data-icon'))).toEqual(['layers', 'shield', 'gauge']);
    for (const h of heads) expect(h.querySelector('svg.cn-icon')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('button', { name: 'Reliability' })).toBeInTheDocument();
  });

  test('a section head toggles its body', () => {
    draw();
    const head = screen.getByRole('button', { name: 'Foundations' });
    fireEvent.click(head);
    expect(head).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(head.getAttribute('aria-controls')!)).not.toHaveAttribute('inert');
    fireEvent.click(head);
    expect(head).toHaveAttribute('aria-expanded', 'false');
  });

  test('the server render has the links and no branch lines', () => {
    const html = renderToString(<CourseNav course={course} slug="az-failure" />);
    expect(html).toContain('href="/lessons/az-failure/"');
    expect(html).not.toContain('cn-lines');
  });

  test("after mount the current row's reach path is drawn", async () => {
    const { container } = draw();
    await act(async () => {});
    const reach = [...container.querySelectorAll<SVGPathElement>('.cn-reach')];
    expect(reach.length).toBeGreaterThan(0);
    const current = reach.find((p) => p.dataset.current === 'true')!;
    expect(current.style.strokeDashoffset).toBe('0');
    for (const p of reach.filter((r) => r !== current)) {
      expect(p.style.strokeDashoffset).toBe(p.style.strokeDasharray);
    }
  });
});
