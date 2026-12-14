import { render, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { SourcesByStep } from '../../src/components/player/SourcesByStep';
import { parseLesson } from '../../src/lib/lesson-schema';
import { sourceRail } from '../../src/lib/source-rail';
import { rawFixture } from '../helpers';

// Fixture: s1 has no sources, s2 cites src-a; scenario kill-app (k1) cites src-b.
function lesson() {
  const raw = rawFixture();
  raw.sources.push({ id: 'src-b', guide: "Amazon Builders' Library", title: 'Source B', url: 'https://aws.amazon.com/b' });
  raw.scenarios[0].steps[0].sourceRefs = ['src-b', 'src-a'];
  return parseLesson(raw);
}

function renderRail(stepIndex = 1) {
  const l = lesson();
  render(<SourcesByStep groups={sourceRail(l, { kind: 'main' }, stepIndex)} />);
  return within(screen.getByRole('region', { name: 'Sources' }));
}

describe('SourcesByStep', () => {
  test('header: the Sources title and one line, no count or date', () => {
    const r = renderRail();
    expect(r.getByRole('heading', { level: 2, name: 'Sources' })).toBeInTheDocument();
    expect(r.getByText('AWS references. Each step lists the pages it relies on.')).toBeInTheDocument();
  });

  test('each step block has the id jump links point to', () => {
    renderRail();
    expect(document.getElementById('sources-main-s2')).toHaveTextContent('Zone A fails');
    expect(document.getElementById('sources-kill-app-k1')).toHaveTextContent('App 1 dies');
  });

  test('groups: the lesson steps, then each Break it scenario', () => {
    const r = renderRail();
    expect(r.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['The lesson', 'Break it Kill App 1']);
    expect(r.getAllByRole('heading', { level: 4 }).map((h) => h.firstChild?.textContent)).toEqual([
      'Normal traffic',
      'Zone A fails',
      'App 1 dies',
    ]);
  });

  test('a step with no sources shows the empty state', () => {
    const r = renderRail();
    expect(r.getAllByText('No AWS pages cited for this step.')).toHaveLength(1);
    expect(r.getByText('0 sources')).toBeInTheDocument();
  });

  test('links open the AWS page in a new tab, safely, and say so', () => {
    const r = renderRail();
    const links = r.getAllByRole('link');
    expect(links).toHaveLength(3);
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
