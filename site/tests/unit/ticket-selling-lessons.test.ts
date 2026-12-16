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
