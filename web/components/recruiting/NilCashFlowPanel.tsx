import type { RecruitingBudgetData } from "@/lib/types";
import { formatProgramPoints } from "@/lib/format";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="eyebrow text-[10px] text-muted">{label}</p>
      <p className="font-stat text-xl font-bold">{value}</p>
    </div>
  );
}

export function NilCashFlowPanel({ nilCashFlow, programPoints }: { nilCashFlow: RecruitingBudgetData["nilCashFlow"]; programPoints: RecruitingBudgetData["programPoints"] }) {
  const categories = [
    { label: "Recruiting", value: programPoints.spentByCategory.recruiting },
    { label: "Facilities", value: programPoints.spentByCategory.facilities },
    { label: "Staff", value: programPoints.spentByCategory.staff },
    { label: "NIL", value: programPoints.spentByCategory.nil },
  ];
  const totalSpent = categories.reduce((sum, c) => sum + (c.value ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 @sm:grid-cols-4">
        <Stat label="In Flight (not yet locked)" value={formatProgramPoints(nilCashFlow.totalInFlight)} />
        <Stat label="Committed" value={formatProgramPoints(nilCashFlow.totalCommitted)} />
        <Stat label="Remaining Program Points" value={formatProgramPoints(nilCashFlow.remainingProgramPoints)} />
        <Stat label="Total Budget" value={formatProgramPoints(nilCashFlow.programPointBudget)} />
      </div>

      <p className="text-xs text-muted">
        Offers deduct from your remaining Program Points immediately and refund automatically if a recruit commits elsewhere or you drop them - the
        remaining-points figure above already reflects that in real time, so it&apos;s the live &quot;how much more can I safely put in flight&quot; number.
      </p>

      <div>
        <p className="eyebrow mb-2 text-[10px] text-muted">Program Points Spend (Blueprint)</p>
        <div className="space-y-2">
          {categories.map((c) => {
            const pct = totalSpent > 0 ? Math.round(((c.value ?? 0) / totalSpent) * 100) : 0;
            return (
              <div key={c.label} className="flex items-center gap-3 text-xs">
                <span className="w-20 shrink-0 text-muted">{c.label}</span>
                <div className="h-2 flex-1 overflow-hidden bg-border/60">
                  <div className="h-full bg-foreground/60" style={{ width: `${pct}%` }} />
                </div>
                <span className="font-stat w-28 shrink-0 text-right">{formatProgramPoints(c.value)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
