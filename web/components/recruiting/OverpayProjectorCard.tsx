import type { OverpayEntry } from "@/lib/types";
import { formatProgramPoints } from "@/lib/format";

export function OverpayProjectorCard({ entries }: { entries: OverpayEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted">No current offers are above what a recruit originally expected.</p>;
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        Estimate, not a real game stat: assumes a recruit paid above their original expectation now will expect at least the same premium at each future
        retention point.
      </p>
      {entries.map((e) => (
        <div key={e.recruitId} className="border border-border/60 bg-surface-raised p-3 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-foreground">{e.name}</p>
            <p className="font-stat text-amber-500">{e.overpayRatio}x expectation</p>
          </div>
          <p className="mt-1 text-muted">
            Expected {formatProgramPoints(e.originalExpectation)}, currently offering {formatProgramPoints(e.currentOffer)} (+{formatProgramPoints(e.overpayAmount)})
          </p>
          <div className="mt-2 flex flex-wrap gap-4">
            {e.projectedYears.map((y) => (
              <div key={y.year}>
                <p className="eyebrow text-[9px] text-muted">Year {y.year}</p>
                <p className="font-stat text-sm font-bold">{formatProgramPoints(y.projectedCost)}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
