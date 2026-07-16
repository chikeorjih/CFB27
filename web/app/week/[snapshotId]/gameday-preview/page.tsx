import Image from "next/image";
import { getManifest, getPundits, getRecapShow, getTeamSpotlight } from "@/lib/data";
import { getOutdoorImage } from "@/lib/outdoorImage";
import { PUNDIT_PHOTOS } from "@/lib/punditPhotos";
import { Reveal } from "@/components/Reveal";
import { TeamBadge } from "@/components/TeamBadge";
import type { PunditTake, Top25TickerGame } from "@/lib/types";

const PUNDIT_COLORS: Record<string, string> = {
  analyst: "#2b6cb0",
  homer: "#c05621",
  skeptic: "#742a2a",
  insider: "#2f855a",
};

// One card per pundit, each showing their existing take on this week's
// spotlighted game (weekRecap + verdict) - the same generated content
// already used on the Recap page's Pundits Desk, just presented as a
// "pick of the week" grid instead of a full read-the-take card.
function PickCard({ take }: { take: PunditTake }) {
  const photo = PUNDIT_PHOTOS[take.id];
  const color = PUNDIT_COLORS[take.id] ?? "#999";

  return (
    <div className="flex flex-col border border-border bg-surface-raised p-3">
      <div className="flex items-center gap-2">
        <div className="relative h-9 w-9 shrink-0 overflow-hidden border" style={{ borderColor: color }}>
          {photo && <Image src={photo} alt={take.name} fill className="object-cover" sizes="36px" />}
        </div>
        <p className="truncate text-sm font-semibold text-white">{take.name}</p>
      </div>
      <p className="mt-2 line-clamp-2 flex-1 text-xs italic leading-snug text-white/70">&ldquo;{take.weekRecap}&rdquo;</p>
      <div className="mt-2 px-2 py-1.5 text-xs font-semibold" style={{ background: `${color}22`, color }}>
        {take.verdict}
      </div>
    </div>
  );
}

// A compact score-line spotlight for another notable game that week - team
// summaries/scores/ranks reused straight from the same top25Ticker data the
// Gameday Final page's scoreboard is built from.
function ImportantGameCard({ game }: { game: Top25TickerGame }) {
  return (
    <div className="flex items-center justify-between gap-3 border border-border bg-surface-raised px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        {game.winner.rank && <span className="font-stat text-[10px] font-bold text-white/40">#{game.winner.rank}</span>}
        <TeamBadge short={game.winner.short} display={game.winner.name} colors={game.winner.colors} size="sm" />
        <span className="truncate font-stat text-sm font-bold text-white">{game.winner.short}</span>
        <span className="font-stat text-sm font-bold text-white">{game.winnerScore}</span>
      </div>
      <span className="shrink-0 text-white/30">-</span>
      <div className="flex min-w-0 items-center justify-end gap-2">
        <span className="font-stat text-sm text-white/60">{game.loserScore}</span>
        <span className="truncate font-stat text-sm text-white/60">{game.loser.short}</span>
        <TeamBadge short={game.loser.short} display={game.loser.name} colors={game.loser.colors} size="sm" />
        {game.loser.rank && <span className="font-stat text-[10px] font-bold text-white/30">#{game.loser.rank}</span>}
      </div>
    </div>
  );
}

export default async function GamedayPreviewPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const manifest = await getManifest();
  const [show, pundits, teamSpotlight] = await Promise.all([getRecapShow(snapshotId), getPundits(snapshotId), getTeamSpotlight(snapshotId)]);

  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;
  const weekNumber = (viewed.gameWeek ?? viewed.week) + 1;
  const outdoorImage = getOutdoorImage(weekNumber);

  // The other four best games league-wide, excluding the user's own game
  // (already the spotlight on the left) - top25Ticker is already sorted
  // best-rank-first, so this is just "the next four" after that exclusion.
  const otherGames = show.top25Ticker.filter((g) => !g.winner.isUserTeam && !g.loser.isUserTeam).slice(0, 4);
  const game = teamSpotlight.game;

  return (
    <div className="w-full px-6 pt-6 lg:px-10">
      {/* Same one-container pattern as the Gameday Final page, minus the
          score ticker - but here the outdoor set photo is one background
          shared by the entire section (both columns), not just the left
          one. The right column sits on top of it with a translucent panel
          instead of a solid fill, so the photo shows through behind the
          other-games list. */}
      <section className="relative h-[42rem] overflow-hidden border border-white/15 shadow-2xl shadow-black/50">
        <Image src={outdoorImage} alt="" fill priority className="object-cover object-[50%_35%]" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/85" />

        <div className="relative z-10 grid h-full grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-white/15">
          <Reveal className="flex h-full min-w-0 flex-col">
            <div className="p-6">
              <p className="eyebrow text-[11px] text-white/70">Gameday</p>
              <h1 className="font-headline mt-1 text-3xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Gameday Preview</h1>
              {game && (
                <p className="mt-2 text-sm text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                  Game of the Week: {teamSpotlight.team.name.display} {game.score.us}-{game.score.opponent} {game.opponent.name}
                </p>
              )}
            </div>

            {/* Crew picks strip - fixed at ~52% of the column's height,
                scrolling internally rather than growing the card. */}
            <div className="mt-auto h-[52%] overflow-y-auto border-t border-white/10 bg-black/35 p-5 backdrop-blur-[2px]">
              <p className="eyebrow mb-3 text-[10px] text-white/70">Crew Picks - Game of the Week</p>
              {pundits.takes.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {pundits.takes.map((take) => (
                    <PickCard key={take.id} take={take} />
                  ))}
                </div>
              ) : (
                <p className="text-white/70">No picks yet this week - the crew weighs in once there&apos;s tape to break down.</p>
              )}
            </div>
          </Reveal>

          <Reveal delay={0.15} className="flex h-full min-w-0 flex-col">
            <div className="flex h-full flex-col bg-black/35 p-6 backdrop-blur-[2px]">
              <p className="eyebrow text-white/70">Around the Country</p>
              <h2 className="font-headline mt-1 text-2xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Other Big Games</h2>
              {otherGames.length > 0 ? (
                <div className="mt-5 flex-1 space-y-3 overflow-y-auto">
                  {otherGames.map((otherGame, i) => (
                    <ImportantGameCard key={i} game={otherGame} />
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-white/70">No other ranked matchups around the country this week.</p>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
