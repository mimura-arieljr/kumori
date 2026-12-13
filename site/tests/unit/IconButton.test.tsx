import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { IconButton } from '../../src/components/player/IconButton';

describe('IconButton', () => {
  test('is named by its label, not its tooltip', () => {
    render(
      <IconButton label="Replay" shortcut="R" onClick={() => {}}>
        <svg />
      </IconButton>,
    );
    const btn = screen.getByRole('button', { name: 'Replay' });
    expect(btn).toHaveClass('icon-btn');
    expect(btn).toHaveAttribute('type', 'button');
  });

  test('the tooltip shows the shortcut', () => {
    const { container } = render(
      <IconButton label="Replay" shortcut="R" onClick={() => {}}>
        <svg />
      </IconButton>,
    );
    const tip = container.querySelector('.icon-tip')!;
    expect(tip).toHaveTextContent('Replay (R)');
    expect(tip).toHaveAttribute('aria-hidden', 'true');
  });

  test('without a shortcut the tooltip is just the label, and clicks call onClick', () => {
    const onClick = vi.fn();
    const { container } = render(
      <IconButton label="Fit diagram" onClick={onClick}>
        <svg />
      </IconButton>,
    );
    expect(container.querySelector('.icon-tip')).toHaveTextContent(/^Fit diagram$/);
    fireEvent.click(screen.getByRole('button', { name: 'Fit diagram' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
