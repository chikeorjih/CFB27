import type { Manifest } from "@/lib/types";
import { WeekSelector } from "./WeekSelector";

export function SiteHeader({
  manifest,
  activeSnapshotId,
  viewedSeasonYear,
  viewedWeek,
}: {
  manifest: Manifest;
  activeSnapshotId: string;
  viewedSeasonYear: number;
  viewedWeek: number;
}) {
  const isLatest = manifest.currentSnapshot.snapshotId === activeSnapshotId;
  return (
    <header className="border-b border-border bg-surface/80 backdrop-blur-sm">
      <div className="flex w-full flex-col gap-2 px-6 py-2.5 sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="font-headline text-lg font-bold italic sm:text-xl">The Weekly Snap</h1>
          <WeekSelector weeks={manifest.availableSnapshots} activeSnapshotId={activeSnapshotId} />
        </div>
        <div className="text-left text-xs text-muted sm:text-right">
          <p>
            Season {viewedSeasonYear + 1} · Week {viewedWeek + 1}
            {!isLatest && <span className="ml-1.5 text-muted/70">(viewing history)</span>}
          </p>
          <p>
            {manifest.archiveDepth} week{manifest.archiveDepth === 1 ? "" : "s"} archived
          </p>
        </div>
      </div>
    </header>
  );
}
