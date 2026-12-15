import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadLessons } from '../../src/lib/load-lessons';

const lessonsDir = resolve(process.cwd(), 'src/content/lessons');

async function azFailure() {
  const lesson = (await loadLessons(lessonsDir, resolve(process.cwd(), 'src/content/sources.yaml'))).find((l) => l.slug === 'az-failure');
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

  test('keeps its sources, in this order, with the same records', async () => {
    const lesson = await azFailure();
    expect(lesson.sources.map((s) => s.id)).toEqual([
      'route53-elb', 'rds-multiaz', 'alb-crosszone', 'alb-health', 'static-stability', 'wa-static-stability',
      'rds-failover', 'asg-az', 'asg-elb-health', 'elb-metrics', 'wa-monitor', 'wa-auto-heal', 'wa-chaos',
      'fis-actions', 'rds-faq', 'rds-events', 'wa-failover', 'wa-retries',
    ]);
    expect(lesson.sources).toMatchSnapshot();
  });

  test('has 3 scenarios with the agreed ids', async () => {
    expect((await azFailure()).scenarios.map((s) => s.id)).toEqual(['kill-server', 'fail-db', 'stale-connections']);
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

  test('scenario step ids', async () => {
    const ids = Object.fromEntries((await azFailure()).scenarios.map((s) => [s.id, s.steps.map((st) => st.id)]));
    expect(ids).toEqual({
      'kill-server': ['server-down', 'server-replaced', 'server-fix'],
      'fail-db': ['primary-fails', 'standby-takes-over', 'db-fix'],
      'stale-connections': ['stale-dns', 'stale-fix'],
    });
  });

  test('db-fix cites the failover page for its timing and events, and keeps the new primary badge', async () => {
    const step = (await azFailure()).scenarios.find((s) => s.id === 'fail-db')!.steps.find((s) => s.id === 'db-fix')!;
    expect(step.sourceRefs).toContain('rds-failover');
    expect(step.badges['db-standby']).toEqual({ text: 'now primary', tone: 'good' });
  });
});
