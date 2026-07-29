import { getManifest, getPlayerSpotlight, getPundits, getTeamSpotlight, getTop25 } from "@/lib/data";
import { getStudioImage } from "@/lib/studioImage";
import { TeamSpotlight } from "@/components/TeamSpotlight";
import { BoxScore } from "@/components/BoxScore";
import { FlipCard } from "@/components/FlipCard";
import { Top25Board } from "@/components/Top25Board";
import { PunditsPanel } from "@/components/PunditsPanel";
import { Reveal } from "@/components/Reveal";

export default async function WeekPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const manifest = await getManifest();

  const [top25, teamSpotlight, playerSpotlight, pundits] = await Promise.all([
    getTop25(snapshotId),
    getTeamSpotlight(snapshotId),
    getPlayerSpotlight(snapshotId),
    getPundits(snapshotId),
  ]);

  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;
  const weekNumber = (viewed.gameWeek ?? viewed.week) + 1;
  const studioImage = getStudioImage(weekNumber);

  return (
    <>
      <div className="w-full px-6 pt-6 lg:px-10">
        {/* Team Spotlight and the Pundits Desk share one bordered container -
            two columns inside it (60% / 40%) rather than two separate cards. */}
        <section className="border border-border bg-surface">
          <div className="grid grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-border">
            {/* z-10 (above the Gameday Crew column's default stacking)
                keeps this on top while that panel's Reveal slides in from
                the left underneath it - without it, the panel's own
                translateX transform (which creates its own stacking
                context) would paint over Team Spotlight while the two
                visually overlap mid-animation. */}
            <div className="relative z-10 min-w-0 lg:sticky lg:top-6">
              <Reveal>
                <FlipCard front={<TeamSpotlight data={teamSpotlight} />} back={<BoxScore data={teamSpotlight} playerSpotlight={playerSpotlight} />} />
              </Reveal>
            </div>
            {/* self-stretch overrides the row's items-start so this column
                matches the (usually taller) Team Spotlight column's height,
                and flex-col + Reveal's flex-1 lets PunditsPanel's own
                background fill that extra height instead of stopping short
                partway down with plain panel background below it.
                overflow-hidden clips the left-to-right slide-in to this
                column's own bounds - z-index alone doesn't prevent it from
                visually showing through Team Spotlight while THAT panel is
                also mid-fade (partial opacity lets whatever's stacked
                underneath bleed through, regardless of paint order), so the
                slide needs to be physically contained instead. */}
            <div className="relative flex min-w-0 flex-col self-stretch overflow-hidden bg-surface">
              <Reveal delay={0.15} direction="left" className="flex min-h-0 flex-1 flex-col">
                <PunditsPanel takes={pundits.takes} teamName={teamSpotlight.team.name.display} studioImage={studioImage} snapshotId={snapshotId} />
              </Reveal>
              {/* Left shadow so the Team Spotlight column reads as casting a
                  shadow onto this whole panel, not just a plain divider line -
                  an overlay (not this div's own box-shadow, which paints
                  behind its children and would be hidden under the hero
                  photo and pundit cards) so it stays visible over everything
                  in this column, studio backgrounds included. */}
              <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-5 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
            </div>
          </div>
        </section>
      </div>

      <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
        <Reveal>
          <Top25Board data={top25} />
        </Reveal>
      </main>
      <footer className="border-t border-border px-6 py-6 text-center text-xs text-muted">
        Generated {new Date(teamSpotlight.generatedAt).toLocaleString()} · snapshot {snapshotId}
      </footer>
    </>
  );
}
