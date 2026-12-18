import type { CSSProperties } from 'react';
import type { Change } from '../../lib/lesson-schema';

// Typographic minus, so it lines up with + and ~.
const SYMBOL = { '+': '+', '-': '\u2212', '~': '~' } as const;
const SPOKEN = { '+': 'Added', '-': 'Removed', '~': 'Changed' } as const;

interface Props {
  changes: Change[];
}

// One row per change. The parent keys this list on the step, so rows replay their entrance.
export function ChangeList({ changes }: Props) {
  return (
    <ul className="sc-changes">
      {changes.map((c, i) => (
        <li key={`${i}-${c.label}`} data-tone={c.tone} style={{ '--i': i } as CSSProperties}>
          <span className="sc-sym" aria-hidden="true">
            {SYMBOL[c.sym]}
          </span>
          <span className="sc-label" title={c.label}>
            <span className="sr-only">{SPOKEN[c.sym]}: </span>
            {c.label}
          </span>
          <span className="sc-change-status">{c.status}</span>
        </li>
      ))}
    </ul>
  );
}
