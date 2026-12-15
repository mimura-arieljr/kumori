import { render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { beforeEach, describe, expect, test } from 'vitest';
import { ContinueButton } from '../../src/components/home/ContinueButton';
import { CourseRoute } from '../../src/components/home/CourseRoute';
import { parseCourse } from '../../src/lib/course';
import { parseLesson } from '../../src/lib/lesson-schema';
import { progressKey } from '../../src/lib/progress';
import { fixtureSources, rawFixture } from '../helpers';

const read = (p: string) => parse(readFileSync(resolve(process.cwd(), p), 'utf8'));
const az = parseLesson(read('src/content/lessons/az-failure.yaml'), read('src/content/sources.yaml'));
const course = parseCourse(read('src/content/course.yaml'), [{ slug: 'az-failure', pillar: 'Reliability' }]);
const saveStep4 = () =>
  localStorage.setItem(progressKey('az-failure'), JSON.stringify({ v: 1, track: 'main', stepId: 'zone-a-down', savedAt: 1 }));

beforeEach(() => localStorage.clear());

describe('CourseRoute', () => {
  test('shows each section and numbers the stops across them', () => {
    const { container } = render(<CourseRoute course={course} lessons={[az]} />);
    for (const t of ['Foundations', 'Reliability', 'Performance and cost', 'Real-world systems']) {
      expect(screen.getByRole('heading', { level: 2, name: t })).toBeInTheDocument();
    }
    expect([...container.querySelectorAll('.stop')].map((s) => s.getAttribute('data-n'))).toEqual(['1', '2', '3', '4']);
  });

  test('only the ready lesson is a link, with its pills', () => {
    render(<CourseRoute course={course} lessons={[az]} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/lessons/az-failure/');
    const card = within(links[0]);
    expect(card.getByText('Ready')).toBeInTheDocument();
    expect(card.getByText('7 steps')).toBeInTheDocument();
    expect(card.getByText('3 break-it scenarios')).toBeInTheDocument();
    expect(screen.getAllByText('Coming soon')).toHaveLength(3);
  });

  test('the ready stop shows a static diagram at the cover step; coming-soon stops do not', () => {
    const { container } = render(<CourseRoute course={course} lessons={[az]} />);
    const ready = container.querySelector('.stop.ready')!;
    expect(ready.querySelector('.diagram')).toHaveClass('diagram--static');
    expect(ready.querySelector('svg')).toHaveAttribute('aria-label', 'Zone A goes dark');
    expect(ready.querySelectorAll('.packet, [tabindex]')).toHaveLength(0);
    for (const soon of container.querySelectorAll('.stop.soon')) expect(soon.querySelector('[data-node]')).toBeNull();
  });

  test('saved progress marks the stop and shows the step', () => {
    saveStep4();
    const { container } = render(<CourseRoute course={course} lessons={[az]} />);
    expect(screen.getByText('You are on step 4 of 7')).toBeInTheDocument();
    expect(container.querySelector('.stop.ready')).toHaveClass('here');
  });

  test('without progress nothing is marked', () => {
    const { container } = render(<CourseRoute course={course} lessons={[az]} />);
    expect(screen.queryByText(/You are on step/)).toBeNull();
    expect(container.querySelector('.here')).toBeNull();
  });
});

describe('ContinueButton', () => {
  const first = { slug: 'az-failure', title: 'Surviving an Availability Zone failure' };

  test('starts the first ready lesson when nothing is saved', () => {
    render(<ContinueButton lessons={[az]} firstReady={first} />);
    const link = screen.getByRole('link');
    expect(link).toHaveTextContent('Start: Surviving an Availability Zone failure');
    expect(link).toHaveAttribute('href', '/lessons/az-failure/');
  });

  test('continues the saved lesson at its step', () => {
    saveStep4();
    render(<ContinueButton lessons={[az]} firstReady={first} />);
    expect(screen.getByRole('link')).toHaveTextContent('Continue: Surviving an Availability Zone failure, step 4 of 7');
  });
});

describe('CourseRoute with a system', () => {
  const part = (() => {
    const raw = rawFixture();
    raw.slug = 'ts-2';
    delete raw.pillar;
    return parseLesson(raw, fixtureSources());
  })();
  const systemCourse = (ready: { slug: string; pillar?: string }[]) =>
    parseCourse(
      {
        sections: [
          { title: 'Reliability', icon: 'shield', lessons: [{ slug: 'az-failure', title: 'AZ', blurb: 'AZ.' }] },
          {
            title: 'Real-world systems',
            icon: 'blocks',
            systems: [
              {
                slug: 'ts',
                title: 'Ticket selling',
                blurb: 'TS.',
                parts: [
                  { slug: 'ts-1', title: 'Requirements and estimates', blurb: 'P1.' },
                  { slug: 'ts-2', title: 'v1 design', blurb: 'P2.' },
                  { slug: 'ts-3', title: 'Scale it', blurb: 'P3.' },
                ],
              },
            ],
          },
        ],
      },
      ready,
    );

  test('shows a system as one card linking to its first ready part', () => {
    const course = systemCourse([{ slug: 'az-failure', pillar: 'Reliability' }, { slug: 'ts-2' }]);
    render(<CourseRoute course={course} lessons={[az, part]} />);
    const card = screen.getByRole('link', { name: /Ticket selling/ });
    expect(card).toHaveAttribute('href', '/lessons/ts-2/');
    expect(card).toHaveAttribute('data-n', '2');
    expect(within(card).getByText('1 of 3 parts ready')).toBeInTheDocument();
  });

  test('shows a system with no ready part as coming soon', () => {
    const course = systemCourse([{ slug: 'az-failure', pillar: 'Reliability' }]);
    const { container } = render(<CourseRoute course={course} lessons={[az]} />);
    expect(screen.queryByRole('link', { name: /Ticket selling/ })).toBeNull();
    const card = container.querySelector('.stop[data-n="2"]') as HTMLElement;
    expect(within(card).getByText('Ticket selling')).toBeInTheDocument();
    expect(within(card).getByText('Coming soon')).toBeInTheDocument();
  });

  test('marks the system card here when a part has the latest progress', () => {
    saveStep4();
    localStorage.setItem(progressKey('ts-2'), JSON.stringify({ v: 1, track: 'main', stepId: 's1', savedAt: 2 }));
    const course = systemCourse([{ slug: 'az-failure', pillar: 'Reliability' }, { slug: 'ts-2' }]);
    render(<CourseRoute course={course} lessons={[az, part]} />);
    expect(screen.getByRole('link', { name: /Ticket selling/ })).toHaveClass('here');
  });
});

