import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { StatusLine } from '../../src/components/player/StatusLine';

const metrics = [
  { id: 'up', label: 'Zones up', short: 'Zones' },
  { id: 'load', label: 'Load per server' },
];
const now = { up: { value: '1 of 2', tone: 'bad' as const }, load: { value: 'about 50%' } };
const before = { up: { value: '2 of 2' }, load: { value: 'about 50%' } };

describe('StatusLine', () => {
  test('shows the short label and keeps the full label for screen readers', () => {
    const { container } = render(<StatusLine metrics={metrics} values={now} previous={null} animate />);
    const items = container.querySelectorAll('.status-item');
    expect(items).toHaveLength(2);
    const dt = items[0].querySelector('dt')!;
    expect(dt.querySelector('[aria-hidden="true"]')).toHaveTextContent('Zones');
    expect(dt.querySelector('.sr-only')).toHaveTextContent('Zones up');
    expect(items[0].querySelector('dd')).toHaveTextContent('1 of 2');
    expect(items[1].querySelector('dt')).toHaveTextContent('Load per server');
    expect(items[1].querySelector('dt .sr-only')).toBeNull();
  });

  test('colours each value by its tone', () => {
    const { container } = render(<StatusLine metrics={metrics} values={now} previous={null} animate />);
    const items = container.querySelectorAll('.status-item');
    expect(items[0]).toHaveAttribute('data-tone', 'bad');
    expect(items[1]).not.toHaveAttribute('data-tone');
  });

  test('flashes only values that changed', () => {
    const { container, rerender } = render(<StatusLine metrics={metrics} values={now} previous={before} animate />);
    const vals = () => container.querySelectorAll('.status-value');
    expect(vals()[0]).toHaveClass('status-value--changed');
    expect(vals()[1]).not.toHaveClass('status-value--changed');
    rerender(<StatusLine metrics={metrics} values={now} previous={before} animate={false} />);
    expect(container.querySelectorAll('.status-value--changed')).toHaveLength(0);
  });

  test('renders nothing without metrics', () => {
    const { container } = render(<StatusLine metrics={[]} values={{}} previous={null} animate />);
    expect(container).toBeEmptyDOMElement();
  });
});
