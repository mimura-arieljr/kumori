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
