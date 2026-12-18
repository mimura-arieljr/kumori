import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { StepCard } from '../../src/components/player/StepCard';
import { parseLesson, type Step } from '../../src/lib/lesson-schema';
import { fixtureSources, rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture(), fixtureSources());
const [s1, s2] = lesson.steps;
const k1 = lesson.scenarios[0].steps[0];

type Props = ComponentProps<typeof StepCard>;

function panel(over: Partial<Props> = {}) {
  const props: Props = {
    variant: 'main',
    step: s2,
    stepIndex: 1,
    stepCount: 7,
    sectionLabel: 'Failure',
    sources: lesson.sources,
    sourcesAnchor: 'sources-main-s2',
    nextTitle: 'Zone B carries everything',
    closing: null,
    pillar: 'Reliability',
    nextPart: null,
    canBack: true,
    canNext: true,
    onBack: vi.fn(),
    onNext: vi.fn(),
    onRejoin: vi.fn(),
    ...over,
  };
  const view = render(<StepCard {...props} />);
  return { ...props, rerender: (more: Partial<Props>) => view.rerender(<StepCard {...props} {...more} />) };
}

const card = () => document.querySelector<HTMLElement>('.step-card')!;

describe('StepCard: main variant', () => {
  test('status row names the lesson and the step; no Rejoin link', () => {
    panel();
    expect(card().querySelector('.sc-status')).toHaveTextContent('The lesson · Step 2 of 7');
    expect(card().dataset.variant).toBe('main');
    expect(screen.queryByRole('button', { name: /Rejoin main story/ })).toBeNull();
  });

  test('track: one node per step, done and current filled, hidden from screen readers', () => {
    panel();
    const svg = card().querySelector('svg.sc-track')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('height', '28');
    expect(svg).not.toHaveAttribute('viewBox');
    expect(svg.querySelectorAll('.sc-node')).toHaveLength(7);
    expect(svg.querySelectorAll('.sc-node[data-filled]')).toHaveLength(2);
    expect(svg.querySelector('.sc-dotted')).toBeNull();
  });

  test('eyebrow, title and body; the old tag pill is gone', () => {
    panel();
    expect(card().querySelector('.sc-eyebrow')).toHaveTextContent('Failure');
    expect(screen.getByRole('heading', { level: 2, name: 'Zone A fails' })).toBeInTheDocument();
    expect(screen.getByText('Only App 2 gets traffic.')).toBeInTheDocument();
    expect(card().querySelector('.tag')).toBeNull();
  });

  test('no eyebrow when there is no section label', () => {
    panel({ sectionLabel: null });
    expect(card().querySelector('.sc-eyebrow')).toBeNull();
  });

  test('key idea: label, statement and its emphasised phrase; no counter for a single idea', () => {
    panel();
    const key = card().querySelector<HTMLElement>('.sc-key')!;
    expect(within(key).getByText('Key idea')).toBeInTheDocument();
    expect(key.querySelector('.sc-key-text')).toHaveTextContent('One zone can carry the load.');
    expect(key.querySelector('.sc-key-em')).toHaveTextContent(/^carry the load$/);
    expect(key.querySelector('.sc-key-count')).toBeNull();
  });
});

describe('StepCard: break variant', () => {
  test('status row says Break it; Rejoin main story calls onRejoin', async () => {
    const p = panel({ variant: 'break', step: k1, stepIndex: 0, stepCount: 3, sectionLabel: 'Kill App 1', nextTitle: 'Auto Scaling replaces it' });
    expect(card().querySelector('.sc-status')).toHaveTextContent('Break it · Step 1 of 3');
    expect(card().dataset.variant).toBe('break');
    expect(card().querySelector('.sc-eyebrow')).toHaveTextContent('Kill App 1');
    await userEvent.click(screen.getByRole('button', { name: 'Rejoin main story' }));
    expect(p.onRejoin).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Next: Auto Scaling replaces it' }));
    expect(p.onNext).toHaveBeenCalled();
  });

  test('track: a dotted main line, a branch, only the current node filled', () => {
    panel({ variant: 'break', step: k1, stepIndex: 1, stepCount: 3, sectionLabel: 'Kill App 1' });
    const svg = card().querySelector('svg.sc-track')!;
    expect(svg.querySelector('.sc-dotted')).not.toBeNull();
    expect(svg.querySelector('.sc-branch')).not.toBeNull();
    const nodes = [...svg.querySelectorAll('.sc-node')];
    expect(nodes).toHaveLength(3);
    expect(nodes.map((n) => n.hasAttribute('data-filled'))).toEqual([false, true, false]);
  });

  test('at the end of a scenario Next reads End of scenario', () => {
    panel({ variant: 'break', sectionLabel: 'Kill App 1', nextTitle: null, canNext: false });
    expect(screen.getByRole('button', { name: 'End of scenario' })).toBeDisabled();
  });
});

describe('StepCard: what changed', () => {
  test('one row per change: symbol, label with its full text as a title, status, tone', () => {
    panel();
    expect(screen.getByRole('heading', { name: 'What changed' })).toBeInTheDocument();
    const rows = within(card().querySelector<HTMLElement>('.sc-changes')!).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute('data-tone', 'bad');
    expect(rows[0].querySelector('.sc-sym')).toHaveAttribute('aria-hidden', 'true');
    expect(rows[0].querySelector('.sc-sym')).toHaveTextContent('\u2212');
    expect(rows[0].querySelector('.sc-label')).toHaveAttribute('title', 'Zone A');
    expect(rows[0].querySelector('.sc-change-status')).toHaveTextContent('gone');
    // Screen readers hear what the symbol means.
    expect(rows[0]).toHaveTextContent('Removed: Zone A');
    expect(rows[1]).toHaveAttribute('data-tone', 'neutral');
    expect(rows[1]).toHaveTextContent('Changed: App 2');
  });

  test('rows remount on a step change, so their entrance replays', () => {
    const p = panel();
    const before = card().querySelector('.sc-changes li');
    p.rerender({ canBack: false });
    expect(card().querySelector('.sc-changes li')).toBe(before);
    p.rerender({ step: { ...s2, id: 'other' } });
    expect(card().querySelector('.sc-changes li')).not.toBe(before);
  });

  test('each row gets its stagger index', () => {
    panel();
    const rows = [...card().querySelectorAll<HTMLElement>('.sc-changes li')];
    expect(rows.map((r) => r.style.getPropertyValue('--i'))).toEqual(['0', '1']);
  });

  test('no changes: no label and no list', () => {
    panel({ step: s1 });
    expect(screen.queryByRole('heading', { name: 'What changed' })).toBeNull();
    expect(card().querySelector('.sc-changes')).toBeNull();
  });
});

describe('StepCard: footer', () => {
  test('the jump link, Back and Next sit in the footer, outside the scroll area', () => {
    panel();
    const foot = card().querySelector<HTMLElement>('.sc-foot')!;
    expect(foot.parentElement).toBe(card());
    expect(card().querySelector('.sc-scroll')!.contains(foot)).toBe(false);
    expect(within(foot).getByRole('link', { name: /Sources for this step/ })).toHaveAttribute('href', '#sources-main-s2');
    expect(within(foot).getByRole('button', { name: 'Back' })).toBeInTheDocument();
  });

  test('no jump link when the step cites no sources', () => {
    panel({ step: s1 });
    expect(screen.queryByRole('link', { name: /Sources for this step/ })).toBeNull();
  });

  test('Next names the next step and calls onNext; Back calls onBack', async () => {
    const p = panel();
    await userEvent.click(screen.getByRole('button', { name: 'Next: Zone B carries everything' }));
    expect(p.onNext).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(p.onBack).toHaveBeenCalled();
  });

  test('on the last step Next is disabled and reads Lesson complete', () => {
    panel({ nextTitle: null, canNext: false });
    expect(screen.getByRole('button', { name: 'Lesson complete' })).toBeDisabled();
  });

  test('Back is disabled on the first step', () => {
    panel({ canBack: false });
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  });

  test('shows key hints', () => {
    panel();
    expect(screen.getByText(/step,/)).toHaveTextContent('R replay');
  });
});

describe('StepCard: other sections', () => {
  test('labels each number by kind; docs numbers link their source safely', () => {
    const step: Step = {
      ...s2,
      numbers: [
        { label: 'Failover', value: '60 s', kind: 'docs', source: 'src-a' },
        { label: 'Latency', value: '10 ms', kind: 'illustrative' },
        { label: 'Lab', value: '3 s', kind: 'measured' },
      ],
    };
    panel({ step });
    const rows = document.querySelectorAll('.nums li');
    expect(rows).toHaveLength(3);
    const link = screen.getByRole('link', { name: /^Failover/ });
    expect(link).toHaveAttribute('href', 'https://docs.aws.amazon.com/example');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(rows[0]).toHaveTextContent('AWS docs');
    expect(rows[1].querySelector('a')).toBeNull();
    expect(rows[1].querySelector('.nums-kind')).toHaveTextContent('illustrative');
    expect(rows[2].querySelector('.nums-kind')).toHaveTextContent('measured');
    expect(document.querySelectorAll('.nums-kind')).toHaveLength(rows.length);
    expect(screen.getByText('60 s')).toBeInTheDocument();
  });

  test('a docs number whose source id is missing shows the label without a link but still says AWS docs', () => {
    const step: Step = { ...s2, numbers: [{ label: 'Failover', value: '60 s', kind: 'docs', source: 'nope' }] };
    panel({ step });
    const row = document.querySelector('.nums li')!;
    expect(row.querySelector('a')).toBeNull();
    expect(row).toHaveTextContent('Failover');
    expect(row.querySelector('.nums-kind')).toHaveTextContent('AWS docs');
  });

  test('hides the pillar line when pillar is null', () => {
    panel({ closing: 'What now?', pillar: null });
    expect(screen.getByText('What now?')).toBeInTheDocument();
    expect(screen.queryByText(/Pillar:/)).toBeNull();
  });

  test('shows the closing prompt and pillar only when closing is set', () => {
    panel({ closing: 'What now?' });
    expect(screen.getByRole('heading', { name: 'What would you change?' })).toBeInTheDocument();
    expect(screen.getByText('What now?')).toBeInTheDocument();
    expect(screen.getByText('Pillar: Reliability')).toBeInTheDocument();
  });

  test('leaves out sections without data', () => {
    panel({ step: s1 });
    expect(card().querySelector('.sc-key')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'What changed' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'What would you change?' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Fix it the Well-Architected way' })).toBeNull();
  });

  test('a fix step shows Detect, Recover and Prevent rows in order, each linking its practice', () => {
    panel({ variant: 'break', step: k1, sectionLabel: 'Kill App 1' });
    const section = screen.getByRole('heading', { name: 'Fix it the Well-Architected way' }).parentElement!;
    const rows = within(section).getAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('.eyebrow')?.textContent)).toEqual(['Detect', 'Recover', 'Prevent']);
    expect(rows[0]).toHaveTextContent('Alarm on unhealthy targets.');
    for (const r of rows) {
      const link = within(r).getByRole('link');
      expect(link).toHaveAccessibleName(/REL11-BP01 Monitor all components.*\(opens AWS docs in a new tab\)/);
      expect(link).toHaveAttribute('href', 'https://docs.aws.amazon.com/wellarchitected/latest/framework/rel11-bp01.html');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  test('the fix section sits after the key idea and before the jump link', () => {
    panel({ variant: 'break', step: { ...k1, keyIdea: { before: 'Catch it ', emphasis: 'early', after: '.' } }, sectionLabel: 'Kill App 1' });
    const fix = screen.getByRole('heading', { name: 'Fix it the Well-Architected way' });
    const key = document.querySelector('.sc-key-text')!;
    const jump = screen.getByRole('link', { name: /Sources for this step/ });
    expect(key.compareDocumentPosition(fix) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(fix.compareDocumentPosition(jump) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('a fix row whose source id is missing shows its text without a link', () => {
    panel({ variant: 'break', step: k1, sectionLabel: 'Kill App 1', sources: [] });
    const section = screen.getByRole('heading', { name: 'Fix it the Well-Architected way' }).parentElement!;
    expect(within(section).queryAllByRole('link')).toHaveLength(0);
    expect(section).toHaveTextContent('Replace the server automatically.');
  });

  test('shows a trade-off', () => {
    const step = {
      ...s2,
      tradeoff: {
        question: 'Where do seat holds live?',
        options: [
          { name: 'RDS', pro: 'Transactions.', con: 'Instances to size.', chosen: true },
          { name: 'DynamoDB', pro: 'Scales on its own.', con: 'New data model.', chosen: false },
        ],
      },
    };
    panel({ step });
    expect(screen.getByRole('heading', { name: 'Trade-off' })).toBeInTheDocument();
    expect(screen.getByText('Where do seat holds live?')).toBeInTheDocument();
    const items = within(screen.getByRole('list', { name: 'Options' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveAttribute('data-chosen');
    expect(within(items[0]).getByText('Chosen')).toBeInTheDocument();
    expect(items[0]).toHaveTextContent('Pro: Transactions.');
    expect(items[1]).not.toHaveAttribute('data-chosen');
  });
});
