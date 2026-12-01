import type { DepthChartGap } from "@/lib/types";

export function DepthChartGapTable({ gaps }: { gaps: DepthChartGap[] }) {
  return (
    <div>
      <p className="mb-3 text-xs text-muted">
        Projection only - no future recruiting classes are modeled in, so this is &quot;who&apos;s left if nobody new arrives,&quot; a floor to build the
        board against, not a real prediction.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="eyebrow border-b border-border/60 text-[10px] text-muted">
              <th className="py-2 pr-3 font-semibold">Position</th>
              <th className="py-2 pr-3 font-semibold">Current</th>
              <th className="py-2 pr-3 font-semibold">Starter</th>
              <th className="py-2 pr-3 font-semibold">+1yr</th>
              <th className="py-2 pr-3 font-semibold">+2yr</th>
              <th className="py-2 font-semibold">+3yr</th>
            </tr>
          </thead>
          <tbody>
            {gaps.map((g) => (
              <tr key={g.position} className={`border-b border-border/40 last:border-0 ${g.gapWarning ? "bg-red-500/5" : ""}`}>
                <td className="py-2 pr-3 font-semibold">{g.position}</td>
                <td className="py-2 pr-3 font-stat">{g.currentDepth}</td>
                <td className="py-2 pr-3 text-muted">
                  {g.currentStarter ? `${g.currentStarter.name} (${g.currentStarter.overallRating})` : "—"}
                </td>
                {g.projections.map((p) => (
                  <td key={p.yearsOut} className={`py-2 pr-3 font-stat ${p.depth === 0 ? "font-bold text-red-500" : ""}`}>
                    {p.depth}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
