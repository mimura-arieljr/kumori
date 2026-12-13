import type { Course } from '../../lib/course';
import { BrandMark } from '../Brand';

interface Props {
  course: Course;
  slug: string;
  summary: string;
  progress: { step: number; total: number };
}

export function LessonNav({ course, slug, summary, progress }: Props) {
  return (
    <nav className="lesson-nav card" aria-label="Lessons">
      <a className="brand" href="/">
        <BrandMark />
        <span>
          <strong>kumori</strong>
          <small>AWS architecture, step by step</small>
        </span>
      </a>
      <div className="nav-scroll">
      {course.sections.map((section) => (
        <div key={section.title}>
          <h2>{section.title}</h2>
          <ol>
            {section.entries.map((e) => {
              const inner = (
                <>
                  <span className="n">{e.number}</span>
                  <span>
                    {e.title}
                    <small>{e.ready ? (e.slug === slug ? summary : 'Ready') : 'Coming soon'}</small>
                  </span>
                </>
              );
              return (
                <li key={e.slug}>
                  {e.ready ? (
                    <a href={`/lessons/${e.slug}/`} aria-current={e.slug === slug ? 'page' : undefined}>
                      {inner}
                    </a>
                  ) : (
                    <div className="soon">{inner}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
      </div>
      <div className="progress">
        Your progress in this lesson
        <div
          className="bar"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.step}
        >
          <i style={{ width: `${(progress.step / progress.total) * 100}%` }} />
        </div>
      </div>
    </nav>
  );
}
