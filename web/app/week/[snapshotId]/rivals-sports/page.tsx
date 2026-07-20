import { getNationalStories, getPlayerSpotlight, getTeamReport, getTeamSpotlight, getTop25 } from "@/lib/data";
import { generateTeamReport } from "@/lib/teamReport";
import { TeamReportArticle } from "@/components/TeamReportArticle";
import { Reveal } from "@/components/Reveal";

export default async function RivalsSportsPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;

  const [top25, teamSpotlight, playerSpotlight, teamReport, nationalStories] = await Promise.all([
    getTop25(snapshotId),
    getTeamSpotlight(snapshotId),
    getPlayerSpotlight(snapshotId),
    getTeamReport(snapshotId),
    getNationalStories(snapshotId),
  ]);

  const reportProse = generateTeamReport(teamSpotlight, teamReport, playerSpotlight, top25);

  return (
    <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
      <Reveal>
        <TeamReportArticle
          teamName={teamSpotlight.team.name.display}
          nickname={teamSpotlight.team.name.nickname}
          colors={teamSpotlight.team.colors}
          prose={reportProse}
          report={teamReport}
          playerSpotlight={playerSpotlight}
          nationalStories={nationalStories.stories}
        />
      </Reveal>
    </main>
  );
}
