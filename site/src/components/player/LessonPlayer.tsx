import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Lesson } from '../../lib/lesson-schema';
import { currentStep, initialState, isLastMainStep, playerReducer, stepsFor } from '../../lib/player-state';
import { restoreProgress, saveProgress } from '../../lib/progress';
import { Diagram } from './Diagram';
import { StepPanel } from './StepPanel';
import './player.css';

// Some browsers throw on localStorage access (privacy settings).
function safeStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const reducer = useMemo(() => playerReducer(lesson), [lesson]);
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [animate, setAnimate] = useState(true);
  const restored = useRef(false);

  // Restore after mount so server HTML and the first client render match.
  useEffect(() => {
    dispatch({ type: 'restore', state: restoreProgress(safeStorage(), lesson) });
    setAnimate(!prefersReducedMotion());
    restored.current = true;
  }, [lesson]);

  useEffect(() => {
    if (restored.current) saveProgress(safeStorage(), lesson, state);
  }, [lesson, state]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (e.key === 'ArrowRight') dispatch({ type: 'next' });
      if (e.key === 'ArrowLeft') dispatch({ type: 'back' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const step = currentStep(lesson, state);
  const steps = stepsFor(lesson, state.track);
  const total = steps.length;
  const scenario = state.track.kind === 'scenario' ? state.track.id : null;
  const scenarioLabel = lesson.scenarios.find((s) => s.id === scenario)?.label ?? null;

  return (
    <div className="player">
      <div className="player-main">
        <Diagram lesson={lesson} step={step} mode="interactive" animate={animate} paused={false} replayNonce={state.replayNonce} />
        <StepPanel
          step={step}
          position={state.stepIndex + 1}
          total={total}
          scenarioLabel={scenarioLabel}
          sources={lesson.sources}
          nextTitle={steps[state.stepIndex + 1]?.title ?? null}
          closing={isLastMainStep(lesson, state) ? lesson.closing : null}
          pillar={lesson.pillar}
          canBack={state.stepIndex > 0}
          canNext={state.stepIndex < total - 1}
          onBack={() => dispatch({ type: 'back' })}
          onNext={() => dispatch({ type: 'next' })}
          onExitScenario={() => dispatch({ type: 'exitScenario' })}
        />
      </div>
      {!scenario && (
        <div className="break-it">
          {lesson.scenarios.map((s) => (
            <button key={s.id} type="button" className="break" onClick={() => dispatch({ type: 'enterScenario', id: s.id })}>
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
