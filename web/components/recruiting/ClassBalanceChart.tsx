import type { SchoolYear } from "@/lib/types";

const YEAR_ORDER: SchoolYear[] = ["Freshman", "Sophomore", "Junior", "Senior"];

export function ClassBalanceChart({ byYear }: { byYear: Partial<Record<SchoolYear, number>> }) {
  const total = YEAR_ORDER.reduce((sum, y) => sum + (byYear[y] ?? 0), 0);

  return (
    <div className="space-y-2">
      {YEAR_ORDER.map((year) => {
        const count = byYear[year] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return (
          <div key={year} className="flex items-center gap-3 text-xs">
            <span className="w-20 shrink-0 text-muted">{year}</span>
            <div className="h-2 flex-1 overflow-hidden bg-border/60">
              <div className="h-full bg-foreground/60" style={{ width: `${pct}%` }} />
            </div>
            <span className="font-stat w-8 shrink-0 text-right">{count}</span>
          </div>
        );
      })}
    </div>
  );
}
