import { iconSrc } from '../../assets/aws-icons';
import type { DiagramNode, Lesson, NodeState, Step } from '../../lib/lesson-schema';
import './diagram.css';

export const CELL_W = 120;
export const CELL_H = 90;
const ICON = 40;
// Edges stop short of the icon so arrowheads stay visible.
const EDGE_GAP = 30;

interface Props {
  diagram: Lesson['diagram'];
  step: Step;
  animate: boolean;
  replayNonce: number;
}

const center = (n: DiagramNode) => ({
  x: n.position.col * CELL_W + CELL_W / 2,
  y: n.position.row * CELL_H + CELL_H / 2 - 2,
});

function edgePath(a: DiagramNode, b: DiagramNode): string {
  const p = center(a);
  const q = center(b);
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const ux = (q.x - p.x) / len;
  const uy = (q.y - p.y) / len;
  return `M${p.x + ux * EDGE_GAP},${p.y + uy * EDGE_GAP} L${q.x - ux * EDGE_GAP},${q.y - uy * EDGE_GAP}`;
}

export function Diagram({ diagram, step, animate, replayNonce }: Props) {
  const nodesById = new Map(diagram.nodes.map((n) => [n.id, n]));
  const stateOf = (id: string): NodeState => step.state[id] ?? nodesById.get(id)?.defaultState ?? 'normal';
  const active = new Set(step.highlight);

  const cols = Math.max(
    ...diagram.nodes.map((n) => n.position.col + 1),
    ...diagram.zones.map((z) => z.area.col + z.area.cols),
  );
  const rows = Math.max(
    ...diagram.nodes.map((n) => n.position.row + 1),
    ...diagram.zones.map((z) => z.area.row + z.area.rows),
  );

  return (
    <svg
      className={`diagram${animate ? '' : ' diagram--static'}`}
      viewBox={`0 0 ${cols * CELL_W} ${rows * CELL_H}`}
      role="img"
      aria-label={step.title}
    >
      <defs>
        <marker id="kumori-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0,0 L8,4 L0,8 z" className="arrowhead" />
        </marker>
        <marker id="kumori-arrow-active" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0,0 L10,5 L0,10 z" className="arrowhead arrowhead--active" />
        </marker>
      </defs>

      {diagram.zones.map((z) => (
        <g key={z.id} data-zone={z.id} className={`zone zone--${stateOf(z.id)}`}>
          <rect
            x={z.area.col * CELL_W + 4}
            y={z.area.row * CELL_H + 4}
            width={z.area.cols * CELL_W - 8}
            height={z.area.rows * CELL_H - 8}
            rx={8}
          />
          <text x={z.area.col * CELL_W + 12} y={z.area.row * CELL_H + 18} className="zone-label">
            {z.label}
          </text>
        </g>
      ))}

      <g key={replayNonce} data-replay={replayNonce}>
        {diagram.edges.map((e) => {
          const from = nodesById.get(e.from);
          const to = nodesById.get(e.to);
          if (!from || !to) return null;
          const hidden = stateOf(from.id) === 'hidden' || stateOf(to.id) === 'hidden';
          return (
            <path
              key={e.id}
              data-edge={e.id}
              className={`edge${active.has(e.id) ? ' edge--active' : ''}${hidden ? ' edge--hidden' : ''}`}
              d={edgePath(from, to)}
              markerEnd={active.has(e.id) ? 'url(#kumori-arrow-active)' : 'url(#kumori-arrow)'}
            />
          );
        })}
      </g>

      {diagram.nodes.map((n) => {
        const c = center(n);
        return (
          <g key={n.id} data-node={n.id} className={`node node--${stateOf(n.id)}`}>
            <image href={iconSrc[n.icon]} x={c.x - ICON / 2} y={c.y - ICON / 2} width={ICON} height={ICON} />
            <text x={c.x} y={c.y + ICON / 2 + 14} textAnchor="middle" className="node-label">
              {n.label}
            </text>
            <path
              className="node-cross"
              d={`M${c.x - 14},${c.y - 14} L${c.x + 14},${c.y + 14} M${c.x + 14},${c.y - 14} L${c.x - 14},${c.y + 14}`}
            />
          </g>
        );
      })}
    </svg>
  );
}
