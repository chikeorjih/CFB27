import Image from "next/image";
import { getGamedayPreview, getManifest } from "@/lib/data";
import { getOutdoorImage } from "@/lib/outdoorImage";
import { PUNDIT_PHOTOS } from "@/lib/punditPhotos";
import { PUNDIT_COLORS } from "@/lib/punditColors";
import { Reveal } from "@/components/Reveal";
import { TeamBadge } from "@/components/TeamBadge";
import { PredictionsReveal } from "@/components/PredictionsReveal";
import type { GamedayPreviewOtherGame, GamedayPreviewPick, PickTallyEntry, RecapShowLine } from "@/lib/types";

// Same chat-bubble treatment as the Gameday Final page's script, so the two
// Gameday sub-pages read as one consistent format - Kirk anchors the left
// side as the host, the other three respond from the right.
const HOST_PERSONA_ID = "analyst";

function ScriptLine({ line }: { line: RecapShowLine }) {
  const photo = PUNDIT_PHOTOS[line.personaId];
  const color = PUNDIT_COLORS[line.personaId] ?? "#999";
  const isHost = line.personaId === HOST_PERSONA_ID;

  return (
    <div className={`flex gap-2.5 ${isHost ? "flex-row" : "flex-row-reverse"}`}>
      <div className="relative h-8 w-8 shrink-0 overflow-hidden border" style={{ borderColor: color }}>
        {photo && <Image src={photo} alt={line.speaker} fill className="object-cover" sizes="32px" />}
      </div>
      <div className={`flex min-w-0 max-w-[80%] flex-col ${isHost ? "items-start" : "items-end"}`}>
        <p className="text-xs font-semibold" style={{ color }}>
          {line.speaker}
        </p>
        <div className="mt-1 border px-3 py-2" style={{ borderColor: `${color}55`, background: `${color}22` }}>
          <p className="text-sm leading-snug text-white/95">{line.text}</p>
        </div>
      </div>
    </div>
  );
}

// Small headshot badges for whichever pundits picked one side of a matchup -
// overlapping slightly, anchored under that side of the card (away picks
// hug the left edge, home picks hug the right edge, mirroring the team
// layout directly above them).
function PickAvatars({ picks, side }: { picks: GamedayPreviewPick[]; side: "away" | "home" }) {
  if (picks.length === 0) return <div />;
  return (
    <div className={`flex ${side === "home" ? "flex-row-reverse space-x-reverse" : "flex-row"} -space-x-1.5`}>
      {picks.map((pick) => {
        const photo = PUNDIT_PHOTOS[pick.personaId];
        const color = PUNDIT_COLORS[pick.personaId] ?? "#999";
        return (
          <div
            key={pick.personaId}
            title={`${pick.speaker} picks ${pick.teamShort}`}
            className="relative h-5 w-5 shrink-0 overflow-hidden border-2 border-surface-raised"
            style={{ borderColor: color }}
          >
            {photo && <Image src={photo} alt={pick.speaker} fill className="object-cover object-top" sizes="20px" />}
          </div>
        );
      })}
    </div>
  );
}

// A scheduled (not yet played) matchup for another ranked team - away @
// home, both sides' rank if they have one, no score since it hasn't
// happened yet. Underneath, each pundit's headshot sits below the team
// they picked to win.
function UpcomingGameCard({ game }: { game: GamedayPreviewOtherGame }) {
  const awayPicks = game.picks.filter((p) => p.teamId === game.away.id);
  const homePicks = game.picks.filter((p) => p.teamId === game.home.id);

  return (
    <div className="border border-border bg-surface-raised px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {game.away.rank && <span className="font-stat text-[10px] font-bold text-white/40">#{game.away.rank}</span>}
          <TeamBadge short={game.away.short} display={game.away.name} colors={game.away.colors} size="sm" />
          <span className="truncate font-stat text-sm font-bold text-white">{game.away.short}</span>
        </div>
        <span className="shrink-0 font-stat text-[10px] text-white/40">
          @ <span className="text-white/25">WK {game.week + 1}</span>
        </span>
        <div className="flex min-w-0 items-center justify-end gap-2">
          <span className="truncate font-stat text-sm font-bold text-white">{game.home.short}</span>
          <TeamBadge short={game.home.short} display={game.home.name} colors={game.home.colors} size="sm" />
          {game.home.rank && <span className="font-stat text-[10px] font-bold text-white/40">#{game.home.rank}</span>}
        </div>
      </div>
      {game.picks.length > 0 && (
        <div className="mt-2 flex items-center justify-between">
          <PickAvatars picks={awayPicks} side="away" />
          <PickAvatars picks={homePicks} side="home" />
        </div>
      )}
    </div>
  );
}

// Full-width strip below the other-games list - each pundit's running
// correct/incorrect record for the season so far. Forward-only tally
// computed at build time (see buildSeasonPickTally in src/build.js).
function PickTallyCard({ tally }: { tally: PickTallyEntry[] }) {
  return (
    <div className="mt-3 shrink-0 border border-border bg-surface-raised p-4">
      <p className="eyebrow mb-3 text-[10px] text-white/50">Season Pick Record</p>
      <div className="grid grid-cols-4 gap-3">
        {tally.map((entry) => {
          const photo = PUNDIT_PHOTOS[entry.personaId];
          const color = PUNDIT_COLORS[entry.personaId] ?? "#999";
          const firstName = entry.speaker.split(" ")[0];
          return (
            <div key={entry.personaId} className="flex flex-col items-center gap-1.5">
              <div className="relative h-9 w-9 shrink-0 overflow-hidden border-2" style={{ borderColor: color }}>
                {photo && <Image src={photo} alt={entry.speaker} fill className="object-cover object-top" sizes="36px" />}
              </div>
              <p className="truncate text-[10px] font-bold uppercase tracking-wide" style={{ color }}>
                {firstName}
              </p>
              <p className="font-stat text-sm font-bold text-white">
                {entry.correct}-{entry.incorrect}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default async function GamedayPreviewPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const manifest = await getManifest();
  const preview = await getGamedayPreview(snapshotId);

  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;
  const weekNumber = (viewed.gameWeek ?? viewed.week) + 1;
  const outdoorImage = getOutdoorImage(weekNumber);

  return (
    <div className="w-full px-6 pt-6 lg:px-10">
      {/* Same one-container pattern as the Gameday Final page, minus the
          score ticker - the outdoor set photo is one background shared by
          the entire section (both columns), not just the left one. Both
          columns sit on top of it with translucent panels instead of solid
          fills, so the photo shows through behind the content. */}
      <section className="relative h-[42rem] overflow-hidden border border-white/15 shadow-2xl shadow-black/50">
        <Image src={outdoorImage} alt="" fill priority className="object-cover object-[50%_35%]" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/85" />

        <div className="relative z-10 grid h-full grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-white/15">
          <Reveal className="flex h-full min-w-0 flex-col overflow-hidden">
            <div className="p-6">
              <p className="eyebrow text-[11px] text-white/70">Gameday</p>
              <h1 className="font-headline mt-1 text-3xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Gameday Preview</h1>
              <p className="mt-2 text-sm text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {preview.opponent
                  ? `Up Next: ${preview.userTeam.name.display} ${preview.isHome ? "hosts" : "at"} ${preview.opponent.name.display} · Week ${(preview.week ?? 0) + 1}`
                  : "No games left on the schedule this season."}
              </p>
            </div>

            {/* Script + predictions strip - same treatment as the Gameday
                Final page's script strip (solid bg-surface, not
                translucent), fixed at ~30% of the column's height,
                scrolling internally rather than growing the card. The
                predictions button/section shares this same container,
                right below the script. */}
            <div className="mt-auto flex h-[30%] flex-col overflow-y-auto border-t border-white/10 bg-surface p-5">
              {preview.script.length > 0 && (
                <div className="shrink-0 space-y-4">
                  {preview.script.map((segment) => (
                    <div key={segment.id}>
                      <p className="eyebrow mb-2 text-[10px] text-white/50">{segment.heading}</p>
                      <div className="space-y-3">
                        {segment.lines.map((line, i) => (
                          <ScriptLine key={i} line={line} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-1 flex-col border-t border-white/10 pt-4">
                <PredictionsReveal myTeamLabel="Crew Picks - Upcoming Game" picks={preview.picks} bigGame={preview.bigGame} />
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.15} className="flex h-full min-w-0 flex-col">
            <div className="flex h-full flex-col border-l border-white/10 bg-white/10 p-6 backdrop-blur-[80px]">
              <p className="eyebrow text-white/70">Around the Country</p>
              <h2 className="font-headline mt-1 text-2xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Other Big Games</h2>
              {preview.otherGames.length > 0 ? (
                <div className="mt-5 flex-1 space-y-3 overflow-y-auto">
                  {preview.otherGames.slice(0, 4).map((otherGame, i) => (
                    <UpcomingGameCard key={i} game={otherGame} />
                  ))}
                </div>
              ) : (
                <p className="mt-4 flex-1 text-white/70">No other ranked matchups left on the schedule.</p>
              )}
              {preview.pickTally.length > 0 && <PickTallyCard tally={preview.pickTally} />}
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
