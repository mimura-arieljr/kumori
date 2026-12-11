import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LessonPlayer } from '../../src/components/player/LessonPlayer';
import { parseLesson } from '../../src/lib/lesson-schema';
import { progressKey } from '../../src/lib/progress';
import { rawFixture } from '../helpers';

// Fixture: main steps s1, s2; scenario kill-app with k1.
const lesson = parseLesson(rawFixture());
const next = () => fireEvent.click(screen.getByRole('button', { name: /^(Next|Lesson complete)/ }));
const counter = (text: string) => expect(screen.getByText(text)).toBeInTheDocument();

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('LessonPlayer', () => {
  test('starts at step 1 with no saved progress', () => {
    render(<LessonPlayer lesson={lesson} />);
    counter('Step 1 of 2');
  });

  test('Next and Back buttons move through steps', () => {
    render(<LessonPlayer lesson={lesson} />);
    next();
    counter('Step 2 of 2');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    counter('Step 1 of 2');
  });

  test('ArrowRight moves next; Meta+ArrowLeft and Alt+ArrowLeft do nothing', () => {
    render(<LessonPlayer lesson={lesson} />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    counter('Step 2 of 2');
    fireEvent.keyDown(window, { key: 'ArrowLeft', metaKey: true });
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    counter('Step 2 of 2');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    counter('Step 1 of 2');
  });

  test('clicking Next many times past the end shows the last step and the closing prompt', () => {
    render(<LessonPlayer lesson={lesson} />);
    for (let i = 0; i < 6; i++) next();
    counter('Step 2 of 2');
    expect(screen.getByRole('heading', { name: 'What would you change?' })).toBeInTheDocument();
  });

  test('entering a scenario then Back to the main story returns to the same main step', () => {
    render(<LessonPlayer lesson={lesson} />);
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Kill App 1' }));
    expect(screen.getByText('Break it: Kill App 1')).toBeInTheDocument();
    counter('Step 1 of 1');
    fireEvent.click(screen.getByRole('button', { name: 'Back to the main story' }));
    counter('Step 2 of 2');
  });

  test('restores saved progress after mount', () => {
    window.localStorage.setItem(progressKey(lesson.slug), JSON.stringify({ v: 1, track: 'main', stepId: 's2' }));
    render(<LessonPlayer lesson={lesson} />);
    counter('Step 2 of 2');
  });

  test('saves progress as the user moves', () => {
    render(<LessonPlayer lesson={lesson} />);
    next();
    expect(JSON.parse(window.localStorage.getItem(progressKey(lesson.slug))!).stepId).toBe('s2');
  });

  test('uses a static diagram when reduced motion is requested', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    const { container } = render(<LessonPlayer lesson={lesson} />);
    expect(container.querySelector('.diagram')).toHaveClass('diagram--static');
  });
});
