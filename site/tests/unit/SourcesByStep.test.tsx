import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { Services } from '../../src/lib/services';
import { SourcesByStep } from '../../src/components/player/SourcesByStep';
import { parseLesson } from '../../src/lib/lesson-schema';
import { sourceRail } from '../../src/lib/source-rail';
import { loadServices } from '../../src/lib/services';
import { resolve } from 'node:path';
import { fixtureSources, rawFixture } from '../helpers';

// Fixture: s1 has no sources, s2 cites src-a; kill-app (k1) cites src-b, src-a, src-wa; fail-db (d1) cites src-b, src-wa.
// Sources are listed in order of first use: src-a 01, src-b 02, src-wa 03.
function lesson() {
  const raw = rawFixture();
  const sources = fixtureSources();
  sources['src-b'] = { guide: "Amazon Builders' Library", title: 'Source B', url: 'https://aws.amazon.com/b' };
  raw.scenarios[0].steps[0].sourceRefs = ['src-b', 'src-a', 'src-wa'];
  raw.scenarios.push({
    id: 'fail-db',
    label: 'Fail the database',
    steps: [
      {
        ...raw.scenarios[0].steps[0],
        id: 'd1',
        title: 'Fix it: Primary fails',
        sourceRefs: ['src-b', 'src-wa'],
        fix: { detect: { text: 'D.', source: 'src-wa' }, recover: { text: 'R.', source: 'src-wa' }, prevent: { text: 'P.', source: 'src-wa' } },
      },
    ],
  });
  return parseLesson(raw, sources);
}

let services: Services;
beforeAll(async () => {
  services = await loadServices(resolve(process.cwd(), 'src/content/services.yaml'));
});

function Harness({ stepIndex, initial, revealAll }: { stepIndex: number; initial: string | null; revealAll?: boolean }) {
  const [open, setOpen] = useState<string | null>(initial);
  return (
    <SourcesByStep groups={sourceRail(lesson(), { kind: 'main' }, stepIndex)} services={services} open={open} onOpenChange={setOpen} revealAll={revealAll} />
  );
}

function renderRail(stepIndex = 1, initial: string | null = 'kill-app') {
  render(<Harness stepIndex={stepIndex} initial={initial} />);
  return within(screen.getByRole('region', { name: 'Sources' }));
}

const toggle = (name: RegExp) => screen.getByRole('button', { name });

describe('SourcesByStep', () => {
  test('header: the Sources title and one line, no count or date', () => {
    const r = renderRail();
    expect(r.getByRole('heading', { level: 2, name: 'Sources' })).toBeInTheDocument();
    expect(r.getByText('AWS references. Each step lists the pages it relies on.')).toBeInTheDocument();
  });

  test('two lanes: the lesson rail, and a Break it panel with one row per scenario', () => {
    const r = renderRail();
    expect(r.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['The lesson', 'Break it']);
    const lessonTitles = r.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    expect(lessonTitles).toEqual(['Normal traffic0 sources', 'Zone A fails1 source', expect.stringMatching(/^Kill App 1/), expect.stringMatching(/^Fail the database/)]);
    expect(screen.getByRole('complementary', { name: 'Break it' })).toBeInTheDocument();
  });

  test('a scenario row shows its source numbers, sorted and unique, and its step count', () => {
    renderRail();
    const row = toggle(/Kill App 1/);
    expect([...row.querySelectorAll('.chip')].map((c) => c.textContent)).toEqual(['01', '02', '03']);
    expect(row).toHaveTextContent('1 step');
  });

  test('one scenario open at a time; the open one closes on click', () => {
    renderRail();
    expect(toggle(/Kill App 1/)).toHaveAttribute('aria-expanded', 'true');
    expect(toggle(/Fail the database/)).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('sources-kill-app-k1')).toHaveTextContent('App 1 dies');
    expect(document.getElementById('sources-fail-db-d1')).toBeNull();

    fireEvent.click(toggle(/Fail the database/));
    expect(toggle(/Kill App 1/)).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('sources-kill-app-k1')).toBeNull();
    expect(document.getElementById('sources-fail-db-d1')).toHaveTextContent('Primary fails');

    fireEvent.click(toggle(/Fail the database/));
    expect(screen.queryAllByRole('button', { expanded: true })).toHaveLength(0);
  });

  test('a row controls its panel, a region named after the scenario', () => {
    renderRail();
    const row = toggle(/Kill App 1/);
    const panel = document.getElementById(row.getAttribute('aria-controls')!)!;
    expect(panel).toHaveAttribute('role', 'region');
    expect(panel).toHaveAccessibleName('Kill App 1');
    expect(document.getElementById(toggle(/Fail the database/).getAttribute('aria-controls')!)).not.toBeVisible();
  });

  test('each lesson step block has the id jump links point to', () => {
    renderRail();
    expect(document.getElementById('sources-main-s2')).toHaveTextContent('Zone A fails');
  });

  test('a step with no sources shows the empty state', () => {
    const r = renderRail();
    expect(r.getAllByText('No AWS pages cited for this step.')).toHaveLength(1);
    expect(r.getByText('0 sources')).toBeInTheDocument();
  });

  test('links open the AWS page in a new tab, safely, and say so', () => {
    const r = renderRail();
    const links = r.getAllByRole('link');
    expect(links).toHaveLength(4);
    for (const a of links) {
      expect(a).toHaveAttribute('target', '_blank');
      expect(a).toHaveAttribute('rel', 'noopener noreferrer');
      expect(a).toHaveTextContent('(opens AWS docs in a new tab)');
    }
    expect(links[0]).toHaveAttribute('href', 'https://docs.aws.amazon.com/example');
  });

  test('a source keeps the same number wherever it repeats', () => {
    const r = renderRail();
    const refFor = (title: string) =>
      r.getAllByRole('link', { name: new RegExp(title) }).map((a) => a.querySelector('.src-ref')?.textContent);
    expect(refFor('Source A')).toEqual(['01', '01']);
    expect(refFor('Source B')).toEqual(['02']);
  });

  test('the dot color follows the service category; no service means guidance', () => {
    const r = renderRail();
    expect(r.getAllByRole('link', { name: /Source A/ })[0]).toHaveAttribute('data-cat', 'database');
    expect(r.getByRole('link', { name: /Source B/ })).toHaveAttribute('data-cat', 'guidance');
  });

  test('only the current step is marked current', () => {
    const r = renderRail(1);
    const current = r.getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'step');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Zone A fails');
  });
});

// Records observers so a test can say "this element reached the screen".
class FakeIO {
  static all: FakeIO[] = [];
  observed = new Set<Element>();
  unobserve = vi.fn((el: Element) => this.observed.delete(el));
  constructor(private cb: (entries: { target: Element; isIntersecting: boolean }[]) => void) {
    FakeIO.all.push(this);
  }
  observe(el: Element) {
    this.observed.add(el);
  }
  disconnect() {
    this.observed.clear();
  }
  static trigger(el: Element) {
    for (const io of FakeIO.all) if (io.observed.has(el)) io.cb([{ target: el, isIntersecting: true }]);
  }
}

describe('SourcesByStep scroll reveal', () => {
  const section = () => document.querySelector('.lesson-sources')!;
  const steps = () => [...document.querySelectorAll('.rail-step')];
  const withIO = () => {
    FakeIO.all = [];
    vi.stubGlobal('IntersectionObserver', FakeIO);
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', window.location.pathname);
  });

  test('server render shows every card (no reveal-ready)', () => {
    withIO();
    const html = renderToString(<Harness stepIndex={1} initial="kill-app" />);
    expect(html).not.toContain('reveal-ready');
  });

  test('with motion allowed, the section is reveal-ready and steps start unrevealed', () => {
    withIO();
    renderRail();
    expect(section()).toHaveClass('reveal-ready');
    expect(document.querySelectorAll('.rail-step[data-revealed]')).toHaveLength(0);
  });

  test('a step reveals when it reaches the screen, once', () => {
    withIO();
    renderRail();
    const first = steps()[0];
    FakeIO.trigger(first);
    // "scroll": this one animates in.
    expect(first).toHaveAttribute('data-revealed', 'scroll');
    expect(FakeIO.all.some((io) => io.unobserve.mock.calls.some(([el]) => el === first))).toBe(true);
  });

  test('the heading, the lesson label and the Break it card reveal like steps', () => {
    withIO();
    renderRail();
    const parts = ['.sources-head', '.lane-lesson > .eyebrow', '.lane-break'].map((q) => document.querySelector(q)!);
    for (const el of parts) {
      expect(el).not.toHaveAttribute('data-revealed');
      FakeIO.trigger(el);
      expect(el).toHaveAttribute('data-revealed', 'scroll');
    }
  });

  test('revealAll also shows the heading and the Break it card', () => {
    withIO();
    const { rerender } = render(<Harness stepIndex={1} initial="kill-app" />);
    rerender(<Harness stepIndex={1} initial="kill-app" revealAll />);
    for (const q of ['.sources-head', '.lane-lesson > .eyebrow', '.lane-break']) expect(document.querySelector(q)).toHaveAttribute('data-revealed', 'now');
  });

  test('Break it rows get a stagger index', () => {
    withIO();
    renderRail();
    const rows = [...document.querySelectorAll<HTMLElement>('.lane-break .scenario')];
    expect(rows.length).toBeGreaterThan(1);
    // Its own name: --i would be inherited by the steps inside an open scenario.
    rows.forEach((r, i) => {
      expect(r.style.getPropertyValue('--row')).toBe(String(Math.min(i, 6)));
      expect(r.style.getPropertyValue('--i')).toBe('');
    });
  });

  test('revealAll reveals every step', () => {
    withIO();
    const { rerender } = render(<Harness stepIndex={1} initial="kill-app" />);
    rerender(<Harness stepIndex={1} initial="kill-app" revealAll />);
    expect(steps().length).toBeGreaterThan(0);
    for (const el of steps()) expect(el).toHaveAttribute('data-revealed', 'now');
  });

  test('a step already on screen at mount is shown at once', () => {
    withIO();
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.id === 'sources-main-s1' ? ({ top: 100, bottom: 150, height: 50 } as DOMRect) : real.call(this);
    });
    renderRail();
    // "now": shown as is, with no animation.
    expect(document.getElementById('sources-main-s1')).toHaveAttribute('data-revealed', 'now');
    expect(document.getElementById('sources-main-s2')).not.toHaveAttribute('data-revealed');
    vi.restoreAllMocks();
  });

  test('revealAll marks the section so nothing animates on arrival', () => {
    withIO();
    const { rerender } = render(<Harness stepIndex={1} initial="kill-app" />);
    expect(section()).not.toHaveClass('reveal-all');
    rerender(<Harness stepIndex={1} initial="kill-app" revealAll />);
    expect(section()).toHaveClass('reveal-all');
  });

  test('a #sources- deep link reveals every step at mount', () => {
    withIO();
    window.history.replaceState(null, '', '#sources-main-s2');
    renderRail();
    for (const el of steps()) expect(el).toHaveAttribute('data-revealed');
  });

  test('reduced motion or no IntersectionObserver: nothing is hidden', () => {
    withIO();
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const first = render(<Harness stepIndex={1} initial="kill-app" />);
    expect(section()).not.toHaveClass('reveal-ready');
    first.unmount();
    vi.unstubAllGlobals();
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<Harness stepIndex={1} initial="kill-app" />);
    expect(section()).not.toHaveClass('reveal-ready');
  });

  test('steps of a newly opened scenario are observed too', async () => {
    withIO();
    renderRail(1, null);
    fireEvent.click(toggle(/Fail the database/));
    await new Promise((r) => setTimeout(r, 0));
    const d1 = document.getElementById('sources-fail-db-d1')!;
    FakeIO.trigger(d1);
    expect(d1).toHaveAttribute('data-revealed');
  });

  test('cards carry their stagger index, capped at 6', () => {
    renderRail();
    const cards = document.querySelectorAll<HTMLLIElement>('#sources-kill-app-k1 .src-cards > li');
    expect(cards).toHaveLength(3);
    expect(cards[1].style.getPropertyValue('--i')).toBe('1');
  });

  test('each step can take focus from script, not from Tab', () => {
    renderRail();
    for (const el of steps()) expect(el).toHaveAttribute('tabindex', '-1');
  });
});

