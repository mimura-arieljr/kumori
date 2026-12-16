import { useEffect, useId, useRef } from 'react';
import type { PartInfo } from '../../lib/part-info';
import './node-info.css';
import './sheet.css';

// Half the tooltip width plus a small margin.
const TIP_HALF = 133;
// Closer to the top than this, the tooltip opens below the part.
const TIP_FLIP_Y = 200;

interface TooltipProps {
  info: PartInfo;
  anchor: { x: number; y: number };
  bounds?: { w: number; h: number };
}

export function NodeTooltip({ info, anchor, bounds }: TooltipProps) {
  const x = bounds && bounds.w > 2 * TIP_HALF ? Math.min(Math.max(anchor.x, TIP_HALF), bounds.w - TIP_HALF) : anchor.x;
  const below = anchor.y < TIP_FLIP_Y;
  return (
    <div className={`node-tip${below ? ' node-tip--below' : ''}`} role="tooltip" style={{ left: `${x}px`, top: `${anchor.y}px` }}>
      <b>{info.label}</b>
      <span>{info.firstSentence}</span>
      <div className="state" data-tone={info.now.tone}>
        {info.now.text}
      </div>
      <div className="more">Click for more</div>
    </div>
  );
}

interface DialogProps {
  info: PartInfo | null;
  stepLabel: string;
  onClose(): void;
}

export function NodeDialog({ info, stepLabel, onClose }: DialogProps) {
  if (!info) return null;
  return <OpenDialog info={info} stepLabel={stepLabel} onClose={onClose} />;
}

function OpenDialog({ info, stepLabel, onClose }: DialogProps & { info: PartInfo }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    // Remember the part that opened the dialog so focus can go back to it.
    const opener = document.activeElement as HTMLElement | SVGElement | null;
    if (!dialog.open) dialog.showModal();
    closeBtn.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      opener?.focus?.();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="node-dialog sheet"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="node-dialog-inner">
        <header>
          {info.icon && <img src={info.icon} alt="" width={40} height={40} data-general={info.general ? '' : undefined} />}
          <div>
            <h2 id={titleId}>{info.title}</h2>
            <p className="kind">{info.kind}</p>
          </div>
          <button ref={closeBtn} type="button" className="btn close" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="node-dialog-body">
          {info.what && (
            <section>
              <h3>What it is</h3>
              <p>{info.what}</p>
            </section>
          )}
          {info.role && (
            <section>
              <h3>Its job in this lesson</h3>
              <p>{info.role}</p>
            </section>
          )}
          <section className="now" data-tone={info.now.tone}>
            <h3>Right now: {stepLabel}</h3>
            <p>{info.now.text}</p>
          </section>
          {info.url && (
            <a href={info.url} target="_blank" rel="noopener noreferrer">
              Read about it in the AWS docs <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
