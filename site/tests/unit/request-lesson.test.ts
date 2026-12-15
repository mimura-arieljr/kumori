import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { diagramIssues, KNOWN_ISSUES } from '../../src/lib/diagram-lint';
import type { Lesson } from '../../src/lib/lesson-schema';
import { loadLessons } from '../../src/lib/load-lessons';

async function lesson(): Promise<Lesson> {
  const all = await loadLessons(resolve(process.cwd(), 'src/content/lessons'), resolve(process.cwd(), 'src/content/sources.yaml'));
  const found = all.find((l) => l.slug === 'request-through-aws');
  if (!found) throw new Error('request-through-aws lesson missing');
  return found;
}

// A node's 60 x 60 tile lies inside a frame's rect.
function inside(l: Lesson, nodeId: string, frameId: string): boolean {
  const n = l.diagram.nodes.find((x) => x.id === nodeId)!;
  const r = l.diagram.frames.find((x) => x.id === frameId)!.rect;
  return n.at.x - 30 >= r.x && n.at.x + 30 <= r.x + r.w && n.at.y - 30 >= r.y && n.at.y + 30 <= r.y + r.h;
}
function frameInside(l: Lesson, innerId: string, outerId: string): boolean {
  const a = l.diagram.frames.find((x) => x.id === innerId)!.rect;
  const b = l.diagram.frames.find((x) => x.id === outerId)!.rect;
  return a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
}
const hiddenIn = (l: Lesson, stepState: Record<string, string>, id: string) =>
  (stepState[id] ?? l.diagram.nodes.find((n) => n.id === id)?.defaultState ?? 'normal') === 'hidden';

describe('A request through AWS', () => {
  test('is a Security lesson with a lastChecked date', async () => {
    const l = await lesson();
    expect(l.pillar).toBe('Security');
    expect(l.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('has the 6 main steps in the agreed order', async () => {
    expect((await lesson()).steps.map((s) => s.id)).toEqual(['dns', 'into-vpc', 'pick-server', 'query-db', 'answer-back', 'recap']);
  });

  test('the load balancer is in the public subnets; servers and database in the private ones', async () => {
    const l = await lesson();
    expect(inside(l, 'alb', 'public')).toBe(true);
    for (const id of ['app1', 'app2', 'db']) expect(inside(l, id, 'private'), id).toBe(true);
    for (const id of ['users', 'dns', 'internet']) expect(inside(l, id, 'vpc'), id).toBe(false);
    expect(frameInside(l, 'public', 'vpc')).toBe(true);
    expect(frameInside(l, 'private', 'vpc')).toBe(true);
    expect(frameInside(l, 'vpc', 'region')).toBe(true);
    const kinds = Object.fromEntries(l.diagram.frames.map((f) => [f.id, f.kind]));
    expect(kinds).toMatchObject({ region: 'region', vpc: 'vpc', public: 'public-subnet', private: 'private-subnet' });
  });

  test('each subnet band says it stands for one subnet per Availability Zone', async () => {
    const l = await lesson();
    for (const id of ['public', 'private']) expect(l.diagram.frames.find((f) => f.id === id)!.label).toContain('one per Availability Zone');
  });

  test('"Anyone on the internet" is hidden in every main step', async () => {
    const l = await lesson();
    for (const s of l.steps) expect(hiddenIn(l, s.state, 'internet'), s.id).toBe(true);
  });

  test('the diagram passes the layout checks with no accepted issues', async () => {
    const l = await lesson();
    expect(diagramIssues(l.diagram)).toEqual([]);
    expect(KNOWN_ISSUES['request-through-aws']).toBeUndefined();
  });

  test('every step cites sources, and the key steps cite the agreed pages', async () => {
    const l = await lesson();
    for (const s of l.steps) expect(s.sourceRefs.length, s.id).toBeGreaterThan(0);
    const refs = (id: string) => l.steps.find((s) => s.id === id)!.sourceRefs;
    expect(refs('dns')).toContain('route53-elb');
    expect(refs('into-vpc')).toEqual(expect.arrayContaining(['elb-how-it-works', 'vpc-igw']));
    expect(refs('query-db')).toEqual(expect.arrayContaining(['rds-vpc-scenarios', 'vpc-sg-rules']));
  });

  test('times are labelled illustrative', async () => {
    const l = await lesson();
    expect(l.metrics.find((m) => m.id === 'elapsed')).toMatchObject({ label: 'Time so far (illustrative)', short: 'Time' });
    for (const s of l.steps) for (const n of s.numbers) if (/time|ms\b/i.test(`${n.label} ${n.value}`)) expect(n.kind, n.label).toBe('illustrative');
  });
});
