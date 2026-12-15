import { useRef, type CSSProperties } from 'react';
import type { RailGroup, RailStep } from '../../lib/source-rail';
import type { Services } from '../../lib/services';
import './sources-by-step.css';
import { useReveal } from './use-reveal';

interface Props {
  groups: RailGroup[];
  // For each source's service category (its dot colour).
  services: Services;
  // The Break it scenario shown open; null = all closed.
  open: string | null;
  onOpenChange(id: string | null): void;
  // Show every step now, without waiting for it to scroll into view.
  revealAll?: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

function ExternalIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V10" />
      <path d="M9 2h5v5M14 2 7.5 8.5" />
    </svg>
  );
}

function Rail({ steps, heading: H, services }: { steps: RailStep[]; heading: 'h4' | 'h5'; services: Services }) {
  return (
    <ol className="rail">
      {steps.map((s) => (
        <li key={s.key} id={s.anchor} className="rail-step" tabIndex={-1} aria-current={s.active ? 'step' : undefined}>
          <span className="rail-node" aria-hidden="true">
            {s.n}
          </span>
          <div className="rail-body">
            <H className="rail-title">
              {s.title}
              <span className="count">
                {s.sources.length} {s.sources.length === 1 ? 'source' : 'sources'}
              </span>
            </H>
            {s.sources.length > 0 ? (
              <ul className="src-cards">
                {s.sources.map(({ source, ref }, i) => (
                  <li key={source.id} style={{ '--i': Math.min(i, 6) } as CSSProperties}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="src-card"
                      data-cat={(source.service && services[source.service].category) || 'guidance'}
                    >
                      <span className="src-dot" aria-hidden="true" />
                      <span className="src-text">
                        <span className="src-guide">{source.guide}</span>
                        <span className="src-title">{source.title}</span>
                      </span>
                      <span className="src-ref" aria-hidden="true">
                        {pad(ref)}
                      </span>
                      <ExternalIcon />
                      <span className="sr-only"> (opens AWS docs in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rail-empty">No AWS pages cited for this step.</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function SourcesByStep({ groups, services, open, onOpenChange, revealAll = false }: Props) {
  const root = useRef<HTMLElement>(null);
  const ready = useReveal(root, revealAll);
  const lesson = groups.find((g) => g.label === null);
  const scenarios = groups.filter((g) => g.label !== null);

  return (
    <section ref={root} className={`lesson-sources${ready ? ' reveal-ready' : ''}${revealAll ? ' reveal-all' : ''}`} aria-labelledby="sources-h">
      <header className="sources-head">
        <h2 id="sources-h">Sources</h2>
        <p className="sub">AWS references. Each step lists the pages it relies on.</p>
      </header>

      <div className="lanes">
        {lesson && (
          <div className="lane-lesson">
            <h3 className="eyebrow">The lesson</h3>
            <Rail steps={lesson.steps} heading="h4" services={services} />
          </div>
        )}

        {scenarios.length > 0 && (
          <aside className="lane-break" aria-labelledby="sources-break-h">
            <div className="lane-head">
              <h3 id="sources-break-h" className="eyebrow">
                <span className="rail-tag">Break it</span>
              </h3>
              <p className="hint">Open a scenario to see its steps.</p>
            </div>
            {scenarios.map((g, i) => {
              const isOpen = g.id === open;
              const panel = `sources-scn-${g.id}`;
              const refs = [...new Set(g.steps.flatMap((s) => s.sources.map((x) => x.ref)))].sort((a, b) => a - b);
              return (
                <div key={g.id} className="scenario" style={{ '--row': Math.min(i, 6) } as CSSProperties}>
                  <h4>
                    <button
                      type="button"
                      className="scn-head"
                      aria-expanded={isOpen}
                      aria-controls={panel}
                      onClick={() => onOpenChange(isOpen ? null : g.id)}
                    >
                      <span className="scn-main">
                        <span className="scn-name">{g.label}</span>
                        {refs.length > 0 && (
                          <span className="chips" aria-hidden="true">
                            {refs.map((r) => (
                              <span key={r} className="chip">
                                {pad(r)}
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                      <span className="scn-count">
                        {g.steps.length} {g.steps.length === 1 ? 'step' : 'steps'}
                      </span>
                      <svg className="chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                        <path d="m4 6 4 4 4-4" />
                      </svg>
                    </button>
                  </h4>
                  <div id={panel} role="region" aria-label={g.label ?? undefined} hidden={!isOpen}>
                    {isOpen && <Rail steps={g.steps} heading="h5" services={services} />}
                  </div>
                </div>
              );
            })}
          </aside>
        )}
      </div>
    </section>
  );
}
