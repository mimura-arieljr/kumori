import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { z } from 'zod';
import { COURSE_ICON_NAMES, type CourseIconName } from '../components/player/CourseIcon';

export interface CourseEntry {
  slug: string;
  title: string;
  blurb: string;
  number: number;
  ready: boolean;
}
export interface CourseSection {
  title: string;
  icon: CourseIconName;
  entries: CourseEntry[];
}
export interface Course {
  sections: CourseSection[];
}

const schema = z.object({
  sections: z
    .array(
      z.object({
        title: z.string().min(1),
        icon: z.enum(COURSE_ICON_NAMES),
        lessons: z
          .array(z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), blurb: z.string().min(1) }))
          .min(1),
      }),
    )
    .min(1),
});

export function parseCourse(raw: unknown, lessonSlugs: string[]): Course {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid course.yaml:\n- ${issues.join('\n- ')}`);
  }
  const issues: string[] = [];
  const seen = new Set<string>();
  let number = 0;
  const sections = result.data.sections.map((s) => ({
    title: s.title,
    icon: s.icon,
    entries: s.lessons.map((l) => {
      if (seen.has(l.slug)) issues.push(`duplicate lesson slug "${l.slug}"`);
      seen.add(l.slug);
      return { ...l, number: ++number, ready: lessonSlugs.includes(l.slug) };
    }),
  }));
  // A lesson file that the course does not list would be unreachable.
  for (const slug of lessonSlugs) {
    if (!seen.has(slug)) issues.push(`lesson "${slug}" is not in course.yaml`);
  }
  if (issues.length) throw new Error(`Invalid course.yaml:\n- ${issues.join('\n- ')}`);
  return { sections };
}

export async function loadCourse(file: string, lessonSlugs: string[]): Promise<Course> {
  return parseCourse(parse(await readFile(file, 'utf8')), lessonSlugs);
}

export function positionOf(course: Course, slug: string): { n: number; total: number } {
  const entries = course.sections.flatMap((s) => s.entries);
  return { n: entries.find((e) => e.slug === slug)?.number ?? 0, total: entries.length };
}
