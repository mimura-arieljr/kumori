import type { Course } from '../../lib/course';
import { BrandMark } from '../Brand';
import { CourseNav } from './CourseNav';

interface Props {
  course: Course;
  slug: string;
  progress: { step: number; total: number };
}

export function LessonNav({ course, slug, progress }: Props) {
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
        <span className="eyebrow">Course</span>
        <CourseNav course={course} slug={slug} />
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
