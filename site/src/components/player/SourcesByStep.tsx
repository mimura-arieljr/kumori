import type { IconName } from '../../assets/aws-icons';
import type { RailGroup } from '../../lib/source-rail';
import './sources-by-step.css';

interface Props {
  groups: RailGroup[];
  total: number;
  checked: string;
}

// AWS Architecture Icons category of each icon; null = not a service (general guidance dot).
const CATEGORY: Record<IconName, 'networking' | 'compute' | 'database' | null> = {
  users: null,
  route53: 'networking',
  alb: 'networking',
  ec2: 'compute',
  'auto-scaling': 'compute',
  rds: 'database',
};

function ExternalIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3H3.5A1.5 1.5 0 0 0 2 4.5v8A1.5 1.5 0 0 0 3.5 14h8a1.5 1.5 0 0 0 1.5-1.5V10" />
      <path d="M9 2h5v5M14 2 7.5 8.5" />
    </svg>
  );
}

export function SourcesByStep({ groups, total, checked }: Props) {
  return (
    <section className="lesson-sources" aria-labelledby="sources-h">
      <header>
        <p className="eyebrow">By step</p>
        <h2 id="sources-h">Sources</h2>
        <p className="sub">
          {total} AWS {total === 1 ? 'reference' : 'references'}. Each step lists the pages it relies on. Last checked{' '}
          {checked}.
        </p>
      </header>

      {groups.map((g) => (
        <div key={g.id} className="rail-group">
          <h3 className="eyebrow">
            {g.label ? (
              <>
                <span className="rail-tag">Break it</span> {g.label}
              </>
            ) : (
              'The lesson'
            )}
          </h3>
          <ol className="rail">
            {g.steps.map((s) => (
              <li key={s.key} className="rail-step" aria-current={s.active ? 'step' : undefined}>
                <span className="rail-node" aria-hidden="true">
                  {s.n}
                </span>
                <div className="rail-body">
                  <h4>
                    {s.title}
                    <span className="count">
                      {s.sources.length} {s.sources.length === 1 ? 'source' : 'sources'}
                    </span>
                  </h4>
                  {s.sources.length > 0 ? (
                    <ul className="src-cards">
                      {s.sources.map(({ source, ref }) => (
                        <li key={source.id}>
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="src-card"
                            data-cat={(source.service && CATEGORY[source.service]) || 'guidance'}
                          >
                            <span className="src-dot" aria-hidden="true" />
                            <span className="src-text">
                              <span className="src-guide">{source.guide}</span>
                              <span className="src-title">{source.title}</span>
                            </span>
                            <span className="src-ref" aria-hidden="true">
                              {String(ref).padStart(2, '0')}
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
        </div>
      ))}
    </section>
  );
}
