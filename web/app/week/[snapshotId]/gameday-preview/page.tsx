import Image from "next/image";
import { getGamedayPreview, getManifest, getSeasonContext } from "@/lib/data";
import { getOutdoorImage } from "@/lib/outdoorImage";
import { getPunditPhoto } from "@/lib/punditPhotos";
import { PUNDIT_COLORS } from "@/lib/punditColors";
import { Reveal } from "@/components/Reveal";
import { TeamBadge } from "@/components/TeamBadge";
import { PredictionsReveal } from "@/components/PredictionsReveal";
import type { GamedayPreviewOtherGame, GamedayPreviewPick, PickTallyEntry, RecapShowLine } from "@/lib/types";

// Same chat-bubble treatment as the Gameday Final page's script, so the two
// Gameday sub-pages read as one consistent format - Rece anchors the left
// side as the host, the other three respond from the right.
const HOST_PERSONA_ID = "analyst";

function ScriptLine({ line, weekNumber }: { line: RecapShowLine; weekNumber: number }) {
  const photo = getPunditPhoto(line.personaId, weekNumber);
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

// Whichever pundits picked one side of a matchup, stacked as small name
// labels on the inner side of that side's logo (the edge facing the "@ WK"
// center divider) - same white-on-black label treatment as a pick card in
// the predictions reveal, just smaller since several can stack up here.
// Up to 4 pundits can pick one side - a 2-column grid (wraps to 2 rows once
// there are 3+ picks) instead of a single stack, so it stays compact
// underneath the logo rather than growing tall.
function PickNames({ picks }: { picks: GamedayPreviewPick[] }) {
  if (picks.length === 0) return null;
  return (
    <div className="grid w-full min-w-0 grid-cols-2 gap-0.5">
      {picks.map((pick) => (
        <span
          key={pick.personaId}
          className="min-w-0 truncate border border-white/10 bg-black/2 px-1 py-1 text-center text-[8px] uppercase text-white backdrop-blur-md"
        >
          {pick.speaker.split(" ")[0]}
        </span>
      ))}
    </div>
  );
}

// A scheduled (not yet played) matchup for another ranked team - away @
// home, both sides' rank if they have one, no score since it hasn't
// happened yet. Each pundit who picked a side gets a name label stacked in
// a grid underneath that side's logo instead of a headshot, so the whole
// card stays compact enough for a 2-column grid.
function UpcomingGameCard({ game }: { game: GamedayPreviewOtherGame }) {
  const awayPicks = game.picks.filter((p) => p.teamId === game.away.id);
  const homePicks = game.picks.filter((p) => p.teamId === game.home.id);

  return (
    <div className="border border-border bg-black/60 px-4 py-3 shadow-lg shadow-black/50 backdrop-blur-xl">
      {/* Away/home columns are equal-width (1fr each) with VS as a fixed
          middle column, so the logo rows stay evenly spaced and centered
          around VS regardless of how wide either side's pick-names grid
          happens to be below them. */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        <div className="flex min-w-0 flex-col items-center gap-1.5">
          <div className="flex h-[35px] items-center gap-1.5">
            {game.away.rank && <span className="font-stat text-[10px] font-bold text-white/40">#{game.away.rank}</span>}
            <div
              title={game.away.name}
              style={{
                filter: "drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white)",
              }}
            >
              <TeamBadge short={game.away.short} display={game.away.name} colors={game.away.colors} pixels={35} />
            </div>
          </div>
          <PickNames picks={awayPicks} />
        </div>
        <div className="flex h-[35px] shrink-0 items-center">
          <span className="font-headline text-sm font-bold text-white/70">VS</span>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1.5">
          <div className="flex h-[35px] items-center gap-1.5">
            <div
              title={game.home.name}
              style={{
                filter: "drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white)",
              }}
            >
              <TeamBadge short={game.home.short} display={game.home.name} colors={game.home.colors} pixels={35} />
            </div>
            {game.home.rank && <span className="font-stat text-[10px] font-bold text-white/40">#{game.home.rank}</span>}
          </div>
          <PickNames picks={homePicks} />
        </div>
      </div>
    </div>
  );
}

// Full-width strip below the other-games list - each pundit's running
// correct/incorrect record for the season so far. Forward-only tally
// computed at build time (see buildSeasonPickTally in src/build.js).
function PickTallyCard({ tally, weekNumber }: { tally: PickTallyEntry[]; weekNumber: number }) {
  return (
    <div className="mt-3 shrink-0 border border-border bg-black/60 p-4 shadow-lg shadow-black/50 backdrop-blur-xl">
      <p className="eyebrow mb-3 text-[10px] text-white/50">Season Pick Record · Game of the Week</p>
      <div className="grid grid-cols-4 gap-3">
        {tally.map((entry) => {
          const photo = getPunditPhoto(entry.personaId, weekNumber);
          const firstName = entry.speaker.split(" ")[0];
          return (
            <div key={entry.personaId} className="flex flex-col items-center gap-1.5">
              <div className="relative h-[45px] w-[45px] shrink-0 overflow-hidden">
                {photo && <Image src={photo} alt={entry.speaker} fill className="object-cover object-top" sizes="45px" />}
              </div>
              <p className="truncate text-[10px] font-bold uppercase tracking-wide text-white">{firstName}</p>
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
  const [preview, seasonContext] = await Promise.all([getGamedayPreview(snapshotId), getSeasonContext(snapshotId)]);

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
      <section className="relative h-[46rem] overflow-hidden border border-white/15 shadow-2xl shadow-black/50">
        <Image src={outdoorImage} alt="" fill priority className="object-cover object-[50%_35%]" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/85" />

        <div className="relative z-10 grid h-full grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-white/15">
          <Reveal className="flex h-full min-w-0 flex-col overflow-hidden">
            <div className="p-6">
              <div className="flex items-center gap-2">
                <p className="eyebrow text-[11px] text-white/70">Gameday</p>
                {seasonContext.phase === "preseason" && (
                  <span className="eyebrow bg-white/15 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">Preseason</span>
                )}
                {seasonContext.isByeWeek && (
                  <span className="eyebrow bg-white/15 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">Bye Week</span>
                )}
              </div>
              <h1 className="font-headline mt-1 text-3xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Gameday Preview</h1>
              <p className="mt-2 text-sm text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {preview.opponent
                  ? `${seasonContext.isByeWeek ? "On Bye - Up Next: " : seasonContext.phase === "preseason" ? "Season Opener: " : "Up Next: "}${preview.userTeam.name.display} ${preview.isHome ? "hosts" : "at"} ${preview.opponent.name.display} · Week ${(preview.week ?? 0) + 1}`
                  : seasonContext.phase === "preseason"
                    ? "The schedule hasn't locked in yet - check back once Week 1 approaches."
                    : "No games left on the schedule this season."}
              </p>
            </div>

            {/* Predictions button/section - moved out of the script strip
                below so it sits right above it instead of scrolling along
                with the script. */}
            <div className="flex flex-1 flex-col justify-end px-6">
              <PredictionsReveal myTeamLabel="Crew Picks - Upcoming Game" picks={preview.picks} bigGame={preview.bigGame} />
            </div>

            {/* Script strip - same treatment as the Gameday Final page's
                script strip (solid bg-surface, not translucent), fixed at
                ~30% of the column's height, scrolling internally rather
                than growing the card. */}
            <div className="flex h-[30%] shrink-0 flex-col overflow-y-auto border-t border-white/10 bg-surface p-5 shadow-[0_-10px_24px_-4px_rgba(0,0,0,0.85)]">
              {preview.script.length > 0 && (
                <div className="shrink-0 space-y-4">
                  {preview.script.map((segment) => (
                    <div key={segment.id}>
                      <p className="eyebrow mb-2 text-[10px] text-white/50">{segment.heading}</p>
                      <div className="space-y-3">
                        {segment.lines.map((line, i) => (
                          <ScriptLine key={i} line={line} weekNumber={weekNumber} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Reveal>

          <Reveal delay={0.15} className="flex h-full min-w-0 flex-col">
            {/* Local copy of the outdoor photo, painted inside this same
                Reveal-transformed subtree (same pattern as the Helmet
                Stickers panel's studiobkg layer) - the cards' backdrop-blur
                was sampling the shared outdoorImage sitting outside this
                Reveal at the section level, and backdrop-filter sampling
                across a stacking-context boundary into a non-transformed
                ancestor mid-animation is what left it unblurred until the
                transform settled. Keeping everything it samples inside the
                same transformed layer fixes that. */}
            <div className="relative flex h-full flex-col overflow-hidden border-l border-white/10">
              <div className="pointer-events-none absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url('${outdoorImage}')` }} />
              <div className="pointer-events-none absolute inset-0 bg-white/10" />
              <div className="pointer-events-none absolute inset-0 bg-black/20" />
              <div className="relative flex h-full flex-col p-6">
                <p className="eyebrow text-white/70">Around the Country</p>
                <h2 className="font-headline mt-1 text-2xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Other Big Games</h2>
                {preview.otherGames.length > 0 ? (
                  <div className="mt-5 grid flex-1 grid-cols-2 content-start gap-3 overflow-y-auto">
                    {preview.otherGames.slice(0, 6).map((otherGame, i) => (
                      <UpcomingGameCard key={i} game={otherGame} />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 flex-1 text-white/70">No other ranked matchups left on the schedule.</p>
                )}
                {preview.pickTally.length > 0 && <PickTallyCard tally={preview.pickTally} weekNumber={weekNumber} />}
              </div>

              {/* Left shadow so the Gameday Preview column reads as casting
                  a shadow onto this panel, same treatment as the Helmet
                  Stickers panel on the Gameday Final page - an overlay (not
                  this div's own box-shadow, which would paint behind its
                  children) so it stays visible over the background photo
                  and the cards themselves. */}
              <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-5 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
