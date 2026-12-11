import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { NodeDialog, NodeTooltip } from '../../src/components/player/NodeInfo';
import type { PartInfo } from '../../src/lib/part-info';

const info: PartInfo = {
  icon: '/ec2.svg',
  title: 'App 1',
  kind: 'Amazon EC2 instance',
  label: 'App 1 (Amazon EC2 instance)',
  what: 'A virtual server. More detail.',
  firstSentence: 'A virtual server.',
  role: 'Runs the app.',
  now: { text: 'Down: failed 2 checks', tone: 'bad' },
  url: 'https://docs.aws.amazon.com/ec2',
};

describe('NodeDialog', () => {
  test('shows the five parts and a safe external docs link', () => {
    render(<NodeDialog info={info} stepLabel="step 4" onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'App 1' });
    expect(dialog).toHaveTextContent('Amazon EC2 instance');
    expect(dialog).toHaveTextContent('What it is');
    expect(dialog).toHaveTextContent('A virtual server. More detail.');
    expect(dialog).toHaveTextContent('Its job in this lesson');
    expect(dialog).toHaveTextContent('Runs the app.');
    expect(dialog).toHaveTextContent('Right now: step 4');
    expect(dialog.querySelector('.now')).toHaveAttribute('data-tone', 'bad');
    const link = screen.getByRole('link', { name: /Read about it in the AWS docs/ });
    expect(link).toHaveAttribute('href', info.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('focus starts on Close, and Close calls onClose', async () => {
    const onClose = vi.fn();
    render(<NodeDialog info={info} stepLabel="step 4" onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  test('Esc (the dialog cancel event) calls onClose', () => {
    const onClose = vi.fn();
    render(<NodeDialog info={info} stepLabel="step 4" onClose={onClose} />);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalled();
  });

  test('clicking the backdrop calls onClose', () => {
    const onClose = vi.fn();
    render(<NodeDialog info={info} stepLabel="step 4" onClose={onClose} />);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalled();
  });

  test('no docs link without a url; nothing open without info', () => {
    const { rerender } = render(<NodeDialog info={{ ...info, url: undefined }} stepLabel="step 1" onClose={() => {}} />);
    expect(screen.queryByRole('link')).toBeNull();
    rerender(<NodeDialog info={null} stepLabel="step 1" onClose={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('NodeTooltip', () => {
  test('shows the label, first sentence, right now and a hint', () => {
    render(<NodeTooltip info={info} anchor={{ x: 100, y: 50 }} />);
    const tip = screen.getByRole('tooltip');
    expect(tip).toHaveTextContent('App 1 (Amazon EC2 instance)');
    expect(tip).toHaveTextContent('A virtual server.');
    expect(tip).not.toHaveTextContent('More detail.');
    expect(tip).toHaveTextContent('Down: failed 2 checks');
    expect(tip).toHaveTextContent('Click for more');
    expect(tip).toHaveStyle({ left: '100px', top: '50px' });
  });
});

describe('NodeTooltip placement', () => {
  const bounds = { w: 600, h: 400 };
  const left = () => parseFloat(screen.getByRole('tooltip').style.left);

  test('stays inside the stage near the left and right edges', () => {
    const { rerender } = render(<NodeTooltip info={info} anchor={{ x: 10, y: 300 }} bounds={bounds} />);
    expect(left()).toBeGreaterThanOrEqual(133);
    rerender(<NodeTooltip info={info} anchor={{ x: 590, y: 300 }} bounds={bounds} />);
    expect(left()).toBeLessThanOrEqual(600 - 133);
  });

  test('opens below the part near the top', () => {
    render(<NodeTooltip info={info} anchor={{ x: 300, y: 60 }} bounds={bounds} />);
    expect(screen.getByRole('tooltip')).toHaveClass('node-tip--below');
  });

  test('opens above the part otherwise', () => {
    render(<NodeTooltip info={info} anchor={{ x: 300, y: 300 }} bounds={bounds} />);
    expect(screen.getByRole('tooltip')).not.toHaveClass('node-tip--below');
  });
});

