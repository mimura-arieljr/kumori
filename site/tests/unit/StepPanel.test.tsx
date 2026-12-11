import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { StepPanel } from '../../src/components/player/StepPanel';
import { parseLesson } from '../../src/lib/lesson-schema';
import { rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture());
const [s1, s2] = lesson.steps;

function panel(over: Partial<Parameters<typeof StepPanel>[0]> = {}) {
  return render(
    <StepPanel step={s2} position={2} total={2} trackLabel={null} sources={lesson.sources} closing={null} pillar="Reliability" {...over} />,
  ).container;
}

describe('StepPanel', () => {
  test('shows the counter text', () => {
    panel();
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
  });

  test('renders each number with its tag', () => {
    panel({ step: s1, position: 1 });
    expect(screen.getByText('Latency')).toBeInTheDocument();
    expect(screen.getByText('10 ms')).toBeInTheDocument();
    expect(screen.getByText('illustrative')).toBeInTheDocument();
  });

  test('a docs number links to its source url with target _blank and rel noopener', () => {
    panel();
    const link = screen.getByRole('link', { name: 'AWS docs' });
    expect(link).toHaveAttribute('href', 'https://docs.aws.amazon.com/example');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  test('lists sourceRefs as links under the body', () => {
    panel();
    expect(screen.getByRole('link', { name: /Source A/ })).toHaveAttribute('href', 'https://docs.aws.amazon.com/example');
  });

  test('shows the scenario banner when trackLabel is set', () => {
    panel({ trackLabel: 'Kill App 1' });
    expect(screen.getByText('Break it: Kill App 1')).toBeInTheDocument();
  });

  test('shows the closing prompt and pillar only when closing is set', () => {
    const c = panel();
    expect(c.textContent).not.toContain('What would you change?');
    panel({ closing: 'Double the traffic?' });
    expect(screen.getByText('What would you change?')).toBeInTheDocument();
    expect(screen.getByText('Double the traffic?')).toBeInTheDocument();
    expect(screen.getByText('Pillar: Reliability')).toBeInTheDocument();
  });
});
