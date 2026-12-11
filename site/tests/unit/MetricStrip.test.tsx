import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { MetricStrip } from '../../src/components/player/MetricStrip';

const metrics = [
  { id: 'up', label: 'Zones up' },
  { id: 'load', label: 'Load per server' },
];
const now = { up: { value: '1 of 2', tone: 'bad' as const }, load: { value: 'about 50%' } };
const before = { up: { value: '2 of 2' }, load: { value: 'about 50%' } };

describe('MetricStrip', () => {
  test('one box per metric, in lesson order, with label and value', () => {
    const { container } = render(<MetricStrip metrics={metrics} values={now} previous={null} animate />);
    const boxes = container.querySelectorAll('.metric');
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toHaveTextContent('Zones up');
    expect(boxes[0]).toHaveTextContent('1 of 2');
    expect(boxes[1]).toHaveTextContent('Load per server');
    expect(boxes[0]).toHaveAttribute('data-tone', 'bad');
    expect(boxes[1]).not.toHaveAttribute('data-tone');
  });

  test('marks only changed values, and only when animating', () => {
    const { container, rerender } = render(<MetricStrip metrics={metrics} values={now} previous={before} animate />);
    let boxes = container.querySelectorAll('.metric');
    expect(boxes[0]).toHaveClass('changed');
    expect(boxes[1]).not.toHaveClass('changed');
    rerender(<MetricStrip metrics={metrics} values={now} previous={before} animate={false} />);
    boxes = container.querySelectorAll('.metric');
    expect(boxes[0]).not.toHaveClass('changed');
  });

  test('says the values are illustrative', () => {
    render(<MetricStrip metrics={metrics} values={now} previous={null} animate />);
    expect(screen.getByText('Illustrative values for this scenario')).toBeInTheDocument();
  });

  test('renders nothing without metrics', () => {
    const { container } = render(<MetricStrip metrics={[]} values={{}} previous={null} animate />);
    expect(container).toBeEmptyDOMElement();
  });
});
