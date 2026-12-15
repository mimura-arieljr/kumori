import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { StepPanel } from '../../src/components/player/StepPanel';
import { parseLesson, type Step } from '../../src/lib/lesson-schema';
import { fixtureSources, rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture(), fixtureSources());
const [s1, s2] = lesson.steps;
const k1 = lesson.scenarios[0].steps[0];

function panel(over: Partial<ComponentProps<typeof StepPanel>> = {}) {
  const props: ComponentProps<typeof StepPanel> = {
    step: s2,
    position: 4,
    total: 7,
    scenarioLabel: null,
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
    onExitScenario: vi.fn(),
    ...over,
  };
  render(<StepPanel {...props} />);
  return props;
}

describe('StepPanel', () => {
  test('shows the counter, tag pill, title, body and key idea', () => {
    panel();
    expect(screen.getByText('Step 4 of 7')).toBeInTheDocument();
    expect(screen.getByText('Failure')).toHaveAttribute('data-tone', 'bad');
    expect(screen.getByRole('heading', { level: 2, name: 'Zone A fails' })).toBeInTheDocument();
    expect(screen.getByText('Only App 2 gets traffic.')).toBeInTheDocument();
    expect(screen.getByText('Key idea')).toBeInTheDocument();
    expect(screen.getByText('One zone can carry the load.')).toBeInTheDocument();
  });

  test('lists what changed with tones', () => {
    panel();
    expect(screen.getByRole('heading', { name: 'What changed' })).toBeInTheDocument();
    expect(screen.getByText('Zone A is gone').closest('li')).toHaveAttribute('data-tone', 'bad');
    expect(screen.getByText('App 2 takes all traffic').closest('li')).not.toHaveAttribute('data-tone');
  });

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
    // A docs number's label links to its source.
    const link = screen.getByRole('link', { name: /^Failover/ });
    expect(link).toHaveAttribute('href', 'https://docs.aws.amazon.com/example');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(rows[0]).toHaveTextContent('AWS docs');
    // Illustrative and measured numbers have no link and say their kind.
    expect(rows[1].querySelector('a')).toBeNull();
    expect(rows[1].querySelector('.nums-kind')).toHaveTextContent('illustrative');
    expect(rows[2].querySelector('.nums-kind')).toHaveTextContent('measured');
    // Every number shows its kind.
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

  test("links to the step's block in the Sources rail instead of listing sources", () => {
    panel();
    expect(screen.queryByRole('heading', { name: 'Sources' })).toBeNull();
    expect(screen.getByRole('link', { name: /Sources for this step/ })).toHaveAttribute('href', '#sources-main-s2');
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

  test('in a scenario: banner, exit button, and Next moves within the scenario', async () => {
    const p = panel({ scenarioLabel: 'Kill App 1', position: 1, total: 2, nextTitle: 'Auto Scaling replaces it' });
    expect(screen.getByText('Break it: Kill App 1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to the main story' }));
    expect(p.onExitScenario).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Next: Auto Scaling replaces it' }));
    expect(p.onNext).toHaveBeenCalled();
  });

  test('at the end of a scenario Next reads End of scenario', () => {
    panel({ scenarioLabel: 'Kill App 1', nextTitle: null, canNext: false });
    expect(screen.getByRole('button', { name: 'End of scenario' })).toBeDisabled();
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

  test('shows key hints', () => {
    panel();
    expect(screen.getByText(/step,/)).toHaveTextContent('R replay');
  });

  test('leaves out sections without data', () => {
    panel({ step: s1 });
    expect(screen.queryByText('Key idea')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'What changed' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Sources' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'What would you change?' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Fix it the Well-Architected way' })).toBeNull();
  });

  test('a fix step shows Detect, Recover and Prevent rows in order, each linking its practice', () => {
    panel({ step: k1, scenarioLabel: 'Kill App 1' });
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
    panel({ step: { ...k1, keyIdea: 'Catch it early.' }, scenarioLabel: 'Kill App 1' });
    const fix = screen.getByRole('heading', { name: 'Fix it the Well-Architected way' });
    const key = screen.getByText('Catch it early.');
    const jump = screen.getByRole('link', { name: /Sources for this step/ });
    expect(key.compareDocumentPosition(fix) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(fix.compareDocumentPosition(jump) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('a fix row whose source id is missing shows its text without a link', () => {
    panel({ step: k1, scenarioLabel: 'Kill App 1', sources: [] });
    const section = screen.getByRole('heading', { name: 'Fix it the Well-Architected way' }).parentElement!;
    expect(within(section).queryAllByRole('link')).toHaveLength(0);
    expect(section).toHaveTextContent('Replace the server automatically.');
  });
});

describe('StepPanel parts', () => {
  test('head, scroll body and buttons are separate parts', () => {
    const { container } = render(<div />);
    panel({ position: 2, total: 4 });
    const root = document.querySelector('.step-panel')!;
    expect(root.querySelector('.panel-head')).toHaveTextContent('Step 2 of 4');
    const scroll = root.querySelector('.panel-scroll')!;
    expect(scroll.querySelector('h2')).not.toBeNull();
    const btns = root.querySelector('.nav-btns')!;
    expect(btns.parentElement).toBe(root);
    expect(scroll.contains(btns)).toBe(false);
    expect(container).toBeTruthy();
  });
});

describe('StepPanel trade-off', () => {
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
    expect(within(items[0]).getByText('RDS')).toBeInTheDocument();
    expect(items[0]).toHaveTextContent('Pro: Transactions.');
    expect(items[0]).toHaveTextContent('Con: Instances to size.');
    expect(items[1]).not.toHaveAttribute('data-chosen');
    expect(within(items[1]).queryByText('Chosen')).toBeNull();
  });
});
