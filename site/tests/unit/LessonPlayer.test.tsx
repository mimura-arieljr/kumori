import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LessonPlayer } from '../../src/components/player/LessonPlayer';
import { parseCourse } from '../../src/lib/course';
import { parseLesson } from '../../src/lib/lesson-schema';
import { progressKey } from '../../src/lib/progress';
import { SERVICE_KEYS, type Services } from '../../src/lib/services';
import { fixtureSources, rawFixture } from '../helpers';

// Fixture: main steps s1, s2; scenario kill-app with k1.
const lesson = parseLesson(rawFixture(), fixtureSources());
const course = parseCourse(
  {
    sections: [
      { title: 'Foundations', icon: 'layers', lessons: [{ slug: 'first', title: 'First lesson', blurb: 'One.' }] },
      { title: 'Reliability', icon: 'shield', lessons: [{ slug: 'valid-lesson', title: 'Sample lesson', blurb: 'Two.' }] },
      { title: 'Later', icon: 'gauge', lessons: [{ slug: 'third', title: 'Third lesson', blurb: 'Three.' }] },
    ],
  },
  [{ slug: 'valid-lesson', pillar: 'Reliability' }],
);
const services = Object.fromEntries(
  SERVICE_KEYS.map((k) => [k, { name: `${k} service`, kind: 'Kind', what: 'What it is. More.', url: 'https://docs.aws.amazon.com/x', lastChecked: '2026-12-12' }]),
) as Services;

// Opens the Break it menu and picks a scenario.
function breakIt(label: string) {
  fireEvent.click(screen.getByRole('button', { name: /^Break it/ }));
  fireEvent.click(screen.getByRole('menuitem', { name: new RegExp(label) }));
}

const renderPlayer = () => render(<LessonPlayer lesson={lesson} services={services} course={course} />);
const panel = () => within(screen.getByRole('region', { name: 'Step' }));
// The status row reads "The lesson · Step 1 of 2" or "Break it · Step 1 of 2".
const counter = (text: string) => expect(panel().getByText((_, el) => el?.classList.contains('sc-status') === true && el.textContent!.endsWith(text))).toBeInTheDocument();
const next = () => fireEvent.click(panel().getByRole('button', { name: /^(Next|Lesson complete)/ }));

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('LessonPlayer layout', () => {
  test('header shows pillar, lesson position, title, intro and a theme switch', () => {
    renderPlayer();
    expect(screen.getByText('Reliability / Lesson 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Sample lesson' })).toBeInTheDocument();
    expect(screen.getByText('A tiny lesson used by tests.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Switch to (dark|light) mode/ })).toBeInTheDocument();
  });

  test('the nav lists the course; only ready lessons are links', () => {
    renderPlayer();
    const nav = within(screen.getByRole('navigation', { name: 'Lessons' }));
    expect(nav.getByRole('link', { name: /Sample lesson/ })).toHaveAttribute('aria-current', 'page');
    expect(nav.queryByRole('link', { name: /First lesson/ })).toBeNull();
    expect(nav.getAllByText('soon')).toHaveLength(2);
    expect(nav.getByRole('link', { name: /kumori/ })).toHaveAttribute('href', '/');
  });
});

describe('LessonPlayer behaviour', () => {
  test('starts at step 1 with no saved progress', () => {
    renderPlayer();
    counter('Step 1 of 2');
  });

  test('Next and Back move through steps', () => {
    renderPlayer();
    next();
    counter('Step 2 of 2');
    fireEvent.click(panel().getByRole('button', { name: 'Back' }));
    counter('Step 1 of 2');
  });

  test('arrow keys step; modifier keys are ignored', () => {
    renderPlayer();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    counter('Step 2 of 2');
    fireEvent.keyDown(window, { key: 'ArrowLeft', metaKey: true });
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    counter('Step 2 of 2');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    counter('Step 1 of 2');
  });

  test('the last step shows the closing prompt', () => {
    renderPlayer();
    for (let i = 0; i < 4; i++) next();
    counter('Step 2 of 2');
    expect(screen.getByRole('heading', { name: 'What would you change?' })).toBeInTheDocument();
  });

  test('R replays: the request dots remount', () => {
    const { container } = renderPlayer();
    const before = container.querySelector('.packet');
    expect(before).not.toBeNull();
    fireEvent.keyDown(window, { key: 'r' });
    expect(container.querySelector('.packet')).not.toBe(before);
  });

  test('Space toggles pause, and the button label follows', () => {
    renderPlayer();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  test('Space on a focused button does not pause', () => {
    renderPlayer();
    const nextBtn = panel().getByRole('button', { name: /^Next/ });
    nextBtn.focus();
    fireEvent.keyDown(nextBtn, { key: ' ' });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  test('clicking a node opens its dialog; keys are ignored while open; Esc closes and refocuses the node', () => {
    const { container } = renderPlayer();
    const node = container.querySelector<SVGGElement>('[data-node="app1"]')!;
    node.focus();
    fireEvent.click(node);
    const dialog = screen.getByRole('dialog', { name: 'App 1' });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: ' ' });
    counter('Step 1 of 2');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(node).toHaveFocus();
  });

  test('hovering or focusing a part shows its tooltip; leaving hides it', () => {
    const { container } = renderPlayer();
    const node = container.querySelector('[data-node="lb"]')!;
    fireEvent.pointerEnter(node, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip')).toHaveTextContent('alb service');
    fireEvent.pointerLeave(node, { pointerType: 'mouse' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.focus(node);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    fireEvent.blur(node);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  test('the Break it menu enters a scenario and stays during it; exiting returns to the same step', () => {
    renderPlayer();
    next();
    breakIt('Kill App 1');
    expect(panel().getByText('Kill App 1')).toHaveClass('sc-eyebrow');
    expect(panel().getByText('Break it · Step 1 of 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Break it/ })).toBeInTheDocument();
    counter('Step 1 of 1');
    fireEvent.click(screen.getByRole('button', { name: 'Rejoin main story' }));
    counter('Step 2 of 2');
    expect(panel().getByText('The lesson · Step 2 of 2')).toBeInTheDocument();
  });

  test('the timeline jumps to a step, also from inside a scenario', () => {
    renderPlayer();
    const timeline = () => within(screen.getByRole('navigation', { name: 'Lesson steps' }));
    fireEvent.click(timeline().getByRole('button', { name: /Zone A fails/ }));
    counter('Step 2 of 2');
    breakIt('Kill App 1');
    fireEvent.click(timeline().getByRole('button', { name: /Normal traffic/ }));
    counter('Step 1 of 2');
    expect(screen.queryByText('Break it: Kill App 1')).toBeNull();
  });

  test('restores saved progress after mount and saves as the user moves', () => {
    window.localStorage.setItem(progressKey(lesson.slug), JSON.stringify({ v: 1, track: 'main', stepId: 's2' }));
    renderPlayer();
    counter('Step 2 of 2');
    fireEvent.click(panel().getByRole('button', { name: 'Back' }));
    expect(JSON.parse(window.localStorage.getItem(progressKey(lesson.slug))!).stepId).toBe('s1');
  });

  test('works when storage throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    renderPlayer();
    act(() => next());
    counter('Step 2 of 2');
    vi.restoreAllMocks();
  });

  test('Replay and Pause are icon buttons in the toolbar, after the line key', () => {
    const { container } = renderPlayer();
    const end = container.querySelector('.toolbar .toolbar-end')!;
    expect(end.querySelectorAll('.icon-btn')).toHaveLength(2);
    expect(within(end as HTMLElement).getByRole('button', { name: 'Replay' })).toBeInTheDocument();
    expect(within(end as HTMLElement).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    const legend = container.querySelector('.toolbar .legend')!;
    expect(legend.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('reduced motion: no Pause or Play button', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    renderPlayer();
    expect(screen.getByRole('button', { name: 'Replay' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
  });

  test('reduced motion: a static diagram with no request dots', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const { container } = renderPlayer();
    expect(container.querySelector('.diagram')).toHaveClass('diagram--static');
    expect(container.querySelectorAll('.packet')).toHaveLength(0);
  });
});

describe('LessonPlayer focus and announcements', () => {
  test('entering or leaving a scenario moves focus to the step heading', () => {
    renderPlayer();
    fireEvent.click(screen.getByRole('button', { name: /^Break it/ }));
    const kill = screen.getByRole('menuitem', { name: /Kill App 1/ });
    kill.focus();
    fireEvent.click(kill);
    expect(screen.getByRole('heading', { level: 2, name: 'Fix it: App 1 dies' })).toHaveFocus();
    const back = screen.getByRole('button', { name: 'Rejoin main story' });
    back.focus();
    fireEvent.click(back);
    expect(screen.getByRole('heading', { level: 2, name: 'Normal traffic' })).toHaveFocus();
  });

  test('the live region stays the same element across steps', () => {
    const { container } = renderPlayer();
    const live = container.querySelector('[aria-live]');
    next();
    expect(container.querySelector('[aria-live]')).toBe(live);
    expect(live).toHaveTextContent('Zone A fails');
  });
});

describe('LessonPlayer cards', () => {
  test('the header, diagram box, toolbar and timeline sit inside one main card', () => {
    const { container } = renderPlayer();
    const main = container.querySelector('.lesson-main')!;
    expect(main).toHaveClass('card');
    const parts = [main.querySelector('h1'), main.querySelector('.stage-box'), main.querySelector('.toolbar'), main.querySelector('nav[aria-label="Lesson steps"]')];
    parts.forEach((p) => expect(p).not.toBeNull());
    for (let i = 1; i < parts.length; i++) {
      expect(parts[i - 1]!.compareDocumentPosition(parts[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});

describe('LessonPlayer with the Break it menu open', () => {
  test('keys do nothing while the Break it menu is open', () => {
    const { container } = renderPlayer();
    const status = container.querySelector('.status-line');
    fireEvent.click(screen.getByRole('button', { name: /^Break it/ }));
    const item = screen.getAllByRole('menuitem')[0];
    fireEvent.keyDown(item, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'r' });
    fireEvent.keyDown(window, { key: ' ' });
    counter('Step 1 of 2');
    expect(container.querySelector('.status-line')).toBe(status);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });
});

describe('LessonPlayer on a phone', () => {
  const phoneMedia = () =>
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('767'), media: q, addEventListener() {}, removeEventListener() {} }));
  const zoomIn = () => fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  const viewBox = (c: HTMLElement) => c.querySelector('.diagram svg')!.getAttribute('viewBox');

  test('badges are dots until zoomed in', () => {
    phoneMedia();
    const { container } = renderPlayer();
    next();
    expect(container.querySelector('[data-badge="app1"]')).toHaveClass('badge--dot');
    zoomIn();
    zoomIn();
    expect(container.querySelector('[data-badge="app1"]')).not.toHaveClass('badge--dot');
    expect(container.querySelector('[data-badge="app1"]')).toHaveTextContent('unreachable');
  });

  test('zoom resets on Replay and on entering a scenario, but not on Next', () => {
    phoneMedia();
    const { container } = renderPlayer();
    zoomIn();
    const zoomed = viewBox(container);
    expect(zoomed).not.toBe('0 0 960 540');
    next();
    expect(viewBox(container)).toBe(zoomed);
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(viewBox(container)).toBe('0 0 960 540');
    zoomIn();
    fireEvent.click(screen.getByRole('button', { name: /^Break it/ }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Break it' })).getByRole('button', { name: /Kill App 1/ }));
    expect(viewBox(container)).toBe('0 0 960 540');
  });

  test('no zoom buttons on desktop', () => {
    renderPlayer();
    expect(screen.queryByRole('button', { name: 'Zoom in' })).toBeNull();
  });

  test('the Sources rail follows the current step, also inside a scenario', () => {
    renderPlayer();
    const rail = () => within(screen.getByRole('region', { name: 'Sources' }));
    const current = () => rail().getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'step');
    expect(current().map((li) => li.querySelector('.rail-title')?.firstChild?.textContent)).toEqual(['Normal traffic']);
    next();
    expect(current().map((li) => li.querySelector('.rail-title')?.firstChild?.textContent)).toEqual(['Zone A fails']);
    breakIt('Kill App 1');
    expect(current().map((li) => li.querySelector('.rail-title')?.firstChild?.textContent)).toEqual(['Fix it: App 1 dies']);
  });

  test("the panel's jump link points at the current step's rail block, also in a scenario", () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].sourceRefs = ['src-a', 'src-wa'];
    render(<LessonPlayer lesson={parseLesson(raw, fixtureSources())} services={services} course={course} />);
    next();
    expect(panel().getByRole('link', { name: /Sources for this step/ })).toHaveAttribute('href', '#sources-main-s2');
    breakIt('Kill App 1');
    expect(panel().getByRole('link', { name: /Sources for this step/ })).toHaveAttribute('href', '#sources-kill-app-k1');
  });

  test('the Sources accordion opens the scenario being played', () => {
    renderPlayer();
    const row = () => screen.getByRole('button', { name: /Kill App 1.*1 step/ });
    fireEvent.click(row());
    expect(row()).toHaveAttribute('aria-expanded', 'false');
    breakIt('Kill App 1');
    expect(row()).toHaveAttribute('aria-expanded', 'true');
    // Closed again, then the same scenario picked again: it opens.
    fireEvent.click(row());
    breakIt('Kill App 1');
    expect(row()).toHaveAttribute('aria-expanded', 'true');
  });

  test("the jump link reopens a closed scenario so its target exists", () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].sourceRefs = ['src-a', 'src-wa'];
    render(<LessonPlayer lesson={parseLesson(raw, fixtureSources())} services={services} course={course} />);
    breakIt('Kill App 1');
    fireEvent.click(screen.getByRole('button', { name: /Kill App 1.*1 step/ }));
    expect(document.getElementById('sources-kill-app-k1')).toBeNull();
    fireEvent.click(panel().getByRole('link', { name: /Sources for this step/ }));
    expect(document.getElementById('sources-kill-app-k1')).toHaveTextContent('App 1 dies');
  });
});

describe('LessonPlayer sources jump', () => {
  class NoopIO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  // Earlier jumps leave a #sources- hash, which reads as a deep link.
  beforeEach(() => window.history.replaceState(null, '', window.location.pathname));
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', window.location.pathname);
  });

  test('the jump link prevents the instant jump and reveals the sources', () => {
    vi.stubGlobal('IntersectionObserver', NoopIO);
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPlayer();
    next();
    expect(document.querySelectorAll('.rail-step[data-revealed]')).toHaveLength(0);
    const link = panel().getByRole('link', { name: /Sources for this step/ });
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(scroll.mock.contexts[0]).toBe(document.getElementById('sources-main-s2'));
    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    for (const el of document.querySelectorAll('.rail-step')) expect(el).toHaveAttribute('data-revealed');
    expect(window.location.hash).toBe('#sources-main-s2');
  });

  test('reduced motion: the jump is instant', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    renderPlayer();
    next();
    fireEvent.click(panel().getByRole('link', { name: /Sources for this step/ }));
    expect(scroll).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
  });
});


describe('LessonPlayer on a part of a system', () => {
  const partLesson = (() => {
    const raw = rawFixture();
    raw.slug = 'ts-1';
    delete raw.pillar;
    return parseLesson(raw, fixtureSources());
  })();
  const partCourse = (nextReady: boolean) =>
    parseCourse(
      {
        sections: [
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
      nextReady ? [{ slug: 'ts-1' }, { slug: 'ts-2' }] : [{ slug: 'ts-1' }],
    );
  const renderPart = (nextReady: boolean) =>
    render(<LessonPlayer lesson={partLesson} services={services} course={partCourse(nextReady)} />);

  test('shows the system crumb on a part', () => {
    renderPart(true);
    expect(screen.getByText('Real-world systems / Ticket selling / Part 1 of 3')).toBeInTheDocument();
  });

  test('links the next part on the last main step when it is ready', () => {
    renderPart(true);
    expect(panel().queryByRole('link', { name: /Next: Part 2/ })).toBeNull();
    next();
    counter('Step 2 of 2');
    expect(panel().getByRole('link', { name: 'Next: Part 2, v1 design' })).toHaveAttribute('href', '/lessons/ts-2/');
  });

  test('shows no next link when the next part is not ready', () => {
    renderPart(false);
    next();
    counter('Step 2 of 2');
    expect(panel().queryByRole('link', { name: /Next: Part 2/ })).toBeNull();
  });
});

describe('LessonPlayer legend', () => {
  const legendText = (container: HTMLElement) => container.querySelector('.toolbar .legend')!.textContent;

  test('lists the line kinds the diagram uses', () => {
    const { container } = renderPlayer();
    expect(legendText(container)).toBe('RequestsDatabase copyIdle path');
  });

  test('is empty when the diagram has no lines', () => {
    const raw = rawFixture();
    raw.diagram.edges = [];
    raw.steps.forEach((s: { highlight?: string[] }) => delete s.highlight);
    raw.scenarios.forEach((sc: { steps: { highlight?: string[] }[] }) => sc.steps.forEach((s) => delete s.highlight));
    const bare = parseLesson(raw, fixtureSources());
    const { container } = render(<LessonPlayer lesson={bare} services={services} course={course} />);
    expect(legendText(container)).toBe('');
  });
});
