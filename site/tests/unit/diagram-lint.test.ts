import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { edgeCurve, edgePath } from '../../src/components/player/geometry';
import { KNOWN_ISSUES, diagramIssues } from '../../src/lib/diagram-lint';
import type { Lesson } from '../../src/lib/lesson-schema';
import { loadLessons } from '../../src/lib/load-lessons';

type Diagram = Lesson['diagram'];
const node = (id: string, x: number, y: number, extra = {}) =>
  ({ id, label: id, icon: 'ec2', at: { x, y }, role: 'r', defaultState: 'normal', ...extra }) as Diagram['nodes'][number];
const frame = (id: string, kind: 'region' | 'zone' | 'group', x: number, y: number, w: number, h: number) =>
  ({ id, kind, label: id, rect: { x, y, w, h } }) as Diagram['frames'][number];
const edge = (id: string, from: string, to: string) => ({ id, from, to, style: 'flow' }) as Diagram['edges'][number];
const lint = (d: Partial<Diagram>) => diagramIssues({ frames: [], nodes: [], edges: [], ...d } as Diagram);

describe('diagram lint', () => {
  test('a tile off the canvas', () => {
    expect(lint({ nodes: [node('a', 10, 100)] })).toContain('node "a": tile is off the canvas');
  });

  test('a frame past the canvas', () => {
    expect(lint({ nodes: [node('a', 100, 100)], frames: [frame('z', 'zone', 900, 10, 100, 100)] })).toContain('frame "z": goes past the canvas');
  });

  test('overlapping tiles', () => {
    expect(lint({ nodes: [node('a', 100, 100), node('b', 140, 100)] })).toContain('nodes "a" and "b": tiles overlap');
  });

  test('a hidden node still counts for overlap, since it appears later', () => {
    expect(lint({ nodes: [node('a', 100, 100), node('b', 140, 100, { defaultState: 'hidden' })] })).toContain(
      'nodes "a" and "b": tiles overlap',
    );
  });

  test('a tile across a frame border', () => {
    expect(lint({ nodes: [node('a', 200, 100)], frames: [frame('z', 'zone', 210, 20, 300, 300)] })).toContain(
      'node "a": crosses the border of frame "z"',
    );
  });

  test('two zones partly overlapping', () => {
    expect(
      lint({ nodes: [node('a', 600, 450)], frames: [frame('z1', 'zone', 100, 100, 300, 200), frame('z2', 'zone', 300, 150, 300, 200)] }),
    ).toContain('frames "z1" and "z2": partly overlap');
  });

  test('an edge through a third node', () => {
    const nodes = [node('a', 100, 300), node('c', 300, 300), node('b', 500, 300)];
    expect(lint({ nodes, edges: [edge('e', 'a', 'b')] })).toContain('edge "e": passes through node "c"');
  });

  test('no false alarms: a tile touching a border from inside, a group across two zones, nesting', () => {
    const issues = lint({
      nodes: [node('a', 130, 130), node('b', 470, 130)],
      frames: [
        frame('r', 'region', 50, 50, 600, 400),
        frame('z1', 'zone', 100, 100, 250, 300),
        frame('z2', 'zone', 360, 100, 250, 300),
        frame('g', 'group', 95, 95, 410, 210),
      ],
      edges: [edge('e', 'a', 'b')],
    });
    expect(issues).toEqual([]);
  });

  test('the az-failure diagram has only its known crossings (to fix in a redraw)', async () => {
    const lesson = (await loadLessons(resolve(process.cwd(), 'src/content/lessons'))).find((l) => l.slug === 'az-failure')!;
    expect(diagramIssues(lesson.diagram).sort()).toEqual([...KNOWN_ISSUES['az-failure']].sort());
  });

  test('edgeCurve gives the points edgePath draws', () => {
    const [s, c1, c2, e] = edgeCurve({ x: 332, y: 270 }, { x: 520, y: 100 }, 'below');
    const n = (v: number) => Math.round(v * 10) / 10;
    expect(edgePath({ x: 332, y: 270 }, { x: 520, y: 100 }, 'below')).toBe(
      `M${n(s.x)},${n(s.y)} C${n(c1.x)},${n(c1.y)} ${n(c2.x)},${n(c2.y)} ${n(e.x)},${n(e.y)}`,
    );
  });
});
