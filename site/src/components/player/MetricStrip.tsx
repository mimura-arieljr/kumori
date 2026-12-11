import type { Lesson, Step } from '../../lib/lesson-schema';
import './metric-strip.css';

interface Props {
  metrics: Lesson['metrics'];
  values: Step['metrics'];
  previous: Step['metrics'] | null;
  animate: boolean;
}

export function MetricStrip({ metrics, values, previous, animate }: Props) {
  if (metrics.length === 0) return null;
  return (
    <div className="metric-strip">
      <div className="metrics">
        {metrics.map((m) => {
          const v = values[m.id];
          const changed = animate && previous !== null && previous[m.id]?.value !== v?.value;
          return (
            <div key={m.id} className={`metric${changed ? ' changed' : ''}`} data-tone={v?.tone}>
              <div className="k">{m.label}</div>
              <div className="v">{v?.value ?? '?'}</div>
            </div>
          );
        })}
      </div>
      <p className="metrics-note">Illustrative values for this scenario</p>
    </div>
  );
}
