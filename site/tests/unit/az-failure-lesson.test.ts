import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadLessons } from '../../src/lib/load-lessons';

const lessonsDir = resolve(process.cwd(), 'src/content/lessons');

async function azFailure() {
  const lesson = (await loadLessons(lessonsDir)).find((l) => l.slug === 'az-failure');
  if (!lesson) throw new Error('az-failure lesson missing');
  return lesson;
}

describe('az-failure lesson', () => {
  test('loads through loadLessons without issues', async () => {
    expect((await azFailure()).title).toBeTruthy();
  });

  test('has the 7 main steps in the agreed order', async () => {
    expect((await azFailure()).steps.map((s) => s.id)).toEqual([
      'setup',
      'normal-traffic',
      'health-checks',
      'zone-a-down',
      'traffic-shifts',
      'db-failover',
      'capacity-restored',
    ]);
  });

  test('has 3 scenarios with the agreed ids', async () => {
    expect((await azFailure()).scenarios.map((s) => s.id)).toEqual(['kill-server', 'fail-db', 'stale-connections']);
  });

  test('every docs number has a source with an aws.amazon.com or docs.aws.amazon.com url', async () => {
    const lesson = await azFailure();
    const urls = new Map(lesson.sources.map((s) => [s.id, s.url]));
    const steps = [...lesson.steps, ...lesson.scenarios.flatMap((s) => s.steps)];
    const docsNumbers = steps.flatMap((s) => s.numbers).filter((n) => n.kind === 'docs');
    expect(docsNumbers.length).toBeGreaterThan(0);
    for (const n of docsNumbers) {
      expect(urls.get(n.source!), n.label).toMatch(/^https:\/\/(docs\.)?aws\.amazon\.com\//);
    }
  });

  test("lastChecked is today's date or earlier", async () => {
    const today = new Date().toISOString().slice(0, 10);
    expect((await azFailure()).lastChecked <= today).toBe(true);
  });

  test('derived timings are labeled illustrative, not docs', async () => {
    const lesson = await azFailure();
    const steps = [...lesson.steps, ...lesson.scenarios.flatMap((s) => s.steps)];
    const timings = steps.flatMap((s) => s.numbers).filter((n) => /take (a server|it) out/i.test(n.label));
    expect(timings.length).toBe(2);
    for (const n of timings) {
      expect(n.kind).toBe('illustrative');
      expect(n.value).toBe('roughly 35 to 65 s');
    }
  });
});
