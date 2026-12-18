import { TRACK, trackNodes, type TrackVariant } from '../../lib/step-track';

interface Props {
  variant: TrackVariant;
  stepIndex: number;
  stepCount: number;
}

const R = 5;
// x positions are percentages of the width, so the track stays 28px tall at any card width.
const pct = (x: number) => `${Math.round((x / TRACK.width) * 10000) / 100}%`;

// Static map of where the step sits; the status row says the same in words.
export function StepTrack({ variant, stepIndex, stepCount }: Props) {
  const nodes = trackNodes(variant, stepCount, stepIndex);
  const b = TRACK.break;
  return (
    <svg className="sc-track" data-variant={variant} width="100%" height={TRACK.height} aria-hidden="true" focusable="false">
      {variant === 'main' ? (
        <line className="sc-line" x1={pct(TRACK.main.from)} y1={TRACK.main.y} x2={pct(TRACK.main.to)} y2={TRACK.main.y} />
      ) : (
        <>
          <line className="sc-dotted" x1="0" y1={b.mainY} x2="100%" y2={b.mainY} />
          {/* The curve has a fixed size; it ends where the branch line starts. */}
          <svg x={pct(b.from)} y="0" width="1" height={TRACK.height} overflow="visible">
            <path className="sc-branch" d={`M -38 ${b.mainY} C -20 ${b.mainY}, -18 ${b.y}, 0 ${b.y}`} />
          </svg>
          <line className="sc-branch" x1={pct(b.from)} y1={b.y} x2={pct(b.to)} y2={b.y} />
        </>
      )}
      {nodes.map((n, i) => (
        <circle key={i} className="sc-node" cx={pct(n.x)} cy={n.y} r={R} data-filled={n.filled || undefined} data-current={n.current || undefined} />
      ))}
    </svg>
  );
}
