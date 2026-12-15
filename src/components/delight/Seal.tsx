import type { VerdictTier } from '../../quiz/verdict';

/** Sixteen scallops around a circle: the edge of a wax seal. */
const EDGE = Array.from({ length: 16 }, (_, index) => {
  const angle = (index / 16) * Math.PI * 2;
  const next = ((index + 1) / 16) * Math.PI * 2;
  const point = (a: number, r: number) => `${(24 + Math.cos(a) * r).toFixed(2)} ${(24 + Math.sin(a) * r).toFixed(2)}`;
  return `${index === 0 ? `M${point(angle, 20)}` : ''} Q${point((angle + next) / 2, 24.2)} ${point(next, 20)}`;
}).join(' ');

/** A seal in ribbon-red ink with a tick that draws itself. Larger tiers get a second ring and a ripple. */
export function Seal({ tier }: { tier: Exclude<VerdictTier, 'fair' | 'review'> | 'read' }) {
  const grand = tier === 'full' || tier === 'excellent';
  return (
    <svg className="seal" data-testid="seal" data-tier={tier} viewBox="0 0 48 48" aria-hidden="true">
      {tier === 'full' ? <circle className="seal-ripple" cx="24" cy="24" r="22" /> : null}
      <path className="seal-edge" d={`${EDGE} Z`} />
      {grand ? <circle className="seal-ring" cx="24" cy="24" r="15.5" /> : null}
      <path className="seal-tick" d="M16.5 25 L22 30.5 L32 18.5" pathLength="1" />
    </svg>
  );
}
