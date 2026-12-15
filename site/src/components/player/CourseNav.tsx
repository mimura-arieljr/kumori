// Adapted from React Bits BranchedMenu (see THIRD_PARTY_NOTICES.md).
// - Lessons are real links; rows wrap, so branch lines use measured row centres.
// - Course names get an icon; lessons get no icons or numbers. The current lesson comes from the page.
import { useEffect, useId, useRef, useState } from 'react';
import type { Course } from '../../lib/course';
import { CourseIcon } from './CourseIcon';
import './course-nav.css';

const TRUNK = 14;
const INDENT = 40;
const RADIUS = 10;
const END_X = INDENT - 8;
const MARK = 16;

interface Props {
  course: Course;
  slug: string;
}

const branch = (y: number) => `M ${TRUNK} ${y - RADIUS} A ${RADIUS} ${RADIUS} 0 0 0 ${TRUNK + RADIUS} ${y} H ${END_X}`;
const reach = (y: number) => `M ${TRUNK} 0 V ${y - RADIUS} A ${RADIUS} ${RADIUS} 0 0 0 ${TRUNK + RADIUS} ${y} H ${END_X}`;
const reachLength = (y: number) => y - RADIUS + (Math.PI * RADIUS) / 2 + (END_X - TRUNK - RADIUS);

export function CourseNav({ course, slug }: Props) {
  const current = course.sections.findIndex((s) => s.entries.some((e) => e.slug === slug));
  const [open, setOpen] = useState(() => new Set([current]));
  // Row centres per section, measured after mount (none in the server render).
  const [centres, setCentres] = useState<number[][] | null>(null);
  const [markerTop, setMarkerTop] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trees = useRef<(HTMLDivElement | null)[]>([]);
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  useEffect(() => {
    const measure = () => {
      setCentres(
        trees.current.map((t) =>
          [...(t?.querySelectorAll<HTMLElement>('.cn-row') ?? [])].map((r) => Math.max(RADIUS, r.offsetTop + r.offsetHeight / 2)),
        ),
      );
      const h = heads.current[current];
      setMarkerTop(h ? h.offsetTop + (h.offsetHeight - MARK) / 2 : null);
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !root.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(root.current);
    return () => ro.disconnect();
  }, [current]);

  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div className="course-nav" ref={root}>
      {markerTop !== null && open.has(current) && (
        <span className="cn-marker" aria-hidden="true" style={{ top: markerTop }} />
      )}
      {course.sections.map((section, i) => {
        const isOpen = open.has(i);
        const bodyId = `${baseId}-s${i}`;
        const ys = centres?.[i] ?? [];
        return (
          <div key={section.title} className="cn-section" data-open={isOpen ? '' : undefined}>
            <button
              ref={(el) => {
                heads.current[i] = el;
              }}
              type="button"
              className="cn-head"
              aria-expanded={isOpen}
              aria-controls={bodyId}
              onClick={() => toggle(i)}
            >
              <CourseIcon name={section.icon} />
              <span>{section.title}</span>
            </button>
            <div className="cn-body" id={bodyId} inert={!isOpen}>
              <div className="cn-fold">
                <div
                  className="cn-tree"
                  ref={(el) => {
                    trees.current[i] = el;
                  }}
                >
                  {centres && ys.length > 0 && (
                    <svg className="cn-lines" width={INDENT} height="100%" aria-hidden="true">
                      <path className="cn-base" d={`M ${TRUNK} 0 V ${ys[ys.length - 1] - RADIUS}`} />
                      {ys.map((y, k) => (
                        <path key={`b${k}`} className="cn-base" d={branch(y)} />
                      ))}
                      {section.entries.map((e, k) => {
                        const y = ys[k] ?? RADIUS;
                        const len = reachLength(y);
                        const on = e.slug === slug;
                        return (
                          <path
                            key={`r${k}`}
                            className="cn-reach"
                            data-current={on ? 'true' : undefined}
                            d={reach(y)}
                            style={{ strokeDasharray: `${len}`, strokeDashoffset: on ? '0' : `${len}` }}
                          />
                        );
                      })}
                    </svg>
                  )}
                  <ul>
                    {section.entries.map((e) => (
                      <li key={e.slug} className="cn-row">
                        {e.ready ? (
                          <a
                            className="cn-item"
                            href={`/lessons/${e.slug}/`}
                            aria-current={e.slug === slug ? 'page' : undefined}
                          >
                            <span className="cn-title">{e.title}</span>
                          </a>
                        ) : (
                          <span className="cn-item cn-item--soon">
                            <span className="cn-title">{e.title}</span>
                            <small>soon</small>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
