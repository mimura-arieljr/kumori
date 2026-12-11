import { useEffect, useState, type CSSProperties } from 'react';
import type { Course, CourseEntry } from '../../lib/course';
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

  const entries = course.sections.flatMap((s) => s.entries);
  const here = Object.entries(saved).sort((a, b) => b[1].savedAt - a[1].savedAt)[0]?.[0];
  const hereIndex = here ? entries.findIndex((e) => e.slug === here) : -1;
  const reach = entries.length > 1 && hereIndex > 0 ? (hereIndex / (entries.length - 1)) * 100 : 0;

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

  return (
    <div className="route" style={{ '--reach': `${reach}%` } as CSSProperties}>
      {course.sections.map((s) => (
        <section key={s.title} className="leg">
          <h2>{s.title}</h2>
          {s.entries.map(stop)}
        </section>
      ))}
    </div>
  );
}
