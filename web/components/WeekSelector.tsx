import Link from "next/link";
import type { Manifest } from "@/lib/types";

export function WeekSelector({
  weeks,
  activeSnapshotId,
}: {
  weeks: Manifest["availableSnapshots"];
  activeSnapshotId: string;
}) {
  if (weeks.length <= 1) return null;

  return (
    <nav className="border-b border-border bg-surface/40">
      <div className="flex w-full gap-2 overflow-x-auto px-6 py-3 lg:px-10">
        {weeks.map((w) => {
          const active = w.snapshotId === activeSnapshotId;
          return (
            <Link
              key={w.snapshotId}
              href={`/week/${w.snapshotId}`}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 font-stat text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted hover:border-foreground/40 hover:bg-surface-raised hover:text-foreground"
              }`}
            >
              Week {(w.gameWeek ?? w.week) + 1}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
