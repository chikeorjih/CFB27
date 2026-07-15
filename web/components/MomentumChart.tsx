import type { QuarterFlowPoint } from "@/lib/types";

// Real win-probability isn't in the save (no play-by-play), so this renders
// the cumulative score margin by quarter - the honest substitute for a
// "momentum" chart, framed the same way a broadcast score bug would.
export function MomentumChart({ flow, teamShort, oppShort }: { flow: QuarterFlowPoint[]; teamShort: string; oppShort: string }) {
  if (flow.length === 0) return null;

  const width = 560;
  const height = 160;
  const padX = 28;
  const padY = 24;
  const margins = flow.map((f) => f.margin);
  const maxAbs = Math.max(8, ...margins.map((m) => Math.abs(m)));
  const stepX = (width - padX * 2) / (flow.length - 1 || 1);
  const yFor = (m: number) => height / 2 - (m / maxAbs) * (height / 2 - padY);

  const points = flow.map((f, i) => [padX + i * stepX, yFor(f.margin)] as const);
  const linePath = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const areaPath = `${linePath} L${points[points.length - 1][0]},${height / 2} L${points[0][0]},${height / 2} Z`;
  const finalMargin = flow[flow.length - 1].margin;
  const areaColor = finalMargin >= 0 ? "var(--color-good)" : "var(--color-bad)";

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Scoring margin by quarter">
        <line x1={padX} y1={height / 2} x2={width - padX} y2={height / 2} stroke="var(--color-border)" strokeWidth={1} />
        <path d={areaPath} fill={areaColor} fillOpacity={0.14} />
        <path d={linePath} fill="none" stroke={areaColor} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={3.5} fill={areaColor} />
        ))}
        {flow.map((f, i) => (
          <text
            key={f.quarter}
            x={points[i][0]}
            y={height - 4}
            textAnchor="middle"
            className="fill-muted font-stat"
            fontSize={11}
          >
            {f.quarter}
          </text>
        ))}
      </svg>
      <div className="mt-1 flex justify-between font-stat text-[11px] uppercase tracking-wide text-muted">
        <span>{oppShort} lead</span>
        <span>Tied</span>
        <span>{teamShort} lead</span>
      </div>
    </div>
  );
}
