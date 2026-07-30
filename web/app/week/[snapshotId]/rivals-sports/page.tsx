import { getHeroImageMeta, getNationalStories, getPlayerSpotlight, getTeamReport, getTeamSpotlight } from "@/lib/data";
import { TeamReportArticle } from "@/components/TeamReportArticle";
import { Reveal } from "@/components/Reveal";

export default async function RivalsSportsPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;

  const [teamSpotlight, playerSpotlight, teamReport, nationalStories, heroImageMeta] = await Promise.all([
    getTeamSpotlight(snapshotId),
    getPlayerSpotlight(snapshotId),
    getTeamReport(snapshotId),
    getNationalStories(snapshotId),
    getHeroImageMeta(snapshotId),
  ]);

  return (
    <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
      <Reveal>
        <TeamReportArticle
          snapshotId={snapshotId}
          teamName={teamSpotlight.team.name.display}
          nickname={teamSpotlight.team.name.nickname}
          colors={teamSpotlight.team.colors}
          report={teamReport}
          playerSpotlight={playerSpotlight}
          nationalStories={nationalStories.stories}
          heroImageMeta={heroImageMeta}
        />
      </Reveal>
    </main>
  );
}
