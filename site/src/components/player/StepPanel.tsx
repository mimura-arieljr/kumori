import type { MouseEvent } from 'react';
import { FIX_PHASES, type Source, type Step } from '../../lib/lesson-schema';
import './step-panel.css';

interface Props {
  step: Step;
  position: number;
  total: number;
  scenarioLabel: string | null;
  sources: Source[];
  // Element id of this step in the Sources rail below the player.
  sourcesAnchor: string;
  onSourcesJump?(e: MouseEvent<HTMLAnchorElement>): void;
  nextTitle: string | null;
  closing: string | null;
  // Null on a part of a system, which has no pillar.
  pillar: string | null;
  // The next part of a system, set only when it is ready.
  nextPart: { href: string; part: number; title: string } | null;
  canBack: boolean;
  canNext: boolean;
  onBack(): void;
  onNext(): void;
  onExitScenario(): void;
}

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
const PHASE_LABEL = { detect: 'Detect', recover: 'Recover', prevent: 'Prevent' } as const;
const KIND_LABEL = { docs: 'AWS docs', illustrative: 'illustrative', measured: 'measured' } as const;

export function StepPanel(p: Props) {
  const { step } = p;
  const sourceById = new Map(p.sources.map((s) => [s.id, s]));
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

        {step.fix && (
          <div className="fix">
            <h3>Fix it the Well-Architected way</h3>
            <ol className="fix-rows">
              {FIX_PHASES.map((phase) => {
                const row = step.fix![phase];
                const src = sourceById.get(row.source);
                return (
                  <li key={phase} className="fix-row" data-phase={phase}>
                    <b className="eyebrow">{PHASE_LABEL[phase]}</b>
                    <p>{row.text}</p>
                    {src && (
                      <a className="fix-chip" href={src.url} {...external}>
                        {src.title} <span aria-hidden="true">↗</span>
                        <span className="sr-only"> (opens AWS docs in a new tab)</span>
                      </a>
                    )}
                  </li>
                );
              })}
            </ol>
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

        {step.tradeoff && (
          <div className="tradeoff">
            <h3>Trade-off</h3>
            <p className="tradeoff-q">{step.tradeoff.question}</p>
            <ul aria-label="Options">
              {step.tradeoff.options.map((o) => (
                <li key={o.name} data-chosen={o.chosen ? '' : undefined}>
                  <p className="tradeoff-name">
                    <b>{o.name}</b>
                    {o.chosen && (
                      <span className="tag" data-tone="good">
                        Chosen
                      </span>
                    )}
                  </p>
                  <p>
                    <span className="tradeoff-label">Pro:</span> {o.pro}
                  </p>
                  <p>
                    <span className="tradeoff-label">Con:</span> {o.con}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {step.numbers.length > 0 && (
          <div>
            <h3>Numbers</h3>
            <ul className="nums">
              {step.numbers.map((n) => {
                const src = n.kind === 'docs' && n.source ? sourceById.get(n.source) : undefined;
                return (
                  <li key={n.label}>
                    <span className="nums-label">
                      {src ? (
                        <a href={src.url} {...external}>
                          {n.label} <span aria-hidden="true">↗</span>
                        </a>
                      ) : (
                        n.label
                      )}{' '}
                      <small className="nums-kind">{KIND_LABEL[n.kind]}</small>
                    </span>
                    <span className="v">{n.value}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {step.sourceRefs.length > 0 && (
          <p className="sources-jump">
            <a href={`#${p.sourcesAnchor}`} onClick={p.onSourcesJump}>
              Sources for this step <span aria-hidden="true">↓</span>
            </a>
          </p>
        )}

        {p.closing && (
          <div className="closing">
            <h3>What would you change?</h3>
            <p>{p.closing}</p>
            {p.pillar && <p className="pillar">Pillar: {p.pillar}</p>}
            {p.nextPart && (
              <p className="next-part">
                <a href={p.nextPart.href}>
                  Next: Part {p.nextPart.part}, {p.nextPart.title} <span aria-hidden="true">→</span>
                </a>
              </p>
            )}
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
