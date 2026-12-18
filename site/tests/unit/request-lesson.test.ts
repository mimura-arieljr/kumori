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

  describe('Break it scenarios', () => {
    const scenario = async (id: string) => (await lesson()).scenarios.find((x) => x.id === id)!;
    const fixOf = async (id: string) => {
      const steps = (await scenario(id)).steps;
      const last = steps[steps.length - 1];
      expect(last.title.startsWith('Fix it: '), last.title).toBe(true);
      return last.fix!;
    };

    test('are the three agreed scenarios, in order', async () => {
      expect((await lesson()).scenarios.map((x) => x.id)).toEqual(['db-rule-removed', 'bad-release', 'db-public']);
    });

    test('each has 2 to 3 steps before its Fix it step', async () => {
      for (const x of (await lesson()).scenarios) {
        expect(x.steps.length, x.id).toBeGreaterThanOrEqual(3);
        expect(x.steps.length, x.id).toBeLessThanOrEqual(4);
      }
    });

    test('fix rows cite the agreed practices', async () => {
      expect(await fixOf('db-rule-removed')).toMatchObject({ detect: { source: 'wa-monitor' }, recover: { source: 'wa-rel08-bp05' }, prevent: { source: 'wa-sec05-bp02' } });
      expect(await fixOf('bad-release')).toMatchObject({ detect: { source: 'wa-monitor' }, recover: { source: 'wa-ops04-bp02' }, prevent: { source: 'wa-ops04-bp01' } });
      const c = await fixOf('db-public');
      expect(c.prevent.source).toBe('wa-sec05-bp01');
      expect(c.detect.source).toMatch(/^wa-/);
      expect(c.recover.source).toMatch(/^wa-/);
    });

    test('a bad release cites health checks and troubleshooting, and users do not get a 503', async () => {
      const steps = (await scenario('bad-release')).steps;
      const refs = steps.flatMap((x) => x.sourceRefs);
      expect(refs).toEqual(expect.arrayContaining(['alb-health', 'elb-troubleshooting']));
      for (const x of steps) {
        const key = x.keyIdea ? x.keyIdea.before + x.keyIdea.emphasis + x.keyIdea.after : '';
        const text = [x.body, key, ...x.changes.map((c) => `${c.label} ${c.status}`), ...Object.values(x.badges).map((b) => b.text)].join(' ');
        if (text.includes('503')) expect(text, x.id).toMatch(/not (a )?503/);
      }
    });

    test('"Anyone on the internet" shows only when the database is public', async () => {
      const l = await lesson();
      for (const x of l.scenarios) {
        const shown = x.steps.filter((st) => !hiddenIn(l, st.state, 'internet'));
        if (x.id === 'db-public') expect(shown.length).toBeGreaterThan(0);
        else expect(shown.map((st) => st.id), x.id).toEqual([]);
      }
    });

    test('the database is made public by routing its own subnets to the internet, not by moving it', async () => {
      const step = (await scenario('db-public')).steps.find((x) => x.id === 'made-public')!;
      const text = [step.body, ...step.changes.map((c) => `${c.label} ${c.status}`)].join(' ');
      expect(text).not.toMatch(/move/i);
      expect(step.body).toMatch(/route table/);
    });

    test('a removed rule leaves the database itself running', async () => {
      for (const st of (await scenario('db-rule-removed')).steps) expect(st.state.db, st.id).not.toBe('down');
    });

    test('pages fail only on new database connections, matching the step before', async () => {
      const step = (await scenario('db-rule-removed')).steps.find((x) => x.id === 'pages-fail')!;
      const text = [step.body, ...step.changes.map((c) => `${c.label} ${c.status}`)].join(' ');
      expect(text).not.toMatch(/every page/i);
      expect(text).toMatch(/new (database )?connection/i);
    });

    test('the public database scenario cites the RDS VPC page and the AWS Config rule', async () => {
      const refs = (await scenario('db-public')).steps.flatMap((x) => x.sourceRefs);
      expect(refs).toEqual(expect.arrayContaining(['rds-vpc-working', 'config-rds-public']));
    });
  });
});
