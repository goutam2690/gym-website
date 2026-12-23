/**
 * The site's signature: longer memberships load more plates on the bar.
 * One month is a single plate a side, a year or more is four.
 */
export function platesFor({ durationValue, durationUnit }) {
  const months = durationUnit === 'years' ? durationValue * 12 : durationUnit === 'days' ? durationValue / 30 : durationValue;
  return months >= 12 ? 4 : months >= 6 ? 3 : months >= 3 ? 2 : 1;
}

const HEIGHTS = [40, 32, 24, 16];

export function LoadedBar({ plates, className }) {
  const side = HEIGHTS.slice(0, plates);
  return (
    <svg viewBox="0 0 200 44" className={className} aria-hidden>
      <rect x="0" y="20" width="200" height="4" className="fill-ash/50" />
      <rect x="62" y="16" width="4" height="12" className="fill-ash/60" />
      <rect x="134" y="16" width="4" height="12" className="fill-ash/60" />
      {side.map((h, i) => (
        <g key={h} className="fill-ember">
          <rect x={52 - i * 11} y={22 - h / 2} width="8" height={h} rx="1.5" />
          <rect x={140 + i * 11} y={22 - h / 2} width="8" height={h} rx="1.5" />
        </g>
      ))}
    </svg>
  );
}
