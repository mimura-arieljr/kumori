import { describe, expect, test } from 'vitest';
import { LessonValidationError, parseLesson, WA_PRACTICE_URL } from '../../src/lib/lesson-schema';
import { KNOWN_ISSUES, knownIssueProblems } from '../../src/lib/diagram-lint';
import { fixtureSources, rawFixture } from '../helpers';

function issuesFor(raw: unknown, sources = fixtureSources()): string[] {
  try {
    parseLesson(raw, sources);
  } catch (e) {
    if (e instanceof LessonValidationError) return e.issues;
    throw e;
  }
  throw new Error('expected parseLesson to throw');
}

describe('parseLesson', () => {
  test('accepts the valid fixture', () => {
    const lesson = parseLesson(rawFixture(), fixtureSources());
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

  test('step and scenario ids must be URL-safe (they become anchors)', () => {
    const raw = rawFixture();
    raw.steps[0].id = 'Step One';
    raw.scenarios[0].id = 'kill#app';
    const text = issuesFor(raw).join('\n');
    expect(text).toContain('steps.0.id');
    expect(text).toContain('scenarios.0.id');
  });

  test('derives sources in first-use order, main track then scenarios', () => {
    const raw = rawFixture();
    const sources = fixtureSources();
    sources['src-b'] = { guide: 'Guide B', title: 'Source B', url: 'https://docs.aws.amazon.com/b' };
    raw.scenarios[0].steps[0].sourceRefs.push('src-b');
    const lesson = parseLesson(raw, sources);
    expect(lesson.sources.map((s) => s.id)).toEqual(['src-a', 'src-wa', 'src-b']);
    expect(lesson.sources[2]).toEqual({ id: 'src-b', guide: 'Guide B', title: 'Source B', url: 'https://docs.aws.amazon.com/b' });
  });

  test('lists a scenario-only source after the main track', () => {
    const raw = rawFixture();
    const sources = fixtureSources();
    sources['src-z'] = { guide: 'Guide Z', title: 'Scenario only', url: 'https://docs.aws.amazon.com/z' };
    raw.scenarios[0].steps[0].sourceRefs = ['src-z', ...raw.scenarios[0].steps[0].sourceRefs];
    // src-a is cited on the main track, so it stays first.
    expect(parseLesson(raw, sources).sources.map((s) => s.id)).toEqual(['src-a', 'src-z', 'src-wa']);
  });

  test('rejects a leftover sources list', () => {
    const raw = rawFixture();
    raw.sources = [];
    expect(issuesFor(raw).join('\n')).toContain('sources: move these to src/content/sources.yaml and cite them by id');
  });

  test('rejects a source listed twice in one step', () => {
    const raw = rawFixture();
    raw.steps[1].sourceRefs = ['src-a', 'src-a'];
    expect(issuesFor(raw).join('\n')).toContain('duplicate main step "s2" sourceRefs id "src-a"');
  });

  test("rejects a number whose source is not in its step's sourceRefs", () => {
    const raw = rawFixture();
    raw.steps[1].sourceRefs = [];
    expect(issuesFor(raw).join('\n')).toContain('main step "s2": number "Failover" cites "src-a" but sourceRefs does not');
  });

  test('rejects a highlight that is not an edge id', () => {
    const raw = rawFixture();
    raw.steps[0].highlight = ['users-lb', 'bogus'];
    expect(issuesFor(raw).join('\n')).toContain('unknown edge "bogus"');
  });

  test('rejects a state key that is not a node or frame id', () => {
    const raw = rawFixture();
    raw.steps[1].state = { mystery: 'down' };
    expect(issuesFor(raw).join('\n')).toContain('unknown node or frame "mystery"');
  });

  test('a step can hide a line', () => {
    const raw = rawFixture();
    raw.steps[1].state = { 'users-lb': 'hidden' };
    expect(parseLesson(raw, fixtureSources()).steps[1].state['users-lb']).toBe('hidden');
  });

  test('a line can only be normal or hidden', () => {
    const raw = rawFixture();
    raw.steps[1].state = { 'users-lb': 'down' };
    expect(issuesFor(raw).join('\n')).toContain('line "users-lb" can only be normal or hidden');
  });

  test('accepts a state key that names a frame', () => {
    const lesson = parseLesson(rawFixture(), fixtureSources());
    expect(lesson.steps[1].state['zone-a']).toBe('down');
  });

  test('rejects an edge whose from/to is not a node id', () => {
    const raw = rawFixture();
    raw.diagram.edges[0].to = 'nowhere';
    expect(issuesFor(raw).join('\n')).toContain('unknown node "nowhere"');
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
    raw.steps[0].sourceRefs = ['ghost'];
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
  raw.diagram.nodes[0].icon = 'kinesis';
  expect(issuesFor(raw).join('\n')).toContain('unknown icon "kinesis"');
});

describe('schema v2', () => {
  test('fills defaults for the new step fields and edge style', () => {
    const lesson = parseLesson(rawFixture(), fixtureSources());
    expect(lesson.steps[0].changes).toEqual([]);
    expect(lesson.steps[0].badges).toEqual({});
    expect(lesson.diagram.edges[0].style).toBe('flow');
    expect(lesson.diagram.edges[3].style).toBe('sync');
    expect(lesson.diagram.edges[2].bend).toBe('below');
    expect(lesson.steps[1].tag).toEqual({ label: 'Failure', tone: 'bad' });
    expect(lesson.metrics).toEqual([{ id: 'up', label: 'Zones up' }]);
    expect(lesson.cover).toBe('s2');
  });

  test('rejects a badge on an unknown node', () => {
    const raw = rawFixture();
    raw.steps[0].badges = { x: { text: 'hi' } };
    expect(issuesFor(raw).join('\n')).toContain('badge on unknown node "x"');
  });

  test('rejects a badge on a frame', () => {
    const raw = rawFixture();
    raw.steps[0].badges = { 'zone-a': { text: 'hi' } };
    expect(issuesFor(raw).join('\n')).toContain('badge on unknown node "zone-a"');
  });

  test('rejects a step that lacks a declared metric, in any track', () => {
    const raw = rawFixture();
    delete raw.steps[1].metrics.up;
    delete raw.scenarios[0].steps[0].metrics;
    const text = issuesFor(raw).join('\n');
    expect(text).toContain('step "s2": missing metric "up"');
    expect(text).toContain('step "k1": missing metric "up"');
  });

  test('rejects a value for an undeclared metric', () => {
    const raw = rawFixture();
    raw.steps[0].metrics.zzz = { value: 'x' };
    expect(issuesFor(raw).join('\n')).toContain('unknown metric "zzz"');
  });

  test('rejects a cover that is not a main step', () => {
    const raw = rawFixture();
    raw.cover = 'nope';
    expect(issuesFor(raw).join('\n')).toContain('cover: unknown main step "nope"');
  });

  test.each([
    ['node', (r: any) => r.diagram.nodes.push({ ...r.diagram.nodes[2] }), 'app1'],
    ['edge', (r: any) => r.diagram.edges.push({ ...r.diagram.edges[0] }), 'users-lb'],
    ['frame', (r: any) => r.diagram.frames.push({ ...r.diagram.frames[1] }), 'zone-a'],
    ['scenario', (r: any) => r.scenarios.push(structuredClone(r.scenarios[0])), 'kill-app'],
    ['metric', (r: any) => r.metrics.push({ ...r.metrics[0] }), 'up'],
  ])('rejects a duplicate %s id', (kind, mutate, dup) => {
    const raw = rawFixture();
    mutate(raw);
    expect(issuesFor(raw).join('\n')).toContain(`duplicate ${kind} id "${dup}"`);
  });

  test('reserves the scenario id "main"', () => {
    const raw = rawFixture();
    raw.scenarios[0].id = 'main';
    expect(issuesFor(raw).join('\n')).toContain('scenario id "main" is reserved');
  });

  test('requires a role on every node', () => {
    const raw = rawFixture();
    delete raw.diagram.nodes[0].role;
    expect(issuesFor(raw).join('\n')).toContain('diagram.nodes.0.role');
  });

  test('keeps node positions inside the 960 x 540 canvas', () => {
    const raw = rawFixture();
    raw.diagram.nodes[0].at.x = 1000;
    raw.diagram.nodes[1].at.y = 600;
    const text = issuesFor(raw).join('\n');
    expect(text).toContain('diagram.nodes.0.at.x');
    expect(text).toContain('diagram.nodes.1.at.y');
  });

  test('a node badgeSide must be left, right or below', () => {
    const raw = rawFixture();
    raw.diagram.nodes[0].badgeSide = 'above';
    expect(issuesFor(raw).join('\n')).toContain('diagram.nodes.0.badgeSide');
  });

  test('a metric may have a short label', () => {
    const raw = rawFixture();
    raw.metrics[0].short = 'Up';
    expect(parseLesson(raw, fixtureSources()).metrics[0].short).toBe('Up');
    raw.metrics[0].short = '';
    expect(issuesFor(raw).join('\n')).toContain('metrics.0.short');
  });
});


describe('fix steps', () => {
  const fix = () => ({
    detect: { text: 'Alarm.', source: 'src-a' },
    recover: { text: 'Replace.', source: 'src-a' },
    prevent: { text: 'Test.', source: 'src-a' },
  });

  test('the valid fixture keeps its fix on the scenario last step', () => {
    expect(parseLesson(rawFixture(), fixtureSources()).scenarios[0].steps[0].fix?.detect.source).toBe('src-wa');
  });

  test('rejects fix on a main step', () => {
    const raw = rawFixture();
    raw.steps[0].sourceRefs = ['src-a'];
    raw.steps[0].fix = fix();
    expect(issuesFor(raw).join('\n')).toContain('main step "s1": fix belongs only on a scenario\'s last step');
  });

  test('rejects fix on a scenario step that is not last', () => {
    const raw = rawFixture();
    raw.scenarios[0].steps.push({ ...structuredClone(raw.scenarios[0].steps[0]), id: 'k2' });
    expect(issuesFor(raw).join('\n')).toContain('scenario "kill-app" step "k1": fix belongs only on a scenario\'s last step');
  });

  test('rejects a scenario whose last step has no fix', () => {
    const raw = rawFixture();
    delete raw.scenarios[0].steps[0].fix;
    expect(issuesFor(raw).join('\n')).toContain('scenario "kill-app": last step "k1" needs a fix');
  });

  test('rejects a fix row with an unknown source', () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].fix.detect.source = 'nope';
    expect(issuesFor(raw).join('\n')).toContain('scenario "kill-app" step "k1": fix detect cites unknown source "nope"');
  });

  test("rejects a fix row whose source is not in the step's sourceRefs", () => {
    const raw = rawFixture();
    const sources = fixtureSources();
    sources['src-b'] = { guide: 'Guide B', title: 'Source B', url: 'https://docs.aws.amazon.com/b' };
    raw.steps[0].sourceRefs = ['src-b'];
    raw.scenarios[0].steps[0].fix.recover.source = 'src-b';
    expect(issuesFor(raw, sources).join('\n')).toContain('scenario "kill-app" step "k1": fix recover cites "src-b" but sourceRefs does not');
  });

  test('rejects a fix missing a phase', () => {
    const raw = rawFixture();
    delete raw.scenarios[0].steps[0].fix.prevent;
    expect(issuesFor(raw).join('\n')).toContain('fix.prevent');
  });
});

describe('content rules', () => {
  const utc = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);

  test('rejects a fix step without the Fix tag', () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].tag = { label: 'Recovery', tone: 'good' };
    expect(issuesFor(raw).join('\n')).toContain('scenario "kill-app" step "k1": a fix step needs tag { label: Fix, tone: good }');
  });

  test('rejects a fix step title without "Fix it: "', () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].title = 'App 1 dies';
    expect(issuesFor(raw).join('\n')).toContain('scenario "kill-app" step "k1": a fix step title starts with "Fix it: "');
  });

  test('rejects a fix row citing a page that is not a Well-Architected best practice', () => {
    const raw = rawFixture();
    raw.scenarios[0].steps[0].fix.detect.source = 'src-a';
    expect(issuesFor(raw).join('\n')).toContain('scenario "kill-app" step "k1": fix detect must cite a Well-Architected best practice page');
  });

  test('frames can be a VPC and its public and private subnets', () => {
    const raw = rawFixture();
    raw.diagram.frames.push(
      { id: 'vpc', kind: 'vpc', label: 'VPC', rect: { x: 2, y: 2, w: 950, h: 530 } },
      { id: 'pub', kind: 'public-subnet', label: 'Public', rect: { x: 900, y: 10, w: 40, h: 40 } },
      { id: 'priv', kind: 'private-subnet', label: 'Private', rect: { x: 900, y: 60, w: 40, h: 40 } },
    );
    expect(parseLesson(raw, fixtureSources()).diagram.frames.slice(-3).map((f) => f.kind)).toEqual(['vpc', 'public-subnet', 'private-subnet']);
    raw.diagram.frames[raw.diagram.frames.length - 1].kind = 'subnet';
    expect(() => parseLesson(raw, fixtureSources())).toThrow();
  });

  test('a fix row may cite a practice from any part of the framework', () => {
    const base = 'https://docs.aws.amazon.com/wellarchitected/latest/framework/';
    for (const id of ['rel11-bp01', 'sec05-bp02', 'ops04-bp01', 'perf02-bp03', 'cost07-bp01', 'sus02-bp01', 'fnd05-bp01']) {
      expect(WA_PRACTICE_URL.test(`${base}${id}.html`), id).toBe(true);
    }
    // A question page or a pillar's own page is not a best practice.
    for (const url of [`${base}sec05.html`, 'https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/sec_network.html', `${base}abc05-bp01.html`]) {
      expect(WA_PRACTICE_URL.test(url), url).toBe(false);
    }
  });

  test('allows lastChecked one day ahead of UTC (Sydney time)', () => {
    const raw = rawFixture();
    raw.lastChecked = utc(1);
    expect(() => parseLesson(raw, fixtureSources())).not.toThrow();
  });

  test('rejects lastChecked two days ahead', () => {
    const raw = rawFixture();
    raw.lastChecked = utc(2);
    expect(issuesFor(raw).join('\n')).toContain('lastChecked is in the future');
  });
});

describe('diagram lint in the lesson checks', () => {
  test('a layout mistake fails the lesson', () => {
    const raw = rawFixture();
    raw.diagram.nodes[1].at = { ...raw.diagram.nodes[0].at, x: raw.diagram.nodes[0].at.x + 20 };
    expect(issuesFor(raw).join('\n')).toMatch(/tiles overlap/);
  });

  test('a known issue that no longer happens must be removed from the list', () => {
    expect(knownIssueProblems('az-failure', [])[0]).toMatch(/known diagram issue no longer happens, remove it from KNOWN_ISSUES/);
  });

  test('known issues are allowed, others still fail', () => {
    const known = KNOWN_ISSUES['az-failure'];
    expect(knownIssueProblems('az-failure', [...known])).toEqual([]);
    expect(knownIssueProblems('az-failure', [...known, 'nodes "a" and "b": tiles overlap'])).toEqual(['nodes "a" and "b": tiles overlap']);
  });
});

describe('trade-offs', () => {
  const withTradeoff = (options: unknown[]) => {
    const raw = rawFixture();
    raw.steps[0].tradeoff = { question: 'Where do seat holds live?', options };
    return raw;
  };
  const opt = (name: string, chosen?: boolean) => ({ name, pro: `${name} pro.`, con: `${name} con.`, ...(chosen ? { chosen } : {}) });

  test('accepts a trade-off with one chosen option', () => {
    const lesson = parseLesson(withTradeoff([opt('RDS', true), opt('DynamoDB')]), fixtureSources());
    expect(lesson.steps[0].tradeoff?.options.map((o) => o.chosen)).toEqual([true, false]);
  });

  test('rejects one option', () => {
    expect(issuesFor(withTradeoff([opt('RDS', true)])).join('\n')).toContain('tradeoff.options');
  });

  test('rejects four options', () => {
    expect(issuesFor(withTradeoff([opt('A', true), opt('B'), opt('C'), opt('D')])).join('\n')).toContain('tradeoff.options');
  });

  test('rejects a trade-off with no chosen option', () => {
    expect(issuesFor(withTradeoff([opt('RDS'), opt('DynamoDB')])).join('\n')).toContain(
      'main step "s1": a trade-off needs exactly one chosen option',
    );
  });

  test('rejects a trade-off with two chosen options', () => {
    expect(issuesFor(withTradeoff([opt('RDS', true), opt('DynamoDB', true)])).join('\n')).toContain(
      'main step "s1": a trade-off needs exactly one chosen option',
    );
  });
});

describe('diagram entries', () => {
  // An unquoted comma in a one-line YAML entry turns the rest of the text into a stray key.
  test('rejects a node with an unknown key', () => {
    const raw = rawFixture();
    raw.diagram.nodes[0]['then send requests to the load balancer.'] = null;
    expect(issuesFor(raw).join('\n')).toMatch(/diagram\.nodes\.0.*then send requests/s);
  });

  test('rejects a frame or edge with an unknown key', () => {
    const raw = rawFixture();
    raw.diagram.edges[0].colour = 'red';
    expect(issuesFor(raw).join('\n')).toMatch(/diagram\.edges\.0.*colour/s);
  });
});

describe('step card data', () => {
  test('a key idea splits around its emphasis phrase', () => {
    const lesson = parseLesson(rawFixture(), fixtureSources());
    expect(lesson.steps[1].keyIdea).toEqual({ before: 'One zone can ', emphasis: 'carry the load', after: '.' });
  });

  test('a key idea must contain its emphasis exactly once', () => {
    const raw = rawFixture();
    raw.steps[1].keyIdea = { text: 'One zone can carry the load.', emphasis: 'two zones' };
    expect(issuesFor(raw).join('\n')).toContain('keyIdea: emphasis must appear in the text exactly once');
    raw.steps[1].keyIdea = { text: 'Load in, load out.', emphasis: 'oad' };
    expect(issuesFor(raw).join('\n')).toContain('keyIdea: emphasis must appear in the text exactly once');
  });

  test('a plain string key idea is refused', () => {
    const raw = rawFixture();
    raw.steps[1].keyIdea = 'One zone can carry the load.';
    expect(issuesFor(raw).join('\n')).toMatch(/steps\.1\.keyIdea/);
  });

  test('a change is one symbol, a short label, a short status and a tone', () => {
    const lesson = parseLesson(rawFixture(), fixtureSources());
    expect(lesson.steps[1].changes[0]).toEqual({ sym: '-', label: 'Zone A', status: 'gone', tone: 'bad' });
  });

  test('change labels stay within 28 characters and statuses within 16', () => {
    const raw = rawFixture();
    raw.steps[1].changes[0].label = 'x'.repeat(29);
    raw.steps[1].changes[1].status = 'y'.repeat(17);
    const text = issuesFor(raw).join('\n');
    expect(text).toMatch(/steps\.1\.changes\.0\.label/);
    expect(text).toMatch(/steps\.1\.changes\.1\.status/);
  });

  test('a change refuses an unknown symbol, a YAML null (~ unquoted) and the old text field', () => {
    const raw = rawFixture();
    raw.steps[1].changes[0].sym = '*';
    raw.steps[1].changes[1].sym = null;
    raw.steps[0].changes = [{ text: 'old', tone: 'bad' }];
    const text = issuesFor(raw).join('\n');
    expect(text).toMatch(/steps\.1\.changes\.0\.sym/);
    expect(text).toMatch(/steps\.1\.changes\.1\.sym/);
    expect(text).toMatch(/steps\.0\.changes\.0/);
  });
});
