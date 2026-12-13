import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BreakItMenu } from '../../src/components/player/BreakItMenu';

const scenarios = [
  { id: 'kill-server', label: 'Kill one server', startsWith: 'App 1 dies' },
  { id: 'fail-db', label: 'Fail the database', startsWith: 'The primary fails' },
  { id: 'stale', label: 'App keeps a stale connection', startsWith: 'Failover' },
];

function phone(matches: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: matches && q.includes('767'),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  }));
}

function setup() {
  const onPick = vi.fn();
  const onOpenChange = vi.fn();
  render(<BreakItMenu scenarios={scenarios} onPick={onPick} onOpenChange={onOpenChange} />);
  const button = screen.getByRole('button', { name: /Break it/ });
  return { onPick, onOpenChange, button };
}

afterEach(() => vi.unstubAllGlobals());

describe('BreakItMenu on desktop', () => {
  test('the button opens a menu and focuses the first item', () => {
    phone(false);
    const { button } = setup();
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveFocus();
  });

  test('arrow keys move through items and wrap; Home and End jump', () => {
    phone(false);
    const { button } = setup();
    fireEvent.click(button);
    const items = screen.getAllByRole('menuitem');
    fireEvent.keyDown(items[0], { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    fireEvent.keyDown(items[1], { key: 'End' });
    expect(items[2]).toHaveFocus();
    fireEvent.keyDown(items[2], { key: 'ArrowDown' });
    expect(items[0]).toHaveFocus();
    fireEvent.keyDown(items[0], { key: 'ArrowUp' });
    expect(items[2]).toHaveFocus();
    fireEvent.keyDown(items[2], { key: 'Home' });
    expect(items[0]).toHaveFocus();
  });

  test('Esc closes and returns focus to the button', () => {
    phone(false);
    const { button } = setup();
    fireEvent.click(button);
    fireEvent.keyDown(screen.getAllByRole('menuitem')[0], { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(button).toHaveFocus();
  });

  test('a click outside closes', () => {
    phone(false);
    const { button } = setup();
    fireEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('picking calls onPick and closes', () => {
    phone(false);
    const { button, onPick } = setup();
    fireEvent.click(button);
    fireEvent.click(screen.getByRole('menuitem', { name: /Kill one server/ }));
    expect(onPick).toHaveBeenCalledWith('kill-server');
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('each item says which step it starts with', () => {
    phone(false);
    const { button } = setup();
    fireEvent.click(button);
    expect(screen.getByRole('menuitem', { name: /Kill one server/ })).toHaveTextContent('Starts with: App 1 dies');
  });

  test('onOpenChange reports open and closed', () => {
    phone(false);
    const { button, onOpenChange } = setup();
    fireEvent.click(button);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.keyDown(screen.getAllByRole('menuitem')[0], { key: 'Escape' });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  test('renders nothing without scenarios', () => {
    phone(false);
    const { container } = render(<BreakItMenu scenarios={[]} onPick={() => {}} onOpenChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('BreakItMenu on phones', () => {
  test('the button opens a sheet dialog titled Break it', () => {
    phone(true);
    const { button } = setup();
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Break it' });
    expect(dialog).toHaveClass('sheet');
    expect(within(dialog).getByText(/Pick a failure and watch what the system does/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Fail the database/ })).toHaveTextContent('Starts with: The primary fails');
  });

  test('picking closes the sheet', () => {
    phone(true);
    const { button, onPick } = setup();
    fireEvent.click(button);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Fail the database/ }));
    expect(onPick).toHaveBeenCalledWith('fail-db');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Esc closes it and focus returns to the button', () => {
    phone(true);
    const { button } = setup();
    button.focus();
    fireEvent.click(button);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button).toHaveFocus();
  });
});
