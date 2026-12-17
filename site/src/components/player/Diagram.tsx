import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { iconSrc, isGeneralIcon } from '../../assets/aws-icons';
import type { DiagramNode, Frame, Lesson, NodeState, Step } from '../../lib/lesson-schema';
import { TILE, VIEW, edgePath } from './geometry';
import { FULL, type View } from './zoom';
import './diagram.css';

export type { PartRef } from '../../lib/part-info';
import type { PartRef } from '../../lib/part-info';
export interface PartEvent {
  type: 'hover' | 'leave' | 'focus' | 'blur' | 'select';
  part: PartRef;
  // Pixels relative to the diagram container, at the part's centre.
  anchor: { x: number; y: number };
  // The container's size, so a tooltip can stay inside it.
  bounds: { w: number; h: number };
}

interface Props {
  lesson: Lesson;
  step: Step;
  mode: 'interactive' | 'static';
  animate: boolean;
  paused: boolean;
  replayNonce: number;
  onPart?(e: PartEvent): void;
  // Visible window in SVG units (phone zoom).
  view?: View;
  // Phones at low zoom show badges as small dots.
  badgeMode?: 'text' | 'dot';
}

const ICON = 44;
const BADGE_OFFSET = TILE / 2 + 4;
// Nodes right of this x get their badge on the left, so it stays inside the stage.
const BADGE_FLIP_X = VIEW.w * 0.78;
// Top edge of a badge placed under the node label.
const BADGE_BELOW = TILE / 2 + 26;
// A dot badge sits on the tile's top-right corner.
const DOT_INSET = TILE / 2 - 4;

const frameCentre = (f: Frame) => ({ x: f.rect.x + f.rect.w / 2, y: f.rect.y + f.rect.h / 2 });

// Outer frames are rounder.
const FRAME_RADIUS: Record<Frame['kind'], number> = { region: 16, vpc: 14, zone: 12, 'public-subnet': 11, 'private-subnet': 11, group: 10 };

export function Diagram({ lesson, step, mode, animate, paused, replayNonce, onPart, view = FULL, badgeMode = 'text' }: Props) {
  const uid = useId().replace(/:/g, '');
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [, setLayoutTick] = useState(0);
  const interactive = mode === 'interactive';
  const { frames, nodes, edges } = lesson.diagram;
  const nodesById = new Map(nodes.map((n) => [n.id, n]));
  const stateOf = (id: string): NodeState => step.state[id] ?? nodesById.get(id)?.defaultState ?? 'normal';
  const active = new Set(step.highlight);
  const hidden = (id: string) => stateOf(id) === 'hidden';
  // A line is gone when a step hides it, or when either end is hidden.
  const edgeGone = (e: { id: string; from: string; to: string }) => step.state[e.id] === 'hidden' || hidden(e.from) || hidden(e.to);

  // Map a viewBox point to pixels in the container (falls back to plain scaling without layout, e.g. in tests).
  const toLocal = useCallback((x: number, y: number) => {
    const el = svg.current;
    const box = wrap.current?.getBoundingClientRect();
    const ctm = el?.getScreenCTM?.();
    if (el && box && ctm) {
      const p = new DOMPoint(x, y).matrixTransform(ctm);
      return { x: p.x - box.left, y: p.y - box.top };
    }
    const w = box?.width ?? 0;
    const h = box?.height ?? 0;
    return { x: ((x - view.x) / view.w) * w, y: ((y - view.y) / view.h) * h };
  }, [view.x, view.y, view.w, view.h]);

  // Badges sit in an HTML overlay, so re-place them when the stage resizes.
  useLayoutEffect(() => {
    if (!interactive || typeof ResizeObserver === 'undefined' || !wrap.current) return;
    const ro = new ResizeObserver(() => setLayoutTick((t) => t + 1));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [interactive]);

  // A new viewBox moves every part, so re-place the overlay once the SVG has it.
  useLayoutEffect(() => {
    if (interactive) setLayoutTick((t) => t + 1);
  }, [interactive, view.x, view.y, view.w, view.h]);

  useEffect(() => {
    const el = svg.current;
    if (!el || typeof el.pauseAnimations !== 'function') return;
    if (paused) el.pauseAnimations();
    else el.unpauseAnimations();
  }, [paused, replayNonce, step]);

  const partProps = (part: PartRef, label: string, at: { x: number; y: number }) => {
    if (!interactive) return {};
    const fire = (type: PartEvent['type']) => {
      const box = wrap.current?.getBoundingClientRect();
      onPart?.({ type, part, anchor: toLocal(at.x, at.y), bounds: { w: box?.width ?? 0, h: box?.height ?? 0 } });
    };
    return {
      tabIndex: 0,
      role: 'button',
      'aria-label': `${label}: more about this`,
      onPointerEnter: (e: { pointerType: string }) => e.pointerType === 'mouse' && fire('hover'),
      onPointerLeave: (e: { pointerType: string }) => e.pointerType === 'mouse' && fire('leave'),
      onFocus: () => fire('focus'),
      onBlur: () => fire('blur'),
      onClick: () => fire('select'),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        // Keep Space from also pausing the player.
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        fire('select');
      },
    };
  };

  let zoneIndex = 0;
  const flowEdges = edges.filter((e) => e.style === 'flow' && active.has(e.id) && !edgeGone(e));
  const showPackets = interactive && animate;

  return (
    <div ref={wrap} className={`diagram${animate ? '' : ' diagram--static'} diagram--${mode}`}>
      <svg
        ref={svg}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={step.title}
      >
        <defs>
          <pattern id={`${uid}-hatch`} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" className="hatch-bg" />
            <line x1="0" y1="0" x2="0" y2="10" className="hatch-line" />
          </pattern>
        </defs>

        {frames.map((f) => {
          const state = stateOf(f.id);
          const tint = f.kind === 'zone' ? ` frame--tint-${zoneIndex++ % 2 === 0 ? 'a' : 'b'}` : '';
          const label = state === 'down' ? `${f.label}: unreachable` : f.label;
          const r = f.rect;
          let text;
          if (f.kind === 'zone') {
            text = <text x={r.x + r.w - 14} y={r.y + 24} textAnchor="end" className="frame-label">{label}</text>;
          } else {
            const at = f.labelAt ?? { x: r.x + 14, y: r.y + 22 };
            const tx = f.icon ? at.x + 26 : at.x;
            text = (
              <>
                {f.icon && <image href={iconSrc[f.icon]} x={at.x} y={at.y - 10} width={20} height={20} />}
                <text x={tx} y={at.y + 5} className="frame-label">{label}</text>
              </>
            );
          }
          return (
            <g
              key={f.id}
              data-frame={f.id}
              className={`frame frame--${f.kind} frame--${state}${tint}`}
              {...partProps({ kind: 'frame', id: f.id }, f.label, frameCentre(f))}
            >
              <rect
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                rx={FRAME_RADIUS[f.kind]}
                style={state === 'down' ? { fill: `url(#${uid}-hatch)` } : undefined}
              />
              {text}
            </g>
          );
        })}

        <g className="edges">
          {edges.map((e) => {
            const from = nodesById.get(e.from)!;
            const to = nodesById.get(e.to)!;
            const gone = edgeGone(e);
            const cls = ['edge', e.style === 'sync' && 'edge--sync', active.has(e.id) && !gone && 'edge--active', gone && 'edge--gone']
              .filter(Boolean)
              .join(' ');
            return <path key={e.id} id={`${uid}-e-${e.id}`} data-edge={e.id} className={cls} d={edgePath(from.at, to.at, e.bend)} />;
          })}
        </g>

        {showPackets && (
          <g className="packets" key={`p${replayNonce}`}>
            {flowEdges.flatMap((e, k) =>
              [0, 1].map((n) => (
                <circle key={`${e.id}-${n}`} r={4} className="packet" data-edge={e.id}>
                  <animateMotion dur="1.8s" repeatCount="indefinite" begin={`-${(n * 0.9 + k * 0.13 + 0.01).toFixed(2)}s`}>
                    <mpath href={`#${uid}-e-${e.id}`} />
                  </animateMotion>
                </circle>
              )),
            )}
          </g>
        )}

        <g className="nodes">
          {nodes.map((n: DiagramNode) => {
            const state = stateOf(n.id);
            const { x, y } = n.at;
            const props = state === 'hidden' ? { 'aria-hidden': true } : partProps({ kind: 'node', id: n.id }, n.label, n.at);
            return (
              <g
                key={n.id}
                data-node={n.id}
                data-icon={n.icon}
                data-general={isGeneralIcon(n.icon) ? '' : undefined}
                className={`node node--${state}`}
                {...props}
              >
                <rect className="halo" x={x - TILE / 2} y={y - TILE / 2} width={TILE} height={TILE} rx={14} />
                <image href={iconSrc[n.icon]} x={x - ICON / 2} y={y - ICON / 2} width={ICON} height={ICON} />
                <text className="node-label" x={x} y={y + TILE / 2 + 18} textAnchor="middle">
                  {n.label}
                </text>
                <path className="node-cross" d={`M${x + 14},${y - 34} l14,14 m0,-14 l-14,14`} />
              </g>
            );
          })}
        </g>
      </svg>

      {interactive && (
        <div className="badges" key={`b${replayNonce}`} aria-hidden="true">
          {Object.entries(step.badges).map(([id, b]) => {
            const n = nodesById.get(id);
            if (!n || hidden(id)) return null;
            if (badgeMode === 'dot') {
              const d = toLocal(n.at.x + DOT_INSET, n.at.y - DOT_INSET);
              return (
                <span
                  key={id}
                  className="badge badge--dot"
                  data-badge={id}
                  data-tone={b.tone}
                  role="img"
                  aria-label={b.text}
                  style={{ left: d.x, top: d.y }}
                />
              );
            }
            const side = n.badgeSide ?? (n.at.x > BADGE_FLIP_X ? 'left' : 'right');
            const p =
              side === 'below'
                ? toLocal(n.at.x, n.at.y + BADGE_BELOW)
                : toLocal(n.at.x + (side === 'left' ? -BADGE_OFFSET : BADGE_OFFSET), n.at.y);
            return (
              <div
                key={id}
                className={`badge${side === 'right' ? '' : ` badge--${side}`}`}
                data-badge={id}
                data-tone={b.tone}
                style={{ left: p.x, top: p.y }}
              >
                {b.text}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
