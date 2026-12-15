// Adapted from React Bits BranchedMenu (see THIRD_PARTY_NOTICES.md).
// - Lessons are real links; rows wrap, so branch lines use measured row centres.
// - Course names get an icon; lessons get no icons or numbers. The current lesson comes from the page.
// - A real-world system is a row that folds open to its parts, one level deeper (CSS lines, not measured).
import { useEffect, useId, useRef, useState } from 'react';
import type { Course, CourseEntry, CoursePart } from '../../lib/course';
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

const hasPart = (parts: CoursePart[], slug: string) => parts.some((p) => p.slug === slug);

// A lesson or part row: a link when ready, else "soon".
function Item({ e, slug }: { e: CourseEntry | CoursePart; slug: string }) {
  return e.ready ? (
    <a className="cn-item" href={`/lessons/${e.slug}/`} aria-current={e.slug === slug ? 'page' : undefined}>
      <span className="cn-title">{e.title}</span>
    </a>
  ) : (
    <span className="cn-item cn-item--soon">
      <span className="cn-title">{e.title}</span>
      <small>soon</small>
    </span>
  );
}

export function CourseNav({ course, slug }: Props) {
  const current = course.sections.findIndex(
    (s) => s.entries.some((e) => e.slug === slug) || s.systems.some((sys) => hasPart(sys.parts, slug)),
  );
  const [open, setOpen] = useState(() => new Set([current]));
  const [openSystems, setOpenSystems] = useState(
    () => new Set(course.sections.flatMap((s) => s.systems).filter((sys) => hasPart(sys.parts, slug)).map((sys) => sys.slug)),
  );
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
          [...(t?.querySelectorAll<HTMLElement>('.cn-row') ?? [])].map((r) => {
            // A system row's branch meets its toggle, not the middle of its open parts.
            const target = r.querySelector<HTMLElement>(':scope > .cn-sys') ?? r;
            return Math.max(RADIUS, target.offsetTop + target.offsetHeight / 2);
          }),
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

  const flip = <T,>(prev: Set<T>, key: T) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };
  const toggle = (i: number) => setOpen((prev) => flip(prev, i));
  const toggleSystem = (key: string) => setOpenSystems((prev) => flip(prev, key));

  return (
    <div className="course-nav" ref={root}>
      {markerTop !== null && open.has(current) && (
        <span className="cn-marker" aria-hidden="true" style={{ top: markerTop }} />
      )}
      {course.sections.map((section, i) => {
        const isOpen = open.has(i);
        const bodyId = `${baseId}-s${i}`;
        const ys = centres?.[i] ?? [];
        // One flag per row, in row order: is the current page here?
        const rowsOn = [...section.entries.map((e) => e.slug === slug), ...section.systems.map((sys) => hasPart(sys.parts, slug))];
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
                      {rowsOn.map((on, k) => {
                        const y = ys[k] ?? RADIUS;
                        const len = reachLength(y);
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
                        <Item e={e} slug={slug} />
                      </li>
                    ))}
                    {section.systems.map((sys) => {
                      const sysOpen = openSystems.has(sys.slug);
                      const subId = `${baseId}-sys-${sys.slug}`;
                      return (
                        <li key={sys.slug} className="cn-row" data-open={sysOpen ? '' : undefined}>
                          <button
                            type="button"
                            className="cn-sys"
                            aria-expanded={sysOpen}
                            aria-controls={subId}
                            onClick={() => toggleSystem(sys.slug)}
                          >
                            {sys.title}
                          </button>
                          <div className="cn-sub" id={subId} inert={!sysOpen}>
                            <div className="cn-fold">
                              <ul>
                                {sys.parts.map((p) => (
                                  <li key={p.slug} className="cn-part" data-current={p.slug === slug ? '' : undefined}>
                                    <Item e={p} slug={slug} />
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </li>
                      );
                    })}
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
