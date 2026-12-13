import type { Lesson, Step } from '../../lib/lesson-schema';
import './status-line.css';

interface Props {
  metrics: Lesson['metrics'];
  values: Step['metrics'];
  previous: Step['metrics'] | null;
  animate: boolean;
}

// The lesson's numbers as one line along the top of the diagram box.
export function StatusLine({ metrics, values, previous, animate }: Props) {
  if (metrics.length === 0) return null;
  return (
    <dl className="status-line">
      {metrics.map((m) => {
        const v = values[m.id];
        const changed = animate && previous !== null && previous[m.id]?.value !== v?.value;
        return (
          <div key={m.id} className="status-item" data-tone={v?.tone}>
            <dt>
              {m.short ? (
                <>
                  <span aria-hidden="true">{m.short}</span>
                  <span className="sr-only">{m.label}</span>
                </>
              ) : (
                m.label
              )}
            </dt>
            <dd className={`status-value${changed ? ' status-value--changed' : ''}`}>{v?.value ?? '?'}</dd>
          </div>
        );
      })}
    </dl>
  );
}
