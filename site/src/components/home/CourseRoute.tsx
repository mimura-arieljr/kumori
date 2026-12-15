import { useEffect, useState, type CSSProperties } from 'react';
import { firstReadyPart, type Course, type CourseEntry, type CourseSystem } from '../../lib/course';
import type { Lesson } from '../../lib/lesson-schema';
import { progressFor } from '../../lib/progress';
import { Diagram } from '../player/Diagram';
import { safeStorage } from './storage';

interface Props {
  course: Course;
  lessons: Lesson[];
}

type Saved = Record<string, { step: number; total: number; savedAt: number }>;

export function CourseRoute({ course, lessons }: Props) {
  const bySlug = new Map(lessons.map((l) => [l.slug, l]));
  const [saved, setSaved] = useState<Saved>({});

  // Progress lives in this browser only, so read it after load.
  useEffect(() => {
    const storage = safeStorage();
    const next: Saved = {};
    for (const l of lessons) {
      const p = progressFor(storage, l);
      if (p) next[l.slug] = p;
    }
    setSaved(next);
  }, [lessons]);

  // Lessons and systems in route order; a system covers all its parts' slugs.
  const stops = course.sections
    .flatMap((s) => [
      ...s.entries.map((e) => ({ number: e.number, slugs: [e.slug] })),
      ...s.systems.map((sys) => ({ number: sys.number, slugs: sys.parts.map((p) => p.slug) })),
    ])
    .sort((a, b) => a.number - b.number);
  const here = Object.entries(saved).sort((a, b) => b[1].savedAt - a[1].savedAt)[0]?.[0];
  const hereIndex = here ? stops.findIndex((st) => st.slugs.includes(here)) : -1;
  const reach = stops.length > 1 && hereIndex > 0 ? (hereIndex / (stops.length - 1)) * 100 : 0;

  const stop = (e: CourseEntry) => {
    const lesson = e.ready ? bySlug.get(e.slug) : undefined;
    if (!lesson) {
      return (
        <div key={e.slug} className="stop soon" data-n={e.number}>
          <div className="thumb thumb--soon" aria-hidden="true" />
          <div>
            <h3>{e.title}</h3>
            <p>{e.blurb}</p>
            <div className="meta">
              <span className="pill">Coming soon</span>
            </div>
          </div>
        </div>
      );
    }
    const cover = lesson.steps.find((s) => s.id === lesson.cover) ?? lesson.steps[0];
    const p = saved[e.slug];
    return (
      <a key={e.slug} className={`stop ready${here === e.slug ? ' here' : ''}`} data-n={e.number} href={`/lessons/${e.slug}/`}>
        <div className="thumb">
          <Diagram lesson={lesson} step={cover} mode="static" animate={false} paused replayNonce={0} />
        </div>
        <div>
          <h3>{e.title}</h3>
          <p>{e.blurb}</p>
          <div className="meta">
            <span className="pill ready">Ready</span>
            <span className="pill">{lesson.steps.length} steps</span>
            <span className="pill">{lesson.scenarios.length} break-it scenarios</span>
          </div>
          {p && (
            <div className="progress">
              You are on step {p.step} of {p.total}
              <div className="bar">
                <i style={{ width: `${(p.step / p.total) * 100}%` }} />
              </div>
            </div>
          )}
        </div>
      </a>
    );
  };

  // Minimal for now (the home page is due a redesign): one card, linking to the first ready part.
  const systemStop = (sys: CourseSystem) => {
    const first = firstReadyPart(sys);
    const lesson = first ? bySlug.get(first.slug) : undefined;
    if (!first || !lesson) {
      return (
        <div key={sys.slug} className="stop soon" data-n={sys.number}>
          <div className="thumb thumb--soon" aria-hidden="true" />
          <div>
            <h3>{sys.title}</h3>
            <p>{sys.blurb}</p>
            <div className="meta">
              <span className="pill">Coming soon</span>
            </div>
          </div>
        </div>
      );
    }
    const cover = lesson.steps.find((s) => s.id === lesson.cover) ?? lesson.steps[0];
    const ready = sys.parts.filter((p) => p.ready).length;
    const isHere = !!here && sys.parts.some((p) => p.slug === here);
    return (
      <a key={sys.slug} className={`stop ready${isHere ? ' here' : ''}`} data-n={sys.number} href={`/lessons/${first.slug}/`}>
        <div className="thumb">
          <Diagram lesson={lesson} step={cover} mode="static" animate={false} paused replayNonce={0} />
        </div>
        <div>
          <h3>{sys.title}</h3>
          <p>{sys.blurb}</p>
          <div className="meta">
            <span className="pill ready">
              {ready} of {sys.parts.length} parts ready
            </span>
          </div>
        </div>
      </a>
    );
  };

  return (
    <div className="route" style={{ '--reach': `${reach}%` } as CSSProperties}>
      {course.sections.map((s) => (
        <section key={s.title} className="leg">
          <h2>{s.title}</h2>
          {s.entries.map(stop)}
          {s.systems.map(systemStop)}
        </section>
      ))}
    </div>
  );
}
