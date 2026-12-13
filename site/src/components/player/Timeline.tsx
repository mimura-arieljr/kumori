import type { CSSProperties } from 'react';
import type { Step } from '../../lib/lesson-schema';
import './timeline.css';

interface Props {
  steps: Step[];
  current: number;
  inScenario: boolean;
  onGoTo(index: number): void;
}

export function Timeline({ steps, current, inScenario, onGoTo }: Props) {
  const fill = steps.length > 1 ? current / (steps.length - 1) : 0;
  return (
    <nav className="timeline" aria-label="Lesson steps" style={{ '--n': steps.length, '--fill': fill } as CSSProperties}>
      <div className="tl-row">
        <span className="eyebrow">Step {current + 1} of {steps.length}</span>
        <span className="tl-current">{steps[current]?.title}</span>
      </div>
      <ol className="tl">
        {steps.map((s, i) => {
          const done = i < current;
          const cls = [done && 'done', done && s.tag?.tone === 'bad' && 'fail'].filter(Boolean).join(' ');
          return (
            <li key={s.id} className={cls || undefined}>
              <button
                type="button"
                onClick={() => onGoTo(i)}
                aria-current={!inScenario && i === current ? 'step' : undefined}
              >
                <span className="dot">{i + 1}</span>
                <span className="t">{s.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
