import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PHONE, useMediaQuery } from '../../lib/use-media';
import './break-it.css';
import './sheet.css';

export interface BreakItScenario {
  id: string;
  label: string;
  startsWith: string;
}

interface Props {
  scenarios: BreakItScenario[];
  onPick: (id: string) => void;
  onOpenChange: (open: boolean) => void;
}

// One "Break it" button: a menu on desktop, a bottom sheet on phones.
export function BreakItMenu({ scenarios, onPick, onOpenChange }: Props) {
  const phone = useMediaQuery(PHONE);
  const [open, setOpenState] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const refocus = useRef(false);
  const setOpen = (next: boolean, focusButton = false) => {
    refocus.current = !next && focusButton;
    setOpenState(next);
    onOpenChange(next);
  };
  // - Focus the button only after the menu or sheet is gone.
  // - While the modal sheet is open, the button is inert and can't take focus.
  useLayoutEffect(() => {
    if (open || !refocus.current) return;
    refocus.current = false;
    button.current?.focus();
  }, [open]);
  const pick = (id: string) => {
    // No refocus: the player moves focus to the new step's heading.
    setOpen(false);
    onPick(id);
  };

  // Desktop: a press outside the menu closes it.
  useEffect(() => {
    if (!open || phone) return;
    const onDown = (e: Event) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  });

  if (scenarios.length === 0) return null;

  return (
    <div className="break-wrap" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="break-btn"
        aria-haspopup={phone ? 'dialog' : 'menu'}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true" className="break-mark">
          <path d="M7 0 1 8h4l-1 6 6-8H6z" fill="currentColor" />
        </svg>
        Break it
        <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true" className="break-caret">
          <path d="M1 3.5 5 7l4-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </button>
      {open && !phone && <Menu scenarios={scenarios} onPick={pick} onClose={() => setOpen(false, true)} />}
      {open && phone && <Sheet scenarios={scenarios} onPick={pick} onClose={() => setOpen(false, true)} />}
    </div>
  );
}

function Item({ s }: { s: BreakItScenario }) {
  return (
    <>
      <b>{s.label}</b>
      <small>Starts with: {s.startsWith}</small>
    </>
  );
}

function Menu({ scenarios, onPick, onClose }: { scenarios: BreakItScenario[]; onPick: (id: string) => void; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const items = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];

  useEffect(() => {
    items()[0]?.focus();
  }, []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = items();
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    const go = (n: number) => {
      e.preventDefault();
      all[(n + all.length) % all.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(all.length - 1);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      if (e.key === 'Escape') e.preventDefault();
      onClose();
    }
  };

  return (
    <div className="break-menu" role="menu" aria-label="Break it scenarios" ref={list} onKeyDown={onKey}>
      {scenarios.map((s) => (
        <button key={s.id} type="button" role="menuitem" tabIndex={-1} onClick={() => onPick(s.id)}>
          <Item s={s} />
        </button>
      ))}
    </div>
  );
}

function Sheet({ scenarios, onPick, onClose }: { scenarios: BreakItScenario[]; onPick: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="break-sheet sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="break-sheet-inner">
        <div className="break-sheet-head">
          <h2 id={titleId}>Break it</h2>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
        <p>Pick a failure and watch what the system does. You can go back to the main story at any time.</p>
        {scenarios.map((s) => (
          <button key={s.id} type="button" className="break-item" onClick={() => onPick(s.id)}>
            <Item s={s} />
          </button>
        ))}
      </div>
    </dialog>
  );
}
