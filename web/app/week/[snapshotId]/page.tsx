import { notFound } from "next/navigation";
import { getManifest, getPlayerSpotlight, getPundits, getTeamReport, getTeamSpotlight, getTop25 } from "@/lib/data";
import { generateTeamReport } from "@/lib/teamReport";
import { SiteHeader } from "@/components/SiteHeader";
import { WeekSelector } from "@/components/WeekSelector";
import { TeamSpotlight } from "@/components/TeamSpotlight";
import { PlayerSpotlight } from "@/components/PlayerSpotlight";
import { Top25Board } from "@/components/Top25Board";
import { PunditsPanel } from "@/components/PunditsPanel";
import { TeamReportArticle } from "@/components/TeamReportArticle";

export default async function WeekPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const manifest = await getManifest();

  if (!manifest.availableSnapshots.some((w) => w.snapshotId === snapshotId)) {
    notFound();
  }

  const [top25, teamSpotlight, playerSpotlight, teamReport, pundits] = await Promise.all([
    getTop25(snapshotId),
    getTeamSpotlight(snapshotId),
    getPlayerSpotlight(snapshotId),
    getTeamReport(snapshotId),
    getPundits(snapshotId),
  ]);

  const reportProse = generateTeamReport(teamSpotlight, teamReport, playerSpotlight, top25);
  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader
        manifest={manifest}
        activeSnapshotId={snapshotId}
        viewedSeasonYear={viewed.seasonYear}
        viewedWeek={viewed.gameWeek ?? viewed.week}
      />
      <WeekSelector weeks={manifest.availableSnapshots} activeSnapshotId={snapshotId} />
      <main className="flex w-full flex-1 flex-col gap-6 px-6 py-8 lg:px-10">
        {/* Newspaper spread: lead story at ~66% width, a narrower ~33% rail
            for the pundits roundtable. The rail is a container-query context
            so its column count tracks its own rendered width, not the
            viewport - it's just as narrow when stacked full-width on mobile
            as when it's a sidebar on desktop. */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:sticky lg:top-6 lg:col-span-2">
            <TeamSpotlight data={teamSpotlight} />
          </div>
          <div className="min-w-0">
            <PunditsPanel takes={pundits.takes} />
          </div>
        </div>

        <TeamReportArticle
          teamName={teamSpotlight.team.name.display}
          nickname={teamSpotlight.team.name.nickname}
          colors={teamSpotlight.team.colors}
          prose={reportProse}
          report={teamReport}
        />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0 lg:sticky lg:top-6">
            <PlayerSpotlight data={playerSpotlight} />
          </div>
          <div className="min-w-0">
            <Top25Board data={top25} />
          </div>
        </div>
      </main>
      <footer className="border-t border-border px-6 py-6 text-center text-xs text-muted">
        Generated {new Date(teamSpotlight.generatedAt).toLocaleString()} · snapshot {snapshotId}
      </footer>
    </div>
  );
}
