import type { Source, Step } from '../../lib/lesson-schema';
import './step-panel.css';

interface Props {
  step: Step;
  position: number;
  total: number;
  scenarioLabel: string | null;
  sources: Source[];
  nextTitle: string | null;
  closing: string | null;
  pillar: string;
  canBack: boolean;
  canNext: boolean;
  onBack(): void;
  onNext(): void;
  onExitScenario(): void;
}

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
const KIND_LABEL = { illustrative: 'Illustrative', measured: 'Measured' } as const;

export function StepPanel(p: Props) {
  const { step } = p;
  const sourceById = new Map(p.sources.map((s) => [s.id, s]));
  const refs = step.sourceRefs.map((id) => sourceById.get(id)).filter((s): s is Source => Boolean(s));
  const nextLabel = p.nextTitle ? `Next: ${p.nextTitle}` : p.scenarioLabel ? 'End of scenario' : 'Lesson complete';

  return (
    <section className="step-panel card" aria-label="Step">
      <div className="panel-head meta">
        <span className="eyebrow">Step {p.position} of {p.total}</span>
        {step.tag && (
          <span className="tag" data-tone={step.tag.tone}>
            {step.tag.label}
          </span>
        )}
      </div>

      <div className="panel-scroll">
      {p.scenarioLabel && (
        <div className="scenario-banner">
          <span>Break it: {p.scenarioLabel}</span>
          <button type="button" className="btn" onClick={p.onExitScenario}>
            Back to the main story
          </button>
        </div>
      )}
      {/* Stable live region; the keyed child replays the fade on each step. */}
      <div aria-live="polite">
      <div className="swap" key={step.id}>
        <h2 tabIndex={-1}>{step.title}</h2>
        <p className="body">{step.body}</p>

        {step.keyIdea && (
          <div className="key">
            <b className="eyebrow">Key idea</b>
            <p>{step.keyIdea}</p>
          </div>
        )}

        {step.changes.length > 0 && (
          <div>
            <h3>What changed</h3>
            <ul className="changed">
              {step.changes.map((c) => (
                <li key={c.text} data-tone={c.tone}>
                  {c.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        {step.numbers.length > 0 && (
          <div>
            <h3>Numbers</h3>
            <table className="nums">
              <tbody>
                {step.numbers.map((n) => {
                  const src = n.source ? sourceById.get(n.source) : undefined;
                  return (
                    <tr key={n.label}>
                      <td>
                        {n.label}
                        <br />
                        <span className="src">
                          {n.kind === 'docs' ? (
                            src ? <a href={src.url} {...external}>From AWS docs</a> : 'From AWS docs'
                          ) : (
                            KIND_LABEL[n.kind]
                          )}
                        </span>
                      </td>
                      <td className="v">{n.value}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {refs.length > 0 && (
          <div>
            <h3>Sources</h3>
            <ul className="sources">
              {refs.map((s) => (
                <li key={s.id}>
                  <a href={s.url} {...external}>
                    {s.title} <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {p.closing && (
          <div className="closing">
            <h3>What would you change?</h3>
            <p>{p.closing}</p>
            <p className="pillar">Pillar: {p.pillar}</p>
          </div>
        )}
      </div>
      </div>
      </div>

      <div className="nav-btns">
        <button type="button" className="btn" onClick={p.onBack} disabled={!p.canBack}>
          Back
        </button>
        <button type="button" className="btn next" onClick={p.onNext} disabled={!p.canNext}>
          {nextLabel}
        </button>
      </div>
      <p className="hint">
        <kbd>←</kbd> <kbd>→</kbd> step, <kbd>R</kbd> replay, <kbd>Space</kbd> pause
      </p>
    </section>
  );
}
