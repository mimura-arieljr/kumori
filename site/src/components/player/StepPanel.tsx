import type { Source, Step } from '../../lib/lesson-schema';

interface Props {
  step: Step;
  position: number;
  total: number;
  trackLabel: string | null;
  sources: Source[];
  closing: string | null;
  pillar: string;
}

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

export function StepPanel({ step, position, total, trackLabel, sources, closing, pillar }: Props) {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const refs = step.sourceRefs.map((id) => sourceById.get(id)).filter((s): s is Source => Boolean(s));

  return (
    <section className="step-panel" aria-live="polite">
      {trackLabel && <p className="scenario-banner">Break it: {trackLabel}</p>}
      <p className="step-counter">Step {position} of {total}</p>
      <h2 className="step-title">{step.title}</h2>
      <p className="step-body">{step.body}</p>

      {step.numbers.length > 0 && (
        <table className="step-numbers">
          <tbody>
            {step.numbers.map((n) => {
              const src = n.source ? sourceById.get(n.source) : undefined;
              return (
                <tr key={n.label}>
                  <th scope="row">{n.label}</th>
                  <td>
                    <span className="number-value">{n.value}</span>{' '}
                    {n.kind === 'docs' && src ? (
                      <a className="tag tag--docs" href={src.url} {...external}>AWS docs</a>
                    ) : (
                      <span className={`tag tag--${n.kind}`}>{n.kind}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {refs.length > 0 && (
        <ul className="step-sources">
          {refs.map((s) => (
            <li key={s.id}>
              <a href={s.url} {...external}>{s.title} ↗</a>
            </li>
          ))}
        </ul>
      )}

      {closing && (
        <div className="closing">
          <h3>What would you change?</h3>
          <p>{closing}</p>
          <p className="pillar">Pillar: {pillar}</p>
        </div>
      )}
    </section>
  );
}
