import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { firstReadyPart, loadCourse, locate, parseCourse } from '../../src/lib/course';

// Course lessons need a pillar; parts do not.
const refs = (...slugs: string[]) => slugs.map((slug) => ({ slug, pillar: 'P' }));

const file = resolve(process.cwd(), 'src/content/course.yaml');

const raw = () => ({
  sections: [
    { title: 'One', icon: 'layers', lessons: [{ slug: 'a', title: 'A', blurb: 'About A.' }] },
    { title: 'Two', icon: 'shield', lessons: [{ slug: 'b', title: 'B', blurb: 'About B.' }, { slug: 'c', title: 'C', blurb: 'About C.' }] },
  ],
});

describe('course', () => {
  test('the real course has three sections and only az-failure is ready', async () => {
    const course = await loadCourse(file, refs('az-failure'));
    expect(course.sections.map((s) => s.title)).toEqual(['Foundations', 'Reliability', 'Performance and cost', 'Real-world systems']);
    const entries = course.sections.flatMap((s) => s.entries);
    expect(entries.map((e) => [e.number, e.slug, e.ready])).toEqual([
      [1, 'request-through-aws', false],
      [2, 'az-failure', true],
      [3, 'caching', false],
    ]);
    expect(entries[0].title).toBe('A request through AWS');
    expect(entries[2].title).toBe('Caching to cut latency and cost');
    for (const e of entries) expect(e.blurb).toBeTruthy();
  });

  test('each real course has its own icon', async () => {
    const course = await loadCourse(file, refs('az-failure'));
    expect(course.sections.map((s) => s.icon)).toEqual(['layers', 'shield', 'gauge', 'blocks']);
  });

  test('a missing or unknown course icon fails', () => {
    const missing = raw() as any;
    delete missing.sections[0].icon;
    expect(() => parseCourse(missing, [])).toThrow('sections.0.icon');
    const unknown = raw() as any;
    unknown.sections[1].icon = 'rocket';
    expect(() => parseCourse(unknown, [])).toThrow('sections.1.icon');
  });

  test('numbers run across sections', () => {
    const course = parseCourse(raw(), refs('b'));
    expect(course.sections[1].entries.map((e) => e.number)).toEqual([2, 3]);
    expect(course.sections[1].entries[0].ready).toBe(true);
  });

  test('a duplicate slug fails', () => {
    const r = raw();
    r.sections[1].lessons[1].slug = 'a';
    expect(() => parseCourse(r, [])).toThrow('duplicate lesson slug "a"');
  });

  test('a missing blurb fails', () => {
    const r = raw() as any;
    delete r.sections[0].lessons[0].blurb;
    expect(() => parseCourse(r, [])).toThrow('blurb');
  });

  test('a lesson file missing from the course fails', () => {
    expect(() => parseCourse(raw(), refs('zzz'))).toThrow('lesson "zzz" is not in course.yaml');
  });

  test('locate gives the lesson number and the total', () => {
    expect(locate(parseCourse(raw(), []), 'b')).toEqual({ kind: 'lesson', n: 2, total: 3 });
  });
});

const withSystems = () => ({
  sections: [
    { title: 'Foundations', icon: 'layers', lessons: [{ slug: 'a', title: 'A', blurb: 'About A.' }] },
    { title: 'Reliability', icon: 'shield', lessons: [{ slug: 'b', title: 'B', blurb: 'About B.' }] },
    {
      title: 'Real-world systems',
      icon: 'blocks',
      systems: [
        {
          slug: 'ts',
          title: 'Ticket selling',
          blurb: 'About TS.',
          parts: [
            { slug: 'ts-1', title: 'Requirements and estimates', blurb: 'P1.' },
            { slug: 'ts-2', title: 'v1 design', blurb: 'P2.' },
            { slug: 'ts-3', title: 'Scale it', blurb: 'P3.' },
          ],
        },
      ],
    },
  ],
});
const lessonsWithPart = () => [...refs('a', 'b'), { slug: 'ts-2' }];

describe('course with systems', () => {
  test('numbers lessons and systems in one sequence', () => {
    const course = parseCourse(withSystems(), lessonsWithPart());
    expect(course.sections.flatMap((s) => s.entries).map((e) => [e.slug, e.number])).toEqual([['a', 1], ['b', 2]]);
    const [system] = course.sections[2].systems;
    expect(system.number).toBe(3);
    expect(system.parts.map((p) => p.part)).toEqual([1, 2, 3]);
    expect(course.sections[2].entries).toEqual([]);
    expect(course.sections[0].systems).toEqual([]);
  });

  test('marks a part ready when its lesson file exists', () => {
    const [system] = parseCourse(withSystems(), lessonsWithPart()).sections[2].systems;
    expect(system.parts.map((p) => [p.slug, p.ready])).toEqual([['ts-1', false], ['ts-2', true], ['ts-3', false]]);
  });

  test('rejects a section with both lessons and systems', () => {
    const r = withSystems() as any;
    r.sections[2].lessons = [{ slug: 'x', title: 'X', blurb: 'X.' }];
    expect(() => parseCourse(r, lessonsWithPart())).toThrow('section "Real-world systems": give either lessons or systems');
  });

  test('rejects a section with neither lessons nor systems', () => {
    const r = withSystems() as any;
    delete r.sections[2].systems;
    expect(() => parseCourse(r, refs('a', 'b'))).toThrow('section "Real-world systems": give either lessons or systems');
  });

  test('rejects a part file that is not listed', () => {
    expect(() => parseCourse(withSystems(), [...lessonsWithPart(), { slug: 'ts-9' }])).toThrow('lesson "ts-9" is not in course.yaml');
  });

  test('rejects a duplicate slug across a lesson and a part', () => {
    const r = withSystems() as any;
    r.sections[2].systems[0].parts[0].slug = 'a';
    expect(() => parseCourse(r, lessonsWithPart())).toThrow('duplicate lesson slug "a"');
  });

  test('requires a pillar on a course lesson', () => {
    expect(() => parseCourse(withSystems(), [{ slug: 'a' }, ...refs('b'), { slug: 'ts-2' }])).toThrow('lesson "a" needs a pillar');
  });

  test('rejects a pillar on a part', () => {
    expect(() => parseCourse(withSystems(), [...refs('a', 'b'), { slug: 'ts-2', pillar: 'P' }])).toThrow(
      'part "ts-2" must not set a pillar',
    );
  });

  test('locate finds a lesson', () => {
    expect(locate(parseCourse(withSystems(), lessonsWithPart()), 'b')).toEqual({ kind: 'lesson', n: 2, total: 3 });
  });

  test('locate finds a part, its system and the next part', () => {
    const where = locate(parseCourse(withSystems(), lessonsWithPart()), 'ts-2');
    if (where.kind !== 'part') throw new Error('expected a part');
    expect(where.section).toBe('Real-world systems');
    expect(where.system.title).toBe('Ticket selling');
    expect(where.part.part).toBe(2);
    expect(where.next?.slug).toBe('ts-3');
  });

  test('locate gives no next part after the last one', () => {
    const where = locate(parseCourse(withSystems(), lessonsWithPart()), 'ts-3');
    expect(where.kind === 'part' && where.next).toBeNull();
  });

  test('firstReadyPart returns the first ready part, or null', () => {
    const [system] = parseCourse(withSystems(), lessonsWithPart()).sections[2].systems;
    expect(firstReadyPart(system)?.slug).toBe('ts-2');
    const [none] = parseCourse(withSystems(), refs('a', 'b')).sections[2].systems;
    expect(firstReadyPart(none)).toBeNull();
  });

  test('the real course.yaml has Ticket selling under Real-world systems', async () => {
    const course = await loadCourse(file, refs('az-failure'));
    const section = course.sections.find((s) => s.title === 'Real-world systems');
    expect(section?.icon).toBe('blocks');
    expect(section?.systems.map((s) => s.slug)).toEqual(['ticket-selling']);
    expect(section?.systems[0].parts.map((p) => p.slug)).toEqual([
      'ticket-selling-1-requirements',
      'ticket-selling-2-v1-design',
      'ticket-selling-3-scale-it',
      'ticket-selling-4-break-it',
      'ticket-selling-5-run-it',
    ]);
  });
});
