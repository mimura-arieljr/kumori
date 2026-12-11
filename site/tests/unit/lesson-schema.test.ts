import { describe, expect, test } from 'vitest';
import { LessonValidationError, parseLesson } from '../../src/lib/lesson-schema';
import { rawFixture } from '../helpers';

function issuesFor(raw: unknown): string[] {
  try {
    parseLesson(raw);
  } catch (e) {
    if (e instanceof LessonValidationError) return e.issues;
    throw e;
  }
  throw new Error('expected parseLesson to throw');
}

describe('parseLesson', () => {
  test('accepts the valid fixture', () => {
    const lesson = parseLesson(rawFixture());
    expect(lesson.slug).toBe('valid-lesson');
    expect(lesson.steps[0].state).toEqual({});
    expect(lesson.steps[0].sourceRefs).toEqual([]);
  });

  test('rejects a docs number without a source', () => {
    const raw = rawFixture();
    delete raw.steps[1].numbers[0].source;
    expect(issuesFor(raw).join('\n')).toContain('docs number "Failover" needs a source');
  });

  test('rejects a source id that is not in sources', () => {
    const raw = rawFixture();
    raw.steps[1].numbers[0].source = 'nope';
    raw.steps[1].sourceRefs = ['ghost'];
    const text = issuesFor(raw).join('\n');
    expect(text).toContain('unknown source "nope"');
    expect(text).toContain('unknown source "ghost"');
  });

  test('rejects a highlight that is not an edge id', () => {
    const raw = rawFixture();
    raw.steps[0].highlight = ['users-lb', 'bogus'];
    expect(issuesFor(raw).join('\n')).toContain('unknown edge "bogus"');
  });

  test('rejects a state key that is not a node or zone id', () => {
    const raw = rawFixture();
    raw.steps[1].state = { mystery: 'down' };
    expect(issuesFor(raw).join('\n')).toContain('unknown node or zone "mystery"');
  });

  test('rejects an edge whose from/to is not a node id', () => {
    const raw = rawFixture();
    raw.diagram.edges[0].to = 'nowhere';
    expect(issuesFor(raw).join('\n')).toContain('unknown node "nowhere"');
  });

  test('rejects a node whose zone is not a zone id', () => {
    const raw = rawFixture();
    raw.diagram.nodes[2].zone = 'zone-z';
    expect(issuesFor(raw).join('\n')).toContain('unknown zone "zone-z"');
  });

  test('rejects duplicate step ids within a track', () => {
    const raw = rawFixture();
    raw.steps[1].id = 's1';
    expect(issuesFor(raw).join('\n')).toContain('duplicate step id "s1"');
  });

  test('rejects an em dash anywhere in the lesson text', () => {
    const raw = rawFixture();
    raw.steps[0].body = 'Requests flow \u2014 to both apps.';
    expect(issuesFor(raw).join('\n')).toContain('em dash in steps.0.body');
  });

  test('validates scenario steps with the same rules', () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].highlight = ['not-an-edge'];
    expect(issuesFor(raw).join('\n')).toContain('unknown edge "not-an-edge"');
  });

  test('collects all issues, not just the first', () => {
    const raw = rawFixture();
    raw.steps[0].highlight = ['bogus'];
    raw.diagram.nodes[2].zone = 'zone-z';
    expect(issuesFor(raw)).toHaveLength(2);
  });

  test('rejects a malformed lastChecked date', () => {
    const raw = rawFixture();
    raw.lastChecked = '11/12/2026';
    expect(issuesFor(raw).join('\n')).toContain('lastChecked');
  });
});

test('rejects an unknown icon name', () => {
  const raw = rawFixture();
  raw.diagram.nodes[0].icon = 'lambda';
  expect(issuesFor(raw).join('\n')).toContain('unknown icon "lambda"');
});
