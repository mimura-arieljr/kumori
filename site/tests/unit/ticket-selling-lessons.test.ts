import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadLessons } from '../../src/lib/load-lessons';

async function lesson(slug: string) {
  const lessons = await loadLessons(resolve(process.cwd(), 'src/content/lessons'), resolve(process.cwd(), 'src/content/sources.yaml'));
  const found = lessons.find((l) => l.slug === slug);
  if (!found) throw new Error(`${slug} lesson missing`);
  return found;
}

describe('Ticket selling, part 1', () => {
  test('is a part: no pillar, no scenarios, steps in the agreed order', async () => {
    const l = await lesson('ticket-selling-1-requirements');
    expect(l.pillar).toBeUndefined();
    expect(l.scenarios).toEqual([]);
    expect(l.steps.map((s) => s.id)).toEqual(['brief', 'must-do', 'must-hold', 'out-of-scope', 'the-rush', 'peak-vs-normal', 'hard-parts']);
  });

  test('every number without a source is illustrative', async () => {
    const l = await lesson('ticket-selling-1-requirements');
    for (const n of l.steps.flatMap((s) => s.numbers)) if (!n.source) expect(n.kind).toBe('illustrative');
  });
});

describe('Ticket selling, part 2', () => {
  test('is a part: no pillar, no scenarios, steps in the agreed order', async () => {
    const l = await lesson('ticket-selling-2-v1-design');
    expect(l.pillar).toBeUndefined();
    expect(l.scenarios).toEqual([]);
    expect(l.steps.map((s) => s.id)).toEqual(['the-v1', 'seat-map', 'hold-a-seat', 'which-database', 'pay', 'confirm', 'which-compute']);
  });

  test('picks RDS and EC2 in its trade-offs', async () => {
    const l = await lesson('ticket-selling-2-v1-design');
    const chosen = (id: string) => l.steps.find((s) => s.id === id)?.tradeoff?.options.find((o) => o.chosen)?.name;
    expect(chosen('which-database')).toMatch(/RDS/);
    expect(chosen('which-compute')).toMatch(/EC2/);
  });

  test('uses only the existing service icons', async () => {
    const l = await lesson('ticket-selling-2-v1-design');
    const allowed = ['users', 'office-building', 'route53', 'alb', 'ec2', 'auto-scaling', 'rds'];
    for (const n of l.diagram.nodes) expect(allowed).toContain(n.icon);
    for (const f of l.diagram.frames) if (f.icon) expect(allowed).toContain(f.icon);
  });

  test('shows the payment provider outside AWS, called on the pay step', async () => {
    const l = await lesson('ticket-selling-2-v1-design');
    const payment = l.diagram.nodes.find((n) => n.id === 'payment')!;
    expect(payment.icon).toBe('office-building');
    const region = l.diagram.frames.find((f) => f.kind === 'region')!;
    expect(payment.at.x).toBeLessThan(region.rect.x);
    const edge = l.diagram.edges.find((e) => e.to === 'payment')!;
    expect(l.steps.find((s) => s.id === 'pay')!.highlight).toContain(edge.id);
  });
});

describe('Ticket selling, part 3', () => {
  const slug = 'ticket-selling-3-scale-it';
  const order = ['what-breaks', 'scale-early', 'cloudfront', 'cache-seat-map', 'waiting-room', 'hold-and-pay', 'queue-after-pay', 'the-scaled-design'];

  test('is a part: no pillar, no scenarios, steps in the agreed order', async () => {
    const l = await lesson(slug);
    expect(l.pillar).toBeUndefined();
    expect(l.scenarios).toEqual([]);
    expect(l.steps.map((s) => s.id)).toEqual(order);
  });

  test('new boxes appear on their own step and stay', async () => {
    const l = await lesson(slug);
    const firstShown = { cdn: 'cloudfront', 'waiting-room': 'waiting-room', queue: 'queue-after-pay', worker: 'queue-after-pay' };
    for (const [id, from] of Object.entries(firstShown)) {
      const node = l.diagram.nodes.find((n) => n.id === id)!;
      expect(node.defaultState, id).toBe('hidden');
      l.steps.forEach((s, i) => {
        const shown = (s.state[id] ?? node.defaultState) !== 'hidden';
        expect(shown, `${id} on ${s.id}`).toBe(i >= order.indexOf(from));
      });
    }
  });

  test('the direct line to the load balancer goes once CloudFront is in front', async () => {
    const l = await lesson(slug);
    l.steps.forEach((s, i) => {
      expect(s.state['fans-lb'] === 'hidden', s.id).toBe(i >= order.indexOf('cloudfront'));
    });
  });

  test('picks a CloudFront cache and a queue in its trade-offs', async () => {
    const l = await lesson(slug);
    const chosen = (id: string) => l.steps.find((s) => s.id === id)?.tradeoff?.options.find((o) => o.chosen)?.name;
    expect(chosen('cache-seat-map')).toMatch(/CloudFront/);
    expect(chosen('queue-after-pay')).toMatch(/queue/i);
  });

  test('the cache does not decide the seat', async () => {
    const l = await lesson(slug);
    const step = l.steps.find((s) => s.id === 'cache-seat-map')!;
    expect(step.metrics.seat.value).toBe('Free');
    expect(step.body).toMatch(/refus/i);
  });

  test('the warm-up claim stays within the source', async () => {
    const l = await lesson(slug);
    expect(l.steps.find((s) => s.id === 'what-breaks')!.body).not.toMatch(/counts it/);
  });

  test('the cache step does not send map loads on to the database', async () => {
    const l = await lesson(slug);
    const highlight = l.steps.find((s) => s.id === 'cache-seat-map')!.highlight;
    expect(highlight).not.toContain('app-a-db');
    expect(highlight).not.toContain('cdn-lb');
  });

  test('every number without a source is illustrative', async () => {
    const l = await lesson(slug);
    for (const n of l.steps.flatMap((s) => s.numbers)) if (!n.source) expect(n.kind).toBe('illustrative');
  });
});

describe('Ticket selling, part 4', () => {
  const slug = 'ticket-selling-4-break-it';
  const fixes: Record<string, [string, string, string]> = {
    'double-sale': ['wa-rel06-bp01', 'wa-ops04-bp02', 'wa-rel08-bp02'],
    'retry-twice': ['wa-rel06-bp02', 'wa-retries', 'wa-idempotent'],
    'lose-zone': ['wa-monitor', 'wa-failover', 'wa-rel11-bp05'],
    'skip-the-line': ['wa-sec04-bp01', 'wa-sec05-bp02', 'wa-sec05-bp03'],
  };

  test('is a part: no pillar, main steps the-design and where-it-breaks', async () => {
    const l = await lesson(slug);
    expect(l.pillar).toBeUndefined();
    expect(l.steps.map((s) => s.id)).toEqual(['the-design', 'where-it-breaks']);
  });

  test('has the four scenarios in order', async () => {
    const l = await lesson(slug);
    expect(l.scenarios.map((s) => s.id)).toEqual(Object.keys(fixes));
  });

  test('each scenario ends with a Fix it step', async () => {
    const l = await lesson(slug);
    for (const sc of l.scenarios) {
      const last = sc.steps.at(-1)!;
      expect(last.fix, sc.id).toBeDefined();
      expect(last.title, sc.id).toMatch(/^Fix it: /);
    }
  });

  test('fix rows cite the agreed practices', async () => {
    const l = await lesson(slug);
    for (const sc of l.scenarios) {
      const fix = sc.steps.at(-1)!.fix!;
      expect([fix.detect.source, fix.recover.source, fix.prevent.source], sc.id).toEqual(fixes[sc.id]);
    }
  });

  test('scripted buyers appear only when skipping the line', async () => {
    const l = await lesson(slug);
    const bots = l.diagram.nodes.find((n) => n.id === 'bots')!;
    expect(bots.defaultState).toBe('hidden');
    const tracks = [{ id: 'main', steps: l.steps }, ...l.scenarios];
    for (const t of tracks) {
      for (const s of t.steps) {
        const shown = (s.state.bots ?? bots.defaultState) !== 'hidden';
        expect(shown, `${t.id}/${s.id}`).toBe(t.id === 'skip-the-line');
      }
    }
  });

  test("App B's line to the standby shows only once the standby takes over", async () => {
    const l = await lesson(slug);
    const tracks = [{ id: 'main', steps: l.steps }, ...l.scenarios];
    for (const t of tracks) {
      for (const s of t.steps) {
        const after = t.id === 'lose-zone' && s.id !== 'zone-a-dark';
        expect(s.state['app-b-standby'] === 'hidden', `${t.id}/${s.id}`).toBe(!after);
      }
    }
  });

  test('the side door is closed in the skip-the-line fix', async () => {
    const l = await lesson(slug);
    const steps = l.scenarios.find((sc) => sc.id === 'skip-the-line')!.steps;
    expect(steps.at(-1)!.state['bots-lb']).toBe('hidden');
    expect(steps[0].state['bots-lb']).toBeUndefined();
  });

  const step = async (sc: string, id: string) => (await lesson(slug)).scenarios.find((x) => x.id === sc)!.steps.find((x) => x.id === id)!;

  test('the failover time is a docs number from the RDS failover page', async () => {
    const s = await step('lose-zone', 'standby-takes-over');
    const n = s.numbers.find((x) => /failover/i.test(x.label))!;
    expect(n.kind).toBe('docs');
    expect(n.source).toBe('rds-failover');
  });

  test('zone failure steps cite the services they rely on', async () => {
    expect((await step('lose-zone', 'zone-a-dark')).sourceRefs).toEqual(expect.arrayContaining(['alb-health', 'rds-multiaz', 'rds-failover']));
    expect((await step('lose-zone', 'lose-zone-fix')).sourceRefs).toEqual(expect.arrayContaining(['alb-health', 'rds-failover']));
  });

  test('the retry fix stays inside its practices', async () => {
    const fix = (await step('retry-twice', 'retry-twice-fix')).fix!;
    expect(fix.recover.text).not.toMatch(/refund/i);
    expect(fix.recover.text).toMatch(/same (payment )?id/i);
    // The ticket check must be one conditional write, not check-then-create.
    expect(fix.prevent.text).toMatch(/one write/i);
  });

  test('the CAPTCHA makes scripts harder, not impossible', async () => {
    const fix = (await step('skip-the-line', 'skip-the-line-fix')).fix!;
    expect(fix.prevent.text).not.toMatch(/cannot/i);
  });

  test('the lost zone loses no sales', async () => {
    const l = await lesson(slug);
    for (const s of l.scenarios.find((sc) => sc.id === 'lose-zone')!.steps) expect(s.metrics.seat.value, s.id).not.toMatch(/lost|free/i);
  });

  test('every number without a source is illustrative', async () => {
    const l = await lesson(slug);
    const all = [...l.steps, ...l.scenarios.flatMap((sc) => sc.steps)];
    for (const n of all.flatMap((s) => s.numbers)) if (!n.source) expect(n.kind).toBe('illustrative');
  });
});

describe('Ticket selling, part 5', () => {
  const slug = 'ticket-selling-5-run-it';
  const tracks = async () => {
    const l = await lesson(slug);
    return [{ id: 'main', steps: l.steps }, ...l.scenarios];
  };

  test('is a part: no pillar, main steps in order', async () => {
    const l = await lesson(slug);
    expect(l.pillar).toBeUndefined();
    expect(l.steps.map((s) => s.id)).toEqual(['sale-day', 'load-test', 'cost', 'alarms', 'runbook', 'the-whole-system']);
  });

  test('one scenario, ending with the agreed Fix it practices', async () => {
    const l = await lesson(slug);
    expect(l.scenarios.map((s) => s.id)).toEqual(['queue-falls-behind']);
    const last = l.scenarios[0].steps.at(-1)!;
    expect(last.title).toMatch(/^Fix it: /);
    expect([last.fix!.detect.source, last.fix!.recover.source, last.fix!.prevent.source]).toEqual(['wa-ops06-bp01', 'wa-ops05-bp01', 'wa-load-test']);
  });

  test('states no prices', async () => {
    for (const t of await tracks()) {
      for (const s of t.steps) {
        const text = [s.body, ...s.numbers.map((n) => n.value), ...(s.changes ?? []).map((c) => `${c.label} ${c.status}`), ...(s.fix ? [s.fix.detect.text, s.fix.recover.text, s.fix.prevent.text] : [])].join(' ');
        expect(text, `${t.id}/${s.id}`).not.toMatch(/\$|USD|dollar/i);
      }
    }
  });

  test('CloudWatch has no lines and appears from the alarms step on', async () => {
    const l = await lesson(slug);
    expect(l.diagram.edges.filter((e) => e.from === 'cloudwatch' || e.to === 'cloudwatch')).toEqual([]);
    const cw = l.diagram.nodes.find((n) => n.id === 'cloudwatch')!;
    const shown = (s: { state: Record<string, string> }) => (s.state.cloudwatch ?? cw.defaultState) !== 'hidden';
    const from = l.steps.findIndex((s) => s.id === 'alarms');
    l.steps.forEach((s, i) => expect(shown(s), s.id).toBe(i >= from));
    for (const s of l.scenarios[0].steps) expect(shown(s), s.id).toBe(true);
  });

  test('the cost step cites the calculator and the budget, and says budgets are not live', async () => {
    const s = (await lesson(slug)).steps.find((x) => x.id === 'cost')!;
    expect(s.sourceRefs).toEqual(expect.arrayContaining(['pricing-calculator', 'budgets', 'wa-cost01-bp01']));
    expect(s.body).toMatch(/times a day/);
  });

  test('the cost step names the two cost drivers, from their pages', async () => {
    const s = (await lesson(slug)).steps.find((x) => x.id === 'cost')!;
    expect(s.sourceRefs).toEqual(expect.arrayContaining(['ec2-billing', 'lambda-cost']));
    expect(s.body).toMatch(/while they run/);
    expect(s.body).toMatch(/per request/);
  });

  test('alarms link to runbook steps; nothing claims they open them', async () => {
    for (const t of await tracks()) for (const s of t.steps) {
      const text = [s.body, ...(s.changes ?? []).map((c) => `${c.label} ${c.status}`)].join(' ');
      expect(text, `${t.id}/${s.id}`).not.toMatch(/opens its runbook/);
    }
  });

  test('the runbook step does not badge an original server as added', async () => {
    const s = (await lesson(slug)).steps.find((x) => x.id === 'runbook')!;
    expect(Object.keys(s.badges ?? {})).not.toEqual(expect.arrayContaining(['app-a']));
    expect(Object.keys(s.badges ?? {})).not.toEqual(expect.arrayContaining(['app-b']));
  });

  test('every number without a source is illustrative', async () => {
    for (const t of await tracks()) for (const n of t.steps.flatMap((s) => s.numbers)) if (!n.source) expect(n.kind).toBe('illustrative');
  });
});
