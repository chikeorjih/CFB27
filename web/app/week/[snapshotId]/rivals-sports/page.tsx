import { getHeroImageMeta, getNationalStories, getPlayerSpotlight, getPostgameArticles, getTeamReport, getTeamSpotlight } from "@/lib/data";
import { PostgameArticles } from "@/components/PostgameArticles";
import { Reveal } from "@/components/Reveal";

export default async function RivalsSportsPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;

  const [teamSpotlight, playerSpotlight, teamReport, postgame, nationalStories, heroImageMeta] = await Promise.all([
    getTeamSpotlight(snapshotId),
    getPlayerSpotlight(snapshotId),
    getTeamReport(snapshotId),
    getPostgameArticles(snapshotId),
    getNationalStories(snapshotId),
    getHeroImageMeta(snapshotId),
  ]);

  return (
    <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
      <Reveal>
        <PostgameArticles
          snapshotId={snapshotId}
          teamName={teamSpotlight.team.name.display}
          nickname={teamSpotlight.team.name.nickname}
          colors={teamSpotlight.team.colors}
          postgame={postgame}
          teamReport={teamReport}
          playerSpotlight={playerSpotlight}
          nationalStories={nationalStories.stories}
          heroImageMeta={heroImageMeta}
        />
      </Reveal>
    </main>
  );
}
