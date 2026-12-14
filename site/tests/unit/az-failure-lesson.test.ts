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

  test('every node has a role', async () => {
    for (const n of (await azFailure()).diagram.nodes) expect(n.role, n.id).toBeTruthy();
  });

  test('every step in every track has all four metrics', async () => {
    const lesson = await azFailure();
    expect(lesson.metrics.map((m) => m.id)).toEqual(['up', 'healthy', 'db', 'load']);
    const steps = [...lesson.steps, ...lesson.scenarios.flatMap((s) => s.steps)];
    for (const s of steps) expect(Object.keys(s.metrics).sort(), s.id).toEqual(['db', 'healthy', 'load', 'up']);
  });

  test('the cover step is zone-a-down', async () => {
    expect((await azFailure()).cover).toBe('zone-a-down');
  });

  test('the Auto Scaling group is a frame, not a node', async () => {
    const lesson = await azFailure();
    expect(lesson.diagram.nodes.some((n) => n.id === 'asg')).toBe(false);
    expect(lesson.diagram.frames.find((f) => f.id === 'asg')?.kind).toBe('group');
  });

  test('every scenario ends with a Fix step citing Well-Architected practices', async () => {
    const lesson = await azFailure();
    const urls = new Map(lesson.sources.map((s) => [s.id, s.url]));
    for (const sc of lesson.scenarios) {
      const last = sc.steps[sc.steps.length - 1];
      expect(last.tag, sc.id).toEqual({ label: 'Fix', tone: 'good' });
      expect(last.title, sc.id).toMatch(/^Fix it: /);
      for (const row of [last.fix!.detect, last.fix!.recover, last.fix!.prevent]) {
        expect(urls.get(row.source), `${sc.id} ${row.source}`).toMatch(
          /^https:\/\/docs\.aws\.amazon\.com\/wellarchitected\/latest\/framework\/rel\d{2}-bp\d{2}\.html$/,
        );
      }
    }
  });

  test('scenario step ids', async () => {
    const ids = Object.fromEntries((await azFailure()).scenarios.map((s) => [s.id, s.steps.map((st) => st.id)]));
    expect(ids).toEqual({
      'kill-server': ['server-down', 'server-replaced', 'server-fix'],
      'fail-db': ['primary-fails', 'standby-takes-over', 'db-fix'],
      'stale-connections': ['stale-dns', 'stale-fix'],
    });
  });

  test('sources are numbered by first use', async () => {
    const lesson = await azFailure();
    const steps = [...lesson.steps, ...lesson.scenarios.flatMap((s) => s.steps)];
    const order = [...new Set(steps.flatMap((s) => s.sourceRefs))];
    expect(order).toEqual(lesson.sources.map((s) => s.id));
  });

  test('db-fix cites the failover page for its timing and events, and keeps the new primary badge', async () => {
    const step = (await azFailure()).scenarios.find((s) => s.id === 'fail-db')!.steps.find((s) => s.id === 'db-fix')!;
    expect(step.sourceRefs).toContain('rds-failover');
    expect(step.badges['db-standby']).toEqual({ text: 'now primary', tone: 'good' });
  });
});
