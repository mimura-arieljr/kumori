import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadCourse, parseCourse, positionOf } from '../../src/lib/course';

const file = resolve(process.cwd(), 'src/content/course.yaml');

const raw = () => ({
  sections: [
    { title: 'One', lessons: [{ slug: 'a', title: 'A', blurb: 'About A.' }] },
    { title: 'Two', lessons: [{ slug: 'b', title: 'B', blurb: 'About B.' }, { slug: 'c', title: 'C', blurb: 'About C.' }] },
  ],
});

describe('course', () => {
  test('the real course has three sections and only az-failure is ready', async () => {
    const course = await loadCourse(file, ['az-failure']);
    expect(course.sections.map((s) => s.title)).toEqual(['Foundations', 'Reliability', 'Performance and cost']);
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

  test('numbers run across sections', () => {
    const course = parseCourse(raw(), ['b']);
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
    expect(() => parseCourse(raw(), ['zzz'])).toThrow('lesson "zzz" is not in course.yaml');
  });

  test('positionOf gives the lesson number and the total', () => {
    expect(positionOf(parseCourse(raw(), []), 'b')).toEqual({ n: 2, total: 3 });
  });
});
