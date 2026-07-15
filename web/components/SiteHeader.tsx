import type { Manifest } from "@/lib/types";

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
    <header className="border-b border-border bg-surface/60">
      <div className="flex w-full flex-col gap-1 px-6 py-6 sm:flex-row sm:items-end sm:justify-between lg:px-10">
        <div>
          <p className="eyebrow text-[11px] text-muted">{manifest.userTeamName} Dynasty Beat</p>
          <h1 className="font-headline text-3xl font-bold italic sm:text-4xl">The Weekly Snap</h1>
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
