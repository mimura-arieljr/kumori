import type { ReactNode } from 'react';

interface Props {
  label: string;
  shortcut?: string;
  onClick: () => void;
  children: ReactNode;
}

// Icon-only button; the label names it and shows as a tooltip on hover or keyboard focus.
export function IconButton({ label, shortcut, onClick, children }: Props) {
  return (
    <button type="button" className="icon-btn" aria-label={label} onClick={onClick}>
      {children}
      <span className="icon-tip" aria-hidden="true">
        {shortcut ? `${label} (${shortcut})` : label}
      </span>
    </button>
  );
}
