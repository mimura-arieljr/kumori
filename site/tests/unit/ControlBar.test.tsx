import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { ControlBar } from '../../src/components/player/ControlBar';

function bar(over: Partial<Parameters<typeof ControlBar>[0]> = {}) {
  const props = {
    position: 1,
    total: 3,
    onBack: vi.fn(),
    onNext: vi.fn(),
    onReplay: vi.fn(),
    scenarios: [{ id: 'kill-app', label: 'Kill App 1' }],
    activeScenarioId: null,
    onEnterScenario: vi.fn(),
    onExitScenario: vi.fn(),
    ...over,
  };
  render(<ControlBar {...props} />);
  return props;
}

describe('ControlBar', () => {
  test('Back is disabled at position 1', () => {
    bar();
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
  });

  test('Next is disabled at the last position', () => {
    bar({ position: 3 });
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  test('renders one dot per step with the current one marked', () => {
    const { container } = render(
      <ControlBar position={2} total={3} onBack={() => {}} onNext={() => {}} onReplay={() => {}} scenarios={[]} activeScenarioId={null} onEnterScenario={() => {}} onExitScenario={() => {}} />,
    );
    const dots = container.querySelectorAll('.dot');
    expect(dots).toHaveLength(3);
    expect(dots[1]).toHaveAttribute('aria-current', 'step');
  });

  test('clicking a scenario button calls onEnterScenario with its id', () => {
    const p = bar();
    fireEvent.click(screen.getByRole('button', { name: 'Kill App 1' }));
    expect(p.onEnterScenario).toHaveBeenCalledWith('kill-app');
  });

  test('shows Back to the main story only when a scenario is active', () => {
    bar();
    expect(screen.queryByRole('button', { name: 'Back to the main story' })).toBeNull();
  });

  test('Back to the main story calls onExitScenario', () => {
    const p = bar({ activeScenarioId: 'kill-app' });
    fireEvent.click(screen.getByRole('button', { name: 'Back to the main story' }));
    expect(p.onExitScenario).toHaveBeenCalled();
  });

  test('Next, Back and Replay call their handlers', () => {
    const p = bar({ position: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(p.onNext).toHaveBeenCalled();
    expect(p.onBack).toHaveBeenCalled();
    expect(p.onReplay).toHaveBeenCalled();
  });
});
