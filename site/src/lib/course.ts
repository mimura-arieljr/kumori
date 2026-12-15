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
// One part of a real-world system; `part` counts from 1 within the system.
export interface CoursePart {
  slug: string;
  title: string;
  blurb: string;
  part: number;
  ready: boolean;
}
export interface CourseSystem {
  slug: string;
  title: string;
  blurb: string;
  number: number;
  parts: CoursePart[];
}
// A section holds lessons (entries) or systems; the other list is empty.
export interface CourseSection {
  title: string;
  icon: CourseIconName;
  entries: CourseEntry[];
  systems: CourseSystem[];
}
export interface Course {
  sections: CourseSection[];
}
export type LessonRef = { slug: string; pillar?: string };
export type Location =
  | { kind: 'lesson'; n: number; total: number }
  | { kind: 'part'; section: string; system: CourseSystem; part: CoursePart; next: CoursePart | null };

const slug = z.string().regex(/^[a-z0-9-]+$/);
const item = z.object({ slug, title: z.string().min(1), blurb: z.string().min(1) });

const schema = z.object({
  sections: z
    .array(
      z.object({
        title: z.string().min(1),
        icon: z.enum(COURSE_ICON_NAMES),
        lessons: z.array(item).min(1).optional(),
        systems: z.array(item.extend({ parts: z.array(item).min(1) })).min(1).optional(),
      }),
    )
    .min(1),
});

export function parseCourse(raw: unknown, lessons: LessonRef[]): Course {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid course.yaml:\n- ${issues.join('\n- ')}`);
  }
  const issues: string[] = [];
  const files = new Map(lessons.map((l) => [l.slug, l]));
  const seen = new Set<string>();
  const parts = new Set<string>();
  const systemSlugs = new Set<string>();
  const use = (s: string) => {
    if (seen.has(s)) issues.push(`duplicate lesson slug "${s}"`);
    seen.add(s);
  };
  let number = 0;
  const sections = result.data.sections.map((s) => {
    if (!s.lessons === !s.systems) issues.push(`section "${s.title}": give either lessons or systems`);
    const entries = (s.lessons ?? []).map((l) => {
      use(l.slug);
      return { ...l, number: ++number, ready: files.has(l.slug) };
    });
    const systems = (s.systems ?? []).map((sys) => {
      if (systemSlugs.has(sys.slug)) issues.push(`duplicate system slug "${sys.slug}"`);
      systemSlugs.add(sys.slug);
      return {
        slug: sys.slug,
        title: sys.title,
        blurb: sys.blurb,
        number: ++number,
        parts: sys.parts.map((p, i) => {
          use(p.slug);
          parts.add(p.slug);
          return { ...p, part: i + 1, ready: files.has(p.slug) };
        }),
      };
    });
    return { title: s.title, icon: s.icon, entries, systems };
  });
  for (const l of lessons) {
    // A lesson file that the course does not list would be unreachable.
    if (!seen.has(l.slug)) issues.push(`lesson "${l.slug}" is not in course.yaml`);
    else if (parts.has(l.slug)) {
      if (l.pillar) issues.push(`part "${l.slug}" must not set a pillar (its crumb comes from the system)`);
    } else if (!l.pillar) issues.push(`lesson "${l.slug}" needs a pillar`);
  }
  if (issues.length) throw new Error(`Invalid course.yaml:\n- ${issues.join('\n- ')}`);
  return { sections };
}

export async function loadCourse(file: string, lessons: LessonRef[]): Promise<Course> {
  return parseCourse(parse(await readFile(file, 'utf8')), lessons);
}

export function locate(course: Course, slug: string): Location {
  for (const section of course.sections) {
    for (const system of section.systems) {
      const i = system.parts.findIndex((p) => p.slug === slug);
      if (i >= 0) return { kind: 'part', section: section.title, system, part: system.parts[i], next: system.parts[i + 1] ?? null };
    }
  }
  const entries = course.sections.flatMap((s) => s.entries);
  const total = entries.length + course.sections.reduce((n, s) => n + s.systems.length, 0);
  return { kind: 'lesson', n: entries.find((e) => e.slug === slug)?.number ?? 0, total };
}

export function firstReadyPart(system: CourseSystem): CoursePart | null {
  return system.parts.find((p) => p.ready) ?? null;
}
