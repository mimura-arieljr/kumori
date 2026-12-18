import type { MouseEvent } from 'react';
import { FIX_PHASES, type Source, type Step } from '../../lib/lesson-schema';
import type { TrackVariant } from '../../lib/step-track';
import { ChangeList } from './ChangeList';
import { KeyIdea } from './KeyIdea';
import { StepTrack } from './StepTrack';
import './step-card.css';

interface Props {
  // Main story or a Break it scenario: changes only the track, the status row and Rejoin.
  variant: TrackVariant;
  step: Step;
  // 0-based position in the current track.
  stepIndex: number;
  stepCount: number;
  // Eyebrow above the title: the scenario name, or the step's section.
  sectionLabel: string | null;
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
  onRejoin(): void;
}

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
const PHASE_LABEL = { detect: 'Detect', recover: 'Recover', prevent: 'Prevent' } as const;
const KIND_LABEL = { docs: 'AWS docs', illustrative: 'illustrative', measured: 'measured' } as const;
const TRACK_LABEL = { main: 'The lesson', break: 'Break it' } as const;

export function StepCard(p: Props) {
  const { step } = p;
  const sourceById = new Map(p.sources.map((s) => [s.id, s]));
  const nextLabel = p.nextTitle ? `Next: ${p.nextTitle}` : p.variant === 'break' ? 'End of scenario' : 'Lesson complete';

  return (
    <section className="step-card card" data-variant={p.variant} aria-label="Step">
      <div className="sc-head">
        <StepTrack variant={p.variant} stepIndex={p.stepIndex} stepCount={p.stepCount} />
        <div className="sc-status-row">
          <p className="sc-status sc-mono">
            {TRACK_LABEL[p.variant]} · Step {p.stepIndex + 1} of {p.stepCount}
          </p>
          {p.variant === 'break' && (
            <button type="button" className="sc-rejoin" onClick={p.onRejoin}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                <path d="M5 2.5 1.5 6 5 9.5M1.5 6h7a4 4 0 0 1 0 8" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              Rejoin main story
            </button>
          )}
        </div>
      </div>

      <div className="sc-scroll">
        {/* Stable live region; the keyed child is replaced on each step. */}
        <div aria-live="polite">
          <div className="sc-content" key={`${p.variant}:${p.sectionLabel}:${step.id}`}>
            <div className="sc-title">
              {p.sectionLabel && <p className="sc-eyebrow sc-mono">{p.sectionLabel}</p>}
              <h2 tabIndex={-1}>{step.title}</h2>
            </div>
            <p className="sc-body">{step.body}</p>

            {step.keyIdea && <KeyIdea idea={step.keyIdea} />}

            {step.changes.length > 0 && (
              <div className="sc-changed">
                <h3 className="sc-label-head sc-mono">What changed</h3>
                <ChangeList changes={step.changes} />
              </div>
            )}

            {step.fix && (
              <div className="fix">
                <h3 className="sc-label-head sc-mono">Fix it the Well-Architected way</h3>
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

            {step.tradeoff && (
              <div className="tradeoff">
                <h3 className="sc-label-head sc-mono">Trade-off</h3>
                <p className="tradeoff-q">{step.tradeoff.question}</p>
                <ul aria-label="Options">
                  {step.tradeoff.options.map((o) => (
                    <li key={o.name} data-chosen={o.chosen ? '' : undefined}>
                      <p className="tradeoff-name">
                        <b>{o.name}</b>
                        {o.chosen && <span className="tradeoff-chosen">Chosen</span>}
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
                <h3 className="sc-label-head sc-mono">Numbers</h3>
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

            {p.closing && (
              <div className="closing">
                <h3 className="sc-label-head sc-mono">What would you change?</h3>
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

      <div className="sc-foot">
        {step.sourceRefs.length > 0 && (
          <p className="sources-jump">
            <a href={`#${p.sourcesAnchor}`} onClick={p.onSourcesJump}>
              Sources for this step <span aria-hidden="true">↓</span>
            </a>
          </p>
        )}
        <div className="nav-btns">
          <button type="button" className="btn sc-back" onClick={p.onBack} disabled={!p.canBack}>
            Back
          </button>
          <button type="button" className="btn next" onClick={p.onNext} disabled={!p.canNext}>
            {nextLabel}
          </button>
        </div>
        <p className="hint">
          <kbd>←</kbd> <kbd>→</kbd> step, <kbd>R</kbd> replay, <kbd>Space</kbd> pause
        </p>
      </div>
    </section>
  );
}
