import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Course } from '../../lib/course';
import { locate } from '../../lib/course';
import type { Lesson } from '../../lib/lesson-schema';
import { partInfo, type PartRef } from '../../lib/part-info';
import { currentStep, initialState, isLastMainStep, playerReducer, stepsFor } from '../../lib/player-state';
import { restoreProgress, saveProgress } from '../../lib/progress';
import { railAnchor, sourceRail } from '../../lib/source-rail';
import { jumpTo } from '../../lib/scroll-jump';
import type { Services } from '../../lib/services';
import { ThemeToggle } from '../ThemeToggle';
import { Diagram, type PartEvent } from './Diagram';
import { LessonNav } from './LessonNav';
import { BreakItMenu } from './BreakItMenu';
import { IconButton } from './IconButton';
import { ZoomBox } from './ZoomBox';
import { DOT_UNTIL, FULL, zoomOf, type View } from './zoom';
import { PHONE, useMediaQuery } from '../../lib/use-media';
import { StatusLine } from './StatusLine';
import { NodeDialog, NodeTooltip } from './NodeInfo';
import { SourcesByStep } from './SourcesByStep';
import { StepCard } from './StepCard';
import { Timeline } from './Timeline';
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

// Space should still press a focused control, so the player only pauses when focus is elsewhere.
function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('button, a, input, select, textarea, summary, [role="button"]') !== null;
}

interface Props {
  lesson: Lesson;
  services: Services;
  course: Course;
}

export function LessonPlayer({ lesson, services, course }: Props) {
  const reducer = useMemo(() => playerReducer(lesson), [lesson]);
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  const [tip, setTip] = useState<Pick<PartEvent, 'part' | 'anchor' | 'bounds'> | null>(null);
  const [selected, setSelected] = useState<PartRef | null>(null);
  const restored = useRef(false);
  // Set once mount effects (restore, key listener) have run; tests wait for it.
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  // While the info dialog or the Break it menu is open, lesson keys do nothing.
  const dialogOpen = useRef(false);
  dialogOpen.current = selected !== null;
  const menuOpen = useRef(false);

  // Restore after mount so server HTML and the first client render match.
  useEffect(() => {
    dispatch({ type: 'restore', state: restoreProgress(safeStorage(), lesson) });
    setAnimate(!prefersReducedMotion());
    restored.current = true;
    setReady(true);
  }, [lesson]);

  useEffect(() => {
    if (restored.current) saveProgress(safeStorage(), lesson, state);
  }, [lesson, state]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || dialogOpen.current || menuOpen.current) return;
      if (e.key === 'ArrowRight') dispatch({ type: 'next' });
      else if (e.key === 'ArrowLeft') dispatch({ type: 'back' });
      else if (e.key === 'r' || e.key === 'R') dispatch({ type: 'replay' });
      else if (e.key === ' ' && !isControl(e.target)) {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const trackKey = state.track.kind === 'main' ? 'main' : state.track.id;
  const firstTrack = useRef(true);
  // The control that started or ended a scenario is gone, so focus the new step's heading.
  useEffect(() => {
    if (firstTrack.current) {
      firstTrack.current = false;
      return;
    }
    const active = document.activeElement;
    const fromBreakIt = active instanceof HTMLElement && active.closest('.toolbar-start') !== null;
    if (!active || active === document.body || !active.isConnected || fromBreakIt) {
      root.current?.querySelector<HTMLElement>('.step-card h2')?.focus();
    }
  }, [trackKey]);

  // Phone zoom starts at fit, and goes back to fit on Replay, a track change or leaving phone size.
  const phone = useMediaQuery(PHONE);
  const [view, setView] = useState<View>(FULL);
  useEffect(() => setView(FULL), [state.replayNonce, trackKey, phone]);

  const step = currentStep(lesson, state);
  // Sources accordion: opens the scenario being played; otherwise the user's choice.
  // The effect covers restored progress; picking a scenario sets it directly.
  const [openScenario, setOpenScenario] = useState<string | null>(lesson.scenarios[0]?.id ?? null);
  // Set by the jump link, so the glide passes and lands on sources that are already shown.
  const [revealAll, setRevealAll] = useState(false);
  const rail = useMemo(() => sourceRail(lesson, state.track, state.stepIndex), [lesson, state.track, state.stepIndex]);
  const steps = stepsFor(lesson, state.track);
  const total = steps.length;
  const scenarioId = state.track.kind === 'scenario' ? state.track.id : null;
  useEffect(() => {
    if (scenarioId) setOpenScenario(scenarioId);
  }, [scenarioId]);
  const scenarioLabel = lesson.scenarios.find((s) => s.id === scenarioId)?.label ?? null;
  const mainIndex = state.track.kind === 'main' ? state.stepIndex : state.track.returnTo;
  const hasFlow = lesson.diagram.edges.some((e) => e.style === 'flow');
  const hasSync = lesson.diagram.edges.some((e) => e.style === 'sync');
  const where = locate(course, lesson.slug);
  const crumb =
    where.kind === 'lesson'
      ? `${lesson.pillar} / Lesson ${where.n} of ${where.total}`
      : `${where.section} / ${where.system.title} / Part ${where.part.part} of ${where.system.parts.length}`;
  const nextPart =
    where.kind === 'part' && where.next?.ready
      ? { href: `/lessons/${where.next.slug}/`, part: where.next.part, title: where.next.title }
      : null;
  const stepLabel = scenarioLabel ? `${scenarioLabel}, step ${state.stepIndex + 1}` : `step ${state.stepIndex + 1}`;

  const onPart = (e: PartEvent) => {
    if (e.type === 'hover' || e.type === 'focus') setTip({ part: e.part, anchor: e.anchor, bounds: e.bounds });
    else if (e.type === 'leave' || e.type === 'blur') setTip(null);
    else {
      setTip(null);
      setSelected(e.part);
    }
  };

  const goToMain = (index: number) => {
    if (scenarioId) dispatch({ type: 'exitScenario' });
    dispatch({ type: 'goTo', index });
  };

  return (
    <>
    <div ref={root} className={`lesson-app${scenarioId ? ' in-scenario' : ''}`} data-ready={ready || undefined}>
      <LessonNav
        course={course}
        slug={lesson.slug}
        progress={{ step: mainIndex + 1, total: lesson.steps.length }}
      />

      <div className="lesson-main card">
      <header className="lesson-head">
        <div>
          <p className="crumbs eyebrow">
            <a href="/" className="crumb-home">
              All lessons
            </a>
            <span>{crumb}</span>
          </p>
          <h1>{lesson.title}</h1>
          <p className="intro">{lesson.intro}</p>
        </div>
        <ThemeToggle />
      </header>

      <section className="stage-box" aria-label="Architecture diagram">
        <div className="stage-top">
          <StatusLine
            key={state.replayNonce}
            metrics={lesson.metrics}
            values={step.metrics}
            previous={steps[state.stepIndex - 1]?.metrics ?? null}
            animate={animate}
          />
        </div>
        <div className="canvas">
          <div className="canvas-inner">
            <ZoomBox view={view} onView={setView} enabled={phone}>
              <Diagram
                lesson={lesson}
                step={step}
                mode="interactive"
                animate={animate}
                paused={paused}
                replayNonce={state.replayNonce}
                onPart={onPart}
                view={view}
                badgeMode={phone && zoomOf(view) < DOT_UNTIL ? 'dot' : 'text'}
              />
              {tip && <NodeTooltip info={partInfo(lesson, services, step, tip.part)} anchor={tip.anchor} bounds={tip.bounds} />}
            </ZoomBox>
          </div>
        </div>
        <div className="stage-note">
          <span className="note-left">{lesson.metrics.length > 0 && 'Illustrative values for this scenario'}</span>
          <span className="note-right">
            <span className="only-wide">Click any part to learn what it does</span>
            <span className="only-phone">Pinch to zoom</span>
          </span>
        </div>
      </section>

      <div className="toolbar">
        <div className="toolbar-start">
          <BreakItMenu
            scenarios={lesson.scenarios.map((sc) => ({ id: sc.id, label: sc.label, startsWith: sc.steps[0].title }))}
            onPick={(id) => {
              setOpenScenario(id);
              dispatch({ type: 'enterScenario', id });
            }}
            onOpenChange={(o) => {
              menuOpen.current = o;
            }}
          />
        </div>
        {/* Only the line kinds this diagram draws; the box stays so the toolbar keeps its layout. */}
        <div className="legend" aria-hidden="true">
          {hasFlow && (
            <span>
              <i />
              Requests
            </span>
          )}
          {hasSync && (
            <span>
              <i className="sync" />
              Database copy
            </span>
          )}
          {hasFlow && (
            <span>
              <i className="idle" />
              Idle path
            </span>
          )}
        </div>
        <div className="toolbar-end">
          <IconButton label="Replay" shortcut="R" onClick={() => dispatch({ type: 'replay' })}>
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8a5 5 0 1 0 1.5-3.6M3 2.5v2.8h2.8" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </IconButton>
          {animate && (
            <IconButton label={paused ? 'Play' : 'Pause'} shortcut="Space" onClick={() => setPaused((p) => !p)}>
              {paused ? (
                <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">
                  <path d="M3 1.5v10l8.5-5z" fill="currentColor" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true">
                  <rect x="2" y="0" width="3" height="13" rx="1" fill="currentColor" />
                  <rect x="8" y="0" width="3" height="13" rx="1" fill="currentColor" />
                </svg>
              )}
            </IconButton>
          )}
        </div>
      </div>

      <Timeline steps={lesson.steps} current={mainIndex} inScenario={scenarioId !== null} onGoTo={goToMain} />
      </div>

      <StepCard
        variant={scenarioId ? 'break' : 'main'}
        step={step}
        stepIndex={state.stepIndex}
        stepCount={total}
        sectionLabel={scenarioLabel ?? step.tag?.label ?? null}
        sources={lesson.sources}
        sourcesAnchor={railAnchor(trackKey, step.id)}
        onSourcesJump={(e) => {
          e.preventDefault();
          // Open the scenario and show every source first, so the target exists and is visible.
          flushSync(() => {
            if (scenarioId) setOpenScenario(scenarioId);
            setRevealAll(true);
          });
          const anchor = railAnchor(trackKey, step.id);
          const el = document.getElementById(anchor);
          if (el) jumpTo(el, { smooth: !prefersReducedMotion() });
          else window.location.hash = anchor;
        }}
        nextTitle={steps[state.stepIndex + 1]?.title ?? null}
        closing={isLastMainStep(lesson, state) ? lesson.closing : null}
        pillar={lesson.pillar ?? null}
        nextPart={nextPart}
        canBack={state.stepIndex > 0}
        canNext={state.stepIndex < total - 1}
        onBack={() => dispatch({ type: 'back' })}
        onNext={() => dispatch({ type: 'next' })}
        onRejoin={() => dispatch({ type: 'exitScenario' })}
      />

      <NodeDialog
        info={selected ? partInfo(lesson, services, step, selected) : null}
        stepLabel={stepLabel}
        onClose={() => setSelected(null)}
      />
    </div>
    <SourcesByStep groups={rail} services={services} open={openScenario} onOpenChange={setOpenScenario} revealAll={revealAll} />
    </>
  );
}
