interface Props {
  position: number;
  total: number;
  onBack(): void;
  onNext(): void;
  onReplay(): void;
  scenarios: { id: string; label: string }[];
  activeScenarioId: string | null;
  onEnterScenario(id: string): void;
  onExitScenario(): void;
}

export function ControlBar(p: Props) {
  return (
    <div className="control-bar">
      <div className="nav-buttons">
        <button type="button" onClick={p.onBack} disabled={p.position <= 1}>Back</button>
        <button type="button" onClick={p.onReplay}>Replay</button>
        <button type="button" className="primary" onClick={p.onNext} disabled={p.position >= p.total}>Next</button>
      </div>

      <ol className="dots" aria-label="Progress">
        {Array.from({ length: p.total }, (_, i) => (
          <li
            key={i}
            className={`dot${i + 1 <= p.position ? ' dot--done' : ''}`}
            aria-current={i + 1 === p.position ? 'step' : undefined}
          />
        ))}
      </ol>

      <div className="break-it">
        {p.activeScenarioId ? (
          <button type="button" onClick={p.onExitScenario}>Back to the main story</button>
        ) : (
          p.scenarios.map((s) => (
            <button key={s.id} type="button" className="break" onClick={() => p.onEnterScenario(s.id)}>
              {s.label}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
