import { getManifest, getPlayerSpotlight, getPundits, getTeamReport, getTeamSpotlight, getTop25 } from "@/lib/data";
import { generateTeamReport } from "@/lib/teamReport";
import { getHeroImage } from "@/lib/heroImage";
import { getStudioImage } from "@/lib/studioImage";
import { HeroBackground } from "@/components/HeroBackground";
import { TeamSpotlight } from "@/components/TeamSpotlight";
import { BoxScore } from "@/components/BoxScore";
import { FlipCard } from "@/components/FlipCard";
import { PlayerSpotlight } from "@/components/PlayerSpotlight";
import { Top25Board } from "@/components/Top25Board";
import { PunditsPanel } from "@/components/PunditsPanel";
import { TeamReportArticle } from "@/components/TeamReportArticle";
import { Reveal } from "@/components/Reveal";

export default async function WeekPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const manifest = await getManifest();

  const [top25, teamSpotlight, playerSpotlight, teamReport, pundits] = await Promise.all([
    getTop25(snapshotId),
    getTeamSpotlight(snapshotId),
    getPlayerSpotlight(snapshotId),
    getTeamReport(snapshotId),
    getPundits(snapshotId),
  ]);

  const reportProse = generateTeamReport(teamSpotlight, teamReport, playerSpotlight, top25);
  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;
  const weekNumber = (viewed.gameWeek ?? viewed.week) + 1;
  const heroImage = await getHeroImage(weekNumber);
  const studioImage = getStudioImage(weekNumber);

  return (
    <>
      <div className="w-full px-6 pt-6 lg:px-10">
        {/* Team Spotlight and the Pundits Desk share one bordered container -
            two columns inside it (60% / 40%) rather than two separate cards. */}
        <section className={`border ${heroImage ? "border-white/15 shadow-2xl shadow-black/50" : "border-border bg-surface"}`}>
          <div
            className="h-1.5 w-full"
            style={{
              background: `linear-gradient(90deg, ${teamSpotlight.team.colors.primary ?? "#333"}, ${teamSpotlight.team.colors.secondary ?? "#666"})`,
            }}
          />
          <div className="grid grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-border">
            {/* The hero photo is scoped to just this column - HeroBackground
                fills it via absolute inset-0, so it covers exactly the Team
                Spotlight content's own height, not the pundits rail. */}
            <div className="relative min-w-0 lg:sticky lg:top-6">
              {heroImage && <HeroBackground src={heroImage} />}
              <Reveal>
                <FlipCard front={<TeamSpotlight data={teamSpotlight} faded={!!heroImage} />} back={<BoxScore data={teamSpotlight} playerSpotlight={playerSpotlight} />} />
              </Reveal>
            </div>
            <div className="min-w-0 bg-surface">
              <Reveal delay={0.15}>
                <PunditsPanel takes={pundits.takes} teamName={teamSpotlight.team.name.display} studioImage={studioImage} snapshotId={snapshotId} />
              </Reveal>
            </div>
          </div>
        </section>
      </div>

      <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
        <Reveal>
          <TeamReportArticle
            teamName={teamSpotlight.team.name.display}
            nickname={teamSpotlight.team.name.nickname}
            colors={teamSpotlight.team.colors}
            prose={reportProse}
            report={teamReport}
          />
        </Reveal>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0 lg:sticky lg:top-6">
            <Reveal>
              <PlayerSpotlight data={playerSpotlight} />
            </Reveal>
          </div>
          <div className="min-w-0">
            <Reveal delay={0.15}>
              <Top25Board data={top25} />
            </Reveal>
          </div>
        </div>
      </main>
      <footer className="border-t border-border px-6 py-6 text-center text-xs text-muted">
        Generated {new Date(teamSpotlight.generatedAt).toLocaleString()} · snapshot {snapshotId}
      </footer>
    </>
  );
}
