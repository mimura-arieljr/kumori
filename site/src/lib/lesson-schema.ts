import { diagramIssues, knownIssueProblems } from './diagram-lint';
import { z } from 'zod';
import { ICON_NAMES } from '../assets/aws-icons';
import type { Source, SourceMap } from './sources';

const EM_DASH = '\u2014';

const id = z.string().min(1);
// Step and scenario ids become page anchors, so keep them URL-safe.
const anchorId = z.string().regex(/^[a-z0-9-]+$/, 'id must be lowercase letters, digits and hyphens');

const numberSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  kind: z.enum(['docs', 'illustrative', 'measured']),
  source: id.optional(),
});

const nodeState = z.enum(['normal', 'down', 'degraded', 'promoting', 'new', 'hidden']);

const tone = z.enum(['info', 'good', 'warn', 'bad']);

// Diagram coordinates live in a fixed 960 x 540 canvas.
const point = z.object({ x: z.number().min(0).max(960), y: z.number().min(0).max(540) });

export const FIX_PHASES = ['detect', 'recover', 'prevent'] as const;

// What changed: one short line per item, so it fits one row on a phone.
export const CHANGE_LABEL_MAX = 28;
export const CHANGE_STATUS_MAX = 16;
const changeSchema = z.strictObject({
  sym: z.enum(['+', '-', '~']),
  label: z.string().min(1).max(CHANGE_LABEL_MAX),
  status: z.string().min(1).max(CHANGE_STATUS_MAX),
  tone: z.enum(['good', 'warn', 'bad', 'neutral']),
});

// The key idea names one phrase to stress; the card shows it in the accent colour.
const keyIdeaSchema = z
  .strictObject({ text: z.string().min(1), emphasis: z.string().min(1) })
  .refine((k) => k.text.split(k.emphasis).length === 2, { message: 'keyIdea: emphasis must appear in the text exactly once' })
  .transform((k) => {
    const at = k.text.indexOf(k.emphasis);
    return { before: k.text.slice(0, at), emphasis: k.emphasis, after: k.text.slice(at + k.emphasis.length) };
  });

// A Fix it row: one sentence and the best practice behind it (a source id).
const fixRow = z.object({ text: z.string().min(1), source: id });

const stepSchema = z.object({
  id: anchorId,
  title: z.string().min(1),
  body: z.string().min(1),
  tag: z.object({ label: z.string().min(1), tone }).optional(),
  keyIdea: keyIdeaSchema.optional(),
  changes: z.array(changeSchema).default([]),
  badges: z.record(z.string(), z.object({ text: z.string().min(1), tone: tone.optional() })).default({}),
  metrics: z.record(z.string(), z.object({ value: z.string().min(1), tone: tone.optional() })).default({}),
  highlight: z.array(id).default([]),
  state: z.record(z.string(), nodeState).default({}),
  numbers: z.array(numberSchema).default([]),
  sourceRefs: z.array(id).default([]),
  // Only on a scenario's last step: how to detect, recover from and prevent the failure.
  fix: z.object({ detect: fixRow, recover: fixRow, prevent: fixRow }).optional(),
  // "Why this and not that": two or three options, exactly one chosen.
  tradeoff: z
    .object({
      question: z.string().min(1),
      options: z
        .array(z.object({ name: z.string().min(1), pro: z.string().min(1), con: z.string().min(1), chosen: z.boolean().default(false) }))
        .min(2)
        .max(3),
    })
    .optional(),
});

const scenarioSchema = z.object({ id: anchorId, label: z.string().min(1), steps: z.array(stepSchema).min(1) });

const iconName = z.enum(ICON_NAMES, { error: (i) => `unknown icon "${String(i.input)}"` });

// Strict: an unquoted comma in a one-line YAML entry becomes a stray key, so fail instead of cutting the text.
const frameSchema = z.strictObject({
  id,
  kind: z.enum(['region', 'zone', 'group', 'vpc', 'public-subnet', 'private-subnet']),
  label: z.string().min(1),
  rect: z.object({
    x: z.number().min(0).max(960),
    y: z.number().min(0).max(540),
    w: z.number().positive(),
    h: z.number().positive(),
  }),
  icon: iconName.optional(),
  labelAt: point.optional(),
  role: z.string().min(1).optional(),
});

const nodeSchema = z.strictObject({
  id,
  label: z.string().min(1),
  icon: iconName,
  at: point,
  role: z.string().min(1),
  // Where this node's badge goes; default: right, or left near the right edge.
  badgeSide: z.enum(['left', 'right', 'below']).optional(),
  // Use 'hidden' for nodes that only appear later (e.g. replacement servers).
  defaultState: nodeState.default('normal'),
});

const edgeSchema = z.strictObject({
  id,
  from: id,
  to: id,
  style: z.enum(['flow', 'sync']).default('flow'),
  bend: z.enum(['above', 'below']).optional(),
});

const lessonSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, 'slug must be lowercase letters, digits and hyphens'),
  title: z.string().min(1),
  intro: z.string().min(1),
  // Course lessons name their pillar; parts of a system leave it out.
  pillar: z.string().min(1).optional(),
  lastChecked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'lastChecked must be YYYY-MM-DD'),
  metrics: z.array(z.object({ id, label: z.string().min(1), short: z.string().min(1).optional() })).default([]),
  cover: id.optional(),
  diagram: z.object({
    frames: z.array(frameSchema).default([]),
    nodes: z.array(nodeSchema).min(1),
    edges: z.array(edgeSchema).default([]),
  }),
  steps: z.array(stepSchema).min(1),
  scenarios: z.array(scenarioSchema).default([]),
  closing: z.string().min(1),
});

export type NumberKind = z.infer<typeof numberSchema>['kind'];
export type NodeState = z.infer<typeof nodeState>;
export type Tone = z.infer<typeof tone>;
export type Point = z.infer<typeof point>;
export type { Source } from './sources';
export type LessonNumber = z.infer<typeof numberSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Change = z.infer<typeof changeSchema>;
export type KeyIdea = z.infer<typeof keyIdeaSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type FixRow = z.infer<typeof fixRow>;
export type Fix = NonNullable<Step['fix']>;
export type Tradeoff = NonNullable<Step['tradeoff']>;
export type Frame = z.infer<typeof frameSchema>;
export type DiagramNode = z.infer<typeof nodeSchema>;
export type Edge = z.infer<typeof edgeSchema>;
// Lesson files cite source ids; the loader adds the cited records in order of first use.
export type Lesson = z.infer<typeof lessonSchema> & { sources: Source[] };

export class LessonValidationError extends Error {
  constructor(public issues: string[]) {
    super(`Invalid lesson:\n- ${issues.join('\n- ')}`);
    this.name = 'LessonValidationError';
  }
}

function findEmDashes(value: unknown, path: string, issues: string[]): void {
  if (typeof value === 'string') {
    if (value.includes(EM_DASH)) issues.push(`em dash in ${path}`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => findEmDashes(v, path ? `${path}.${i}` : `${i}`, issues));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) findEmDashes(v, path ? `${path}.${k}` : k, issues);
  }
}

function duplicateIssues(kind: string, ids: string[]): string[] {
  const seen = new Set<string>();
  const issues: string[] = [];
  for (const i of ids) {
    if (seen.has(i)) issues.push(`duplicate ${kind} id "${i}"`);
    seen.add(i);
  }
  return issues;
}

// A best practice page in any part of the framework (ops, sec, rel, perf, cost, sus, fnd).
export const WA_PRACTICE_URL = /^https:\/\/docs\.aws\.amazon\.com\/wellarchitected\/latest\/framework\/(ops|sec|rel|perf|cost|sus|fnd)\d{2}-bp\d{2}\.html$/;
const DAY_MS = 86_400_000;

// Rules every lesson follows; today is the build date (UTC, YYYY-MM-DD).
export function contentRuleIssues(lesson: Lesson, today: string): string[] {
  const issues: string[] = [];
  const urls = new Map(lesson.sources.map((s) => [s.id, s.url]));

  for (const sc of lesson.scenarios) {
    for (const st of sc.steps) {
      if (!st.fix) continue;
      const where = `scenario "${sc.id}" step "${st.id}"`;
      if (st.tag?.label !== 'Fix' || st.tag.tone !== 'good') issues.push(`${where}: a fix step needs tag { label: Fix, tone: good }`);
      if (!st.title.startsWith('Fix it: ')) issues.push(`${where}: a fix step title starts with "Fix it: "`);
      for (const phase of FIX_PHASES) {
        const url = urls.get(st.fix[phase].source);
        if (url && !WA_PRACTICE_URL.test(url)) issues.push(`${where}: fix ${phase} must cite a Well-Architected best practice page`);
      }
    }
  }

  // One day of slack: a date written in Sydney can be ahead of UTC.
  const latest = new Date(Date.parse(today) + DAY_MS).toISOString().slice(0, 10);
  if (lesson.lastChecked > latest) issues.push(`lastChecked is in the future (${lesson.lastChecked})`);
  return issues;
}

function crossReferenceIssues(lesson: Lesson, known: Set<string>): string[] {
  const { frames: frameList, nodes: nodeList, edges: edgeList } = lesson.diagram;
  const issues: string[] = [
    ...duplicateIssues('node', nodeList.map((n) => n.id)),
    ...duplicateIssues('edge', edgeList.map((e) => e.id)),
    ...duplicateIssues('frame', frameList.map((f) => f.id)),
    ...duplicateIssues('scenario', lesson.scenarios.map((s) => s.id)),
    ...duplicateIssues('metric', lesson.metrics.map((m) => m.id)),
  ];
  const sources = known;
  const frames = new Set(frameList.map((f) => f.id));
  const nodes = new Set(nodeList.map((n) => n.id));
  const edges = new Set(edgeList.map((e) => e.id));
  const metrics = new Set(lesson.metrics.map((m) => m.id));

  for (const e of edgeList) {
    for (const end of [e.from, e.to]) {
      if (!nodes.has(end)) issues.push(`edge "${e.id}": unknown node "${end}"`);
    }
  }
  if (lesson.scenarios.some((s) => s.id === 'main')) issues.push('scenario id "main" is reserved');
  if (lesson.cover && !lesson.steps.some((s) => s.id === lesson.cover)) {
    issues.push(`cover: unknown main step "${lesson.cover}"`);
  }

  const checkTrack = (track: string, steps: Step[], isScenario: boolean) => {
    const seen = new Set<string>();
    const last = steps[steps.length - 1];
    if (isScenario && last && !last.fix) issues.push(`${track}: last step "${last.id}" needs a fix`);
    for (const step of steps) {
      const where = `${track} step "${step.id}"`;
      if (step.tradeoff && step.tradeoff.options.filter((o) => o.chosen).length !== 1) {
        issues.push(`${where}: a trade-off needs exactly one chosen option`);
      }
      if (step.fix) {
        if (!isScenario || step !== last) issues.push(`${where}: fix belongs only on a scenario's last step`);
        for (const phase of FIX_PHASES) {
          const src = step.fix[phase].source;
          if (!sources.has(src)) issues.push(`${where}: fix ${phase} cites unknown source "${src}"`);
          else if (!step.sourceRefs.includes(src)) issues.push(`${where}: fix ${phase} cites "${src}" but sourceRefs does not`);
        }
      }
      if (seen.has(step.id)) issues.push(`${track}: duplicate step id "${step.id}"`);
      seen.add(step.id);
      for (const h of step.highlight) {
        if (!edges.has(h)) issues.push(`${where}: unknown edge "${h}"`);
      }
      for (const [key, value] of Object.entries(step.state)) {
        if (edges.has(key)) {
          if (value !== 'normal' && value !== 'hidden') issues.push(`${where}: line "${key}" can only be normal or hidden`);
        } else if (!nodes.has(key) && !frames.has(key)) issues.push(`${where}: unknown node or frame "${key}"`);
      }
      for (const key of Object.keys(step.badges)) {
        if (!nodes.has(key)) issues.push(`${where}: badge on unknown node "${key}"`);
      }
      for (const m of metrics) {
        if (!(m in step.metrics)) issues.push(`${where}: missing metric "${m}"`);
      }
      for (const key of Object.keys(step.metrics)) {
        if (!metrics.has(key)) issues.push(`${where}: unknown metric "${key}"`);
      }
      for (const num of step.numbers) {
        if (num.kind === 'docs' && !num.source) issues.push(`${where}: docs number "${num.label}" needs a source`);
        if (num.source && !sources.has(num.source)) issues.push(`${where}: unknown source "${num.source}"`);
      }
      issues.push(...duplicateIssues(`${where} sourceRefs`, step.sourceRefs));
      for (const ref of step.sourceRefs) {
        if (!sources.has(ref)) issues.push(`${where}: unknown source "${ref}"`);
      }
      // The Sources rail lists sourceRefs, so a cited number's source must be there too.
      for (const num of step.numbers) {
        if (num.source && sources.has(num.source) && !step.sourceRefs.includes(num.source)) {
          issues.push(`${where}: number "${num.label}" cites "${num.source}" but sourceRefs does not`);
        }
      }
    }
  };

  checkTrack('main', lesson.steps, false);
  for (const s of lesson.scenarios) checkTrack(`scenario "${s.id}"`, s.steps, true);
  issues.push(...contentRuleIssues(lesson, new Date().toISOString().slice(0, 10)));
  issues.push(...knownIssueProblems(lesson.slug, diagramIssues(lesson.diagram)));
  return issues;
}

// Cited ids, unique, in order of first use: main track, then each scenario.
function citedSources(steps: Step[], sources: SourceMap): Source[] {
  const ids = [...new Set(steps.flatMap((st) => st.sourceRefs))].filter((id) => id in sources);
  return ids.map((id) => ({ id, ...sources[id] }));
}

export function parseLesson(raw: unknown, sources: SourceMap): Lesson {
  // zod drops unknown keys, so an old inline list would vanish silently.
  const leftover =
    raw && typeof raw === 'object' && 'sources' in raw ? ['sources: move these to src/content/sources.yaml and cite them by id'] : [];
  const result = lessonSchema.safeParse(raw);
  if (!result.success) {
    throw new LessonValidationError([
      ...leftover,
      ...result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
    ]);
  }
  const data = result.data;
  const lesson: Lesson = { ...data, sources: citedSources([...data.steps, ...data.scenarios.flatMap((sc) => sc.steps)], sources) };
  const issues: string[] = [...leftover];
  findEmDashes(raw, '', issues);
  issues.push(...crossReferenceIssues(lesson, new Set(Object.keys(sources))));
  if (issues.length) throw new LessonValidationError(issues);
  return lesson;
}
