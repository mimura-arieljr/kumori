import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Timeline } from '../../src/components/player/Timeline';
import { parseLesson, type Step } from '../../src/lib/lesson-schema';
import { fixtureSources, rawFixture } from '../helpers';

const base = parseLesson(rawFixture(), fixtureSources()).steps[0];
const mk = (id: string, title: string, tone?: 'bad' | 'info'): Step => ({ ...base, id, title, tag: tone ? { label: 'x', tone } : undefined });
const steps = [mk('a', 'Setup', 'info'), mk('b', 'Zone fails', 'bad'), mk('c', 'Recover'), mk('d', 'Done')];

describe('Timeline', () => {
  test('one button per step with number and title', () => {
    render(<Timeline steps={steps} current={2} inScenario={false} onGoTo={() => {}} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(4);
    expect(buttons[1]).toHaveTextContent('2');
    expect(buttons[1]).toHaveTextContent('Zone fails');
  });

  test('marks the current step and the done ones, failures in red', () => {
    render(<Timeline steps={steps} current={2} inScenario={false} onGoTo={() => {}} />);
    const items = screen.getAllByRole('listitem');
    expect(screen.getAllByRole('button')[2]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveClass('done');
    expect(items[0]).not.toHaveClass('fail');
    expect(items[1]).toHaveClass('done', 'fail');
    expect(items[2]).not.toHaveClass('done');
    expect(items[3]).not.toHaveClass('done');
  });

  test('clicking a step goes to its index', async () => {
    const onGoTo = vi.fn();
    render(<Timeline steps={steps} current={0} inScenario={false} onGoTo={onGoTo} />);
    await userEvent.click(screen.getByRole('button', { name: /Recover/ }));
    expect(onGoTo).toHaveBeenCalledWith(2);
  });

  test('in a scenario no step is current', () => {
    render(<Timeline steps={steps} current={1} inScenario onGoTo={() => {}} />);
    for (const b of screen.getAllByRole('button')) expect(b).not.toHaveAttribute('aria-current');
  });

  test('shows the step count and the current title for small screens', () => {
    render(<Timeline steps={steps} current={1} inScenario={false} onGoTo={() => {}} />);
    expect(screen.getByText('Step 2 of 4')).toBeInTheDocument();
    expect(screen.getByText('Zone fails', { selector: '.tl-current' })).toBeInTheDocument();
  });
});
