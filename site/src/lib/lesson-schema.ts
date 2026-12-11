import { z } from 'zod';
import { ICON_NAMES } from '../assets/aws-icons';

const EM_DASH = '\u2014';

const id = z.string().min(1);

const sourceSchema = z.object({ id, title: z.string().min(1), url: z.url() });

const numberSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  kind: z.enum(['docs', 'illustrative', 'measured']),
  source: id.optional(),
});

const nodeState = z.enum(['normal', 'down', 'degraded', 'promoting', 'new', 'hidden']);

const stepSchema = z.object({
  id,
  title: z.string().min(1),
  body: z.string().min(1),
  highlight: z.array(id).default([]),
  state: z.record(z.string(), nodeState).default({}),
  numbers: z.array(numberSchema).default([]),
  sourceRefs: z.array(id).default([]),
});

const scenarioSchema = z.object({ id, label: z.string().min(1), steps: z.array(stepSchema).min(1) });

const gridPos = z.object({ col: z.number().int().min(0), row: z.number().int().min(0) });

const zoneSchema = z.object({
  id,
  label: z.string().min(1),
  area: gridPos.extend({ cols: z.number().int().min(1), rows: z.number().int().min(1) }),
});

const nodeSchema = z.object({
  id,
  label: z.string().min(1),
  icon: z.enum(ICON_NAMES, { error: (i) => `unknown icon "${String(i.input)}"` }),
  zone: id.optional(),
  position: gridPos,
  // Use 'hidden' for nodes that only appear later (e.g. replacement servers).
  defaultState: nodeState.default('normal'),
});

const edgeSchema = z.object({ id, from: id, to: id });

const lessonSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, 'slug must be lowercase letters, digits and hyphens'),
  title: z.string().min(1),
  intro: z.string().min(1),
  pillar: z.string().min(1),
  lastChecked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'lastChecked must be YYYY-MM-DD'),
  sources: z.array(sourceSchema),
  diagram: z.object({
    zones: z.array(zoneSchema).default([]),
    nodes: z.array(nodeSchema).min(1),
    edges: z.array(edgeSchema).default([]),
  }),
  steps: z.array(stepSchema).min(1),
  scenarios: z.array(scenarioSchema).default([]),
  closing: z.string().min(1),
});

export type NumberKind = z.infer<typeof numberSchema>['kind'];
export type NodeState = z.infer<typeof nodeState>;
export type Source = z.infer<typeof sourceSchema>;
export type LessonNumber = z.infer<typeof numberSchema>;
export type Step = z.infer<typeof stepSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type Zone = z.infer<typeof zoneSchema>;
export type DiagramNode = z.infer<typeof nodeSchema>;
export type Edge = z.infer<typeof edgeSchema>;
export type Lesson = z.infer<typeof lessonSchema>;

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

function crossReferenceIssues(lesson: Lesson): string[] {
  const issues: string[] = [];
  const sources = new Set(lesson.sources.map((s) => s.id));
  const zones = new Set(lesson.diagram.zones.map((z) => z.id));
  const nodes = new Set(lesson.diagram.nodes.map((n) => n.id));
  const edges = new Set(lesson.diagram.edges.map((e) => e.id));

  for (const n of lesson.diagram.nodes) {
    if (n.zone && !zones.has(n.zone)) issues.push(`node "${n.id}": unknown zone "${n.zone}"`);
  }
  for (const e of lesson.diagram.edges) {
    for (const end of [e.from, e.to]) {
      if (!nodes.has(end)) issues.push(`edge "${e.id}": unknown node "${end}"`);
    }
  }

  const checkTrack = (track: string, steps: Step[]) => {
    const seen = new Set<string>();
    for (const step of steps) {
      const where = `${track} step "${step.id}"`;
      if (seen.has(step.id)) issues.push(`${track}: duplicate step id "${step.id}"`);
      seen.add(step.id);
      for (const h of step.highlight) {
        if (!edges.has(h)) issues.push(`${where}: unknown edge "${h}"`);
      }
      for (const key of Object.keys(step.state)) {
        if (!nodes.has(key) && !zones.has(key)) issues.push(`${where}: unknown node or zone "${key}"`);
      }
      for (const num of step.numbers) {
        if (num.kind === 'docs' && !num.source) issues.push(`${where}: docs number "${num.label}" needs a source`);
        if (num.source && !sources.has(num.source)) issues.push(`${where}: unknown source "${num.source}"`);
      }
      for (const ref of step.sourceRefs) {
        if (!sources.has(ref)) issues.push(`${where}: unknown source "${ref}"`);
      }
    }
  };

  checkTrack('main', lesson.steps);
  for (const s of lesson.scenarios) checkTrack(`scenario "${s.id}"`, s.steps);
  return issues;
}

export function parseLesson(raw: unknown): Lesson {
  const result = lessonSchema.safeParse(raw);
  if (!result.success) {
    throw new LessonValidationError(
      result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`),
    );
  }
  const issues: string[] = [];
  findEmDashes(raw, '', issues);
  issues.push(...crossReferenceIssues(result.data));
  if (issues.length) throw new LessonValidationError(issues);
  return result.data;
}
