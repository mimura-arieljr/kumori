import { iconSrc, isGeneralIcon, type IconName } from '../assets/aws-icons';
import type { Lesson, NodeState, Step, Tone } from './lesson-schema';
import type { ServiceKey, Services } from './services';

export type PartRef = { kind: 'node' | 'frame'; id: string };
export type NowTone = Tone | 'neutral';

export interface PartInfo {
  icon?: string;
  // A general icon (dark lines), lightened in dark mode.
  general?: true;
  title: string;
  kind: string;
  // Tooltip heading, e.g. "App 1 (Amazon EC2 instance)".
  label: string;
  what: string;
  firstSentence: string;
  role: string;
  now: { text: string; tone: NowTone };
  url?: string;
}

// Parts that are one of many (servers, databases) are named by their label.
// Nodes named after the thing itself ("App 1", "Order queue", "Waiting room"), not the service.
const INSTANCE_ICONS = new Set<IconName>(['ec2', 'rds', 'office-building', 'cloudfront-functions', 'sqs', 'lambda']);

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function stateOf(lesson: Lesson, step: Step, part: PartRef): NodeState {
  const node = part.kind === 'node' ? lesson.diagram.nodes.find((n) => n.id === part.id) : undefined;
  return step.state[part.id] ?? node?.defaultState ?? 'normal';
}

export function rightNow(lesson: Lesson, step: Step, part: PartRef): { text: string; tone: NowTone } {
  const state = stateOf(lesson, step, part);
  if (part.kind === 'frame') {
    return state === 'down' ? { text: 'Unreachable', tone: 'bad' } : { text: 'Working normally', tone: 'good' };
  }
  const badge = step.badges[part.id];
  switch (state) {
    case 'down':
      return { text: `Down: ${badge?.text ?? 'not answering'}`, tone: 'bad' };
    case 'degraded':
      return { text: `Degraded: ${badge?.text ?? 'not fully working'}`, tone: 'warn' };
    case 'promoting':
      return { text: 'Being promoted to primary', tone: 'warn' };
    case 'new': {
      // Only servers are launched by Auto Scaling; other new boxes were just added to the design.
      const icon = lesson.diagram.nodes.find((n) => n.id === part.id)?.icon;
      if (icon === 'ec2') return { text: 'Just launched by Auto Scaling', tone: 'good' };
      return { text: badge ? capitalise(badge.text) : 'Just added', tone: 'good' };
    }
  }
  if (badge) return { text: capitalise(badge.text), tone: badge.tone ?? 'neutral' };
  return { text: 'Working normally', tone: 'good' };
}

const firstSentenceOf = (text: string) => {
  const end = text.indexOf('. ');
  return end < 0 ? text : text.slice(0, end + 1);
};

export function partInfo(lesson: Lesson, services: Services, step: Step, part: PartRef): PartInfo {
  const now = rightNow(lesson, step, part);
  if (part.kind === 'node') {
    const node = lesson.diagram.nodes.find((n) => n.id === part.id);
    if (!node) throw new Error(`unknown node "${part.id}"`);
    const svc = services[node.icon];
    const instance = INSTANCE_ICONS.has(node.icon);
    return {
      icon: iconSrc[node.icon],
      ...(isGeneralIcon(node.icon) ? { general: true as const } : {}),
      title: instance ? node.label : svc.name,
      kind: instance ? svc.name : svc.kind,
      label: instance ? `${node.label} (${svc.name})` : svc.name,
      what: svc.what,
      firstSentence: firstSentenceOf(svc.what),
      role: node.role,
      now,
      url: svc.url,
    };
  }
  const frame = lesson.diagram.frames.find((f) => f.id === part.id);
  if (!frame) throw new Error(`unknown frame "${part.id}"`);
  const key: ServiceKey | undefined = frame.kind === 'zone' ? 'availability-zone' : frame.kind === 'group' ? frame.icon : frame.kind;
  const svc = key ? services[key] : undefined;
  return {
    icon: frame.icon ? iconSrc[frame.icon] : undefined,
    title: frame.label,
    kind: svc?.name ?? 'Group',
    label: frame.label,
    what: svc?.what ?? '',
    firstSentence: firstSentenceOf(svc?.what ?? ''),
    role: frame.role ?? '',
    now,
    url: svc?.url,
  };
}
