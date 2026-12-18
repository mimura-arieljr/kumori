import { TRACK, trackNodes, type TrackVariant } from '../../lib/step-track';

interface Props {
  variant: TrackVariant;
  stepIndex: number;
  stepCount: number;
}

const R = 5;

// Static map of where the step sits; the status row says the same in words.
export function StepTrack({ variant, stepIndex, stepCount }: Props) {
  const nodes = trackNodes(variant, stepCount, stepIndex);
  const b = TRACK.break;
  return (
    <svg className="sc-track" data-variant={variant} viewBox={`0 0 ${TRACK.width} ${TRACK.height}`} width="100%" aria-hidden="true" focusable="false">
      {variant === 'main' ? (
        <line className="sc-line" x1={TRACK.main.from} y1={TRACK.main.y} x2={TRACK.main.to} y2={TRACK.main.y} />
      ) : (
        <>
          <line className="sc-dotted" x1={0} y1={b.mainY} x2={TRACK.width} y2={b.mainY} />
          <path className="sc-branch" d={`M ${b.forkX} ${b.mainY} C ${b.forkX + 18} ${b.mainY}, ${b.forkX + 18} ${b.y}, ${b.forkX + 38} ${b.y} H ${b.to}`} />
        </>
      )}
      {nodes.map((n, i) => (
        <circle key={i} className="sc-node" cx={n.x} cy={n.y} r={R} data-filled={n.filled || undefined} data-current={n.current || undefined} />
      ))}
    </svg>
  );
}
