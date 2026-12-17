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
