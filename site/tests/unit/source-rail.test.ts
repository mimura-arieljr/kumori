import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parseLesson } from '../../src/lib/lesson-schema';
import { loadLessons } from '../../src/lib/load-lessons';
import { sourceRail } from '../../src/lib/source-rail';
import { fixtureSources, rawFixture } from '../helpers';

function twoSourceLesson() {
  const raw = rawFixture();
  // Listed by first use: src-b 1, src-a 2, src-wa 3.
  const sources = fixtureSources();
  sources['src-b'] = { guide: 'Guide B', title: 'Source B', url: 'https://docs.aws.amazon.com/b' };
  raw.steps[0].sourceRefs = ['src-b'];
  raw.steps[1].sourceRefs = ['src-b', 'src-a'];
  raw.scenarios[0].steps[0].sourceRefs = ['src-a', 'src-wa'];
  return parseLesson(raw, sources);
}

describe('sourceRail', () => {
  test('main steps first, then one group per scenario', () => {
    const groups = sourceRail(twoSourceLesson(), { kind: 'main' }, 0);
    expect(groups.map((g) => [g.id, g.label])).toEqual([
      ['main', null],
      ['kill-app', 'Kill App 1'],
    ]);
    expect(groups[0].steps.map((s) => [s.n, s.title])).toEqual([
      [1, 'Normal traffic'],
      [2, 'Zone A fails'],
    ]);
    expect(groups[1].steps.map((s) => [s.n, s.title])).toEqual([[1, 'Fix it: App 1 dies']]);
  });

  test('lists sources in sourceRefs order with a fixed ref number from the sources list', () => {
    const groups = sourceRail(twoSourceLesson(), { kind: 'main' }, 0);
    expect(groups[0].steps[1].sources.map((s) => [s.source.id, s.ref])).toEqual([
      ['src-b', 1],
      ['src-a', 2],
    ]);
    expect(groups[1].steps[0].sources.map((s) => s.ref)).toEqual([2, 3]);
  });

  test('marks the current main step active', () => {
    const groups = sourceRail(twoSourceLesson(), { kind: 'main' }, 1);
    expect(groups.flatMap((g) => g.steps).filter((s) => s.active).map((s) => s.key)).toEqual(['main/s2']);
  });

  test('marks the current scenario step active, not the main step it returns to', () => {
    const groups = sourceRail(twoSourceLesson(), { kind: 'scenario', id: 'kill-app', returnTo: 1 }, 0);
    expect(groups.flatMap((g) => g.steps).filter((s) => s.active).map((s) => s.key)).toEqual(['kill-app/k1']);
  });

  test('az-failure: every source shows somewhere in the rail', async () => {
    const lesson = (await loadLessons(resolve(process.cwd(), 'src/content/lessons'), resolve(process.cwd(), 'src/content/sources.yaml'))).find((l) => l.slug === 'az-failure')!;
    const shown = new Set(
      sourceRail(lesson, { kind: 'main' }, 0).flatMap((g) => g.steps.flatMap((s) => s.sources.map((x) => x.source.id))),
    );
    expect([...shown].sort()).toEqual(lesson.sources.map((s) => s.id).sort());
  });
});
