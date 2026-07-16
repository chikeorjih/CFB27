import Image from "next/image";
import { getManifest, getRecapShow } from "@/lib/data";
import { getStudioImage } from "@/lib/studioImage";
import { PUNDIT_PHOTOS } from "@/lib/punditPhotos";
import { Reveal } from "@/components/Reveal";
import { TeamBadge } from "@/components/TeamBadge";
import type { HelmetSticker, RecapShowLine, Top25TickerGame } from "@/lib/types";

const PUNDIT_COLORS: Record<string, string> = {
  analyst: "#2b6cb0",
  homer: "#c05621",
  skeptic: "#742a2a",
  insider: "#2f855a",
};

// Kirk hosts/asks the questions, so his lines anchor the left side of the
// conversation like a chat thread; the three panelists responding to him
// anchor the right side.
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

// The helmet photo is the shared backdrop for all four cards - the picked
// team's logo sits on the crown like the actual sticker a school would put
// there, and the pundit's headshot moves to the small corner badge (where
// the logo used to sit) since the persona is the "known" element and the
// team is what's new each week.
function HelmetStickerCard({ sticker }: { sticker: HelmetSticker }) {
  const photo = PUNDIT_PHOTOS[sticker.personaId];
  const color = PUNDIT_COLORS[sticker.personaId] ?? "#999";

  return (
    <div className="flex flex-col border border-border bg-surface-raised">
      <div className="relative h-32 w-full shrink-0 overflow-hidden border-b" style={{ borderColor: `${color}55` }}>
        <Image src="/img/helmet.png" alt="" fill className="object-cover" style={{ objectPosition: "58% 42%" }} sizes="(min-width: 1024px) 12vw, 24vw" />
        <div className="absolute inset-0 bg-black/20" />

        {/* Team logo - the "sticker" applied to the helmet's crown. No
            backdrop box - a soft white glow hugging the logo's own shape
            instead, so it reads as light catching the decal rather than a
            sticker-on-a-sticker. */}
        <div
          className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          style={{ filter: "drop-shadow(0 0 6px rgba(255,255,255,0.85)) drop-shadow(0 0 16px rgba(255,255,255,0.5))" }}
        >
          <TeamBadge short={sticker.teamShort} display={sticker.teamName} colors={sticker.colors} size="xl" />
        </div>

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent p-1.5 pt-4">
          <p className="truncate text-xs font-bold" style={{ color, textShadow: "0 1px 2px rgba(0,0,0,0.9)" }}>
            {sticker.speaker}
          </p>
        </div>
        <div className="absolute bottom-1.5 right-1.5 h-10 w-10 shrink-0 overflow-hidden border-2 border-black shadow-md shadow-black/50">
          {photo && <Image src={photo} alt={sticker.speaker} fill className="object-cover" sizes="40px" />}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-2">
        <p className="truncate text-sm font-semibold text-white">{sticker.teamName}</p>
        {sticker.statLine && <p className="font-stat text-xs text-white/50">{sticker.statLine}</p>}
        <p className="mt-1 line-clamp-3 flex-1 text-[11px] leading-snug text-white/75">&ldquo;{sticker.reason}&rdquo;</p>
      </div>
    </div>
  );
}

function TickerScore({ game }: { game: Top25TickerGame }) {
  return (
    <div className="flex shrink-0 items-center gap-2 px-5 py-3">
      {game.winner.rank && <span className="font-stat text-[11px] font-bold text-white/50">#{game.winner.rank}</span>}
      <TeamBadge short={game.winner.short} display={game.winner.name} colors={game.winner.colors} size="sm" />
      <span className="font-stat text-sm font-bold text-white">{game.winner.short}</span>
      <span className="font-stat text-sm font-bold text-white">{game.winnerScore}</span>
      <span className="text-white/30">-</span>
      <span className="font-stat text-sm text-white/60">{game.loserScore}</span>
      <span className="font-stat text-sm text-white/60">{game.loser.short}</span>
      <TeamBadge short={game.loser.short} display={game.loser.name} colors={game.loser.colors} size="sm" />
      {game.loser.rank && <span className="font-stat text-[11px] font-bold text-white/40">#{game.loser.rank}</span>}
      <span className="ml-3 text-white/20">|</span>
    </div>
  );
}

// Right-to-left scrolling score bar - the games list is rendered twice
// back-to-back and the animation shifts it by exactly one copy's width, so
// it loops seamlessly. Speed scales with how many games there are to show,
// so a light week and a loaded Top 25 slate both scroll at roughly the same
// per-game pace instead of one flying by and the other crawling.
function Top25Ticker({ games }: { games: Top25TickerGame[] }) {
  if (!games.length) return null;
  const duration = Math.max(40, games.length * 4);

  return (
    <div className="flex border border-white/15 bg-black">
      <p className="eyebrow flex shrink-0 items-center border-r border-white/15 bg-surface-raised px-4 text-[10px] text-white/70">Top 25 Scoreboard</p>
      <div className="group flex-1 overflow-hidden">
        <div className="flex h-full w-max animate-marquee items-center group-hover:[animation-play-state:paused]" style={{ animationDuration: `${duration}s` }}>
          {[...games, ...games].map((game, i) => (
            <TickerScore key={i} game={game} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default async function GamedayPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const manifest = await getManifest();
  const show = await getRecapShow(snapshotId);

  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;
  const weekNumber = (viewed.gameWeek ?? viewed.week) + 1;
  const studioImage = getStudioImage(weekNumber);

  return (
    <>
      <div className="w-full px-6 pt-6 lg:px-10">
        {/* Same one-container, 60%/40% pattern as the Recap page - the left
            column carries a studio hero photo as its background with the
            script pinned to a scrollable strip along the bottom third; the
            right column is reserved for the Helmet Stickers feature. */}
        <section className="border border-white/15 shadow-2xl shadow-black/50">
          <div className="grid grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-border">
            <Reveal className="min-w-0">
              <div className="relative flex h-[42rem] flex-col overflow-hidden">
                <Image src={studioImage} alt="" fill priority className="object-cover object-[50%_30%]" sizes="(min-width: 1024px) 60vw, 100vw" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/85" />

                <div className="relative z-10 p-6">
                  <p className="eyebrow text-[11px] text-white/70">Gameday</p>
                  <h1 className="font-headline mt-1 text-3xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">{show.title}</h1>
                </div>

                {/* Script strip - fixed at ~33% of the column's height,
                    scrolling internally rather than growing the card. */}
                <div className="relative z-10 mt-auto h-[33%] overflow-y-auto border-t border-white/10 bg-surface p-5">
                  <div className="space-y-5">
                    {show.segments.map((segment) => (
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
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.15} className="min-w-0">
              <div className="flex h-[42rem] flex-col bg-surface p-6">
                <p className="eyebrow text-white/50">Crew Picks of the Week</p>
                <h2 className="font-headline mt-1 text-2xl font-semibold text-white">Helmet Stickers</h2>
                {show.helmetStickers.length > 0 ? (
                  <div className="mt-5 grid flex-1 grid-cols-2 gap-3 overflow-y-auto">
                    {show.helmetStickers.map((sticker, i) => (
                      <HelmetStickerCard key={i} sticker={sticker} />
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-muted">No games around the country yet this week - the crew&apos;s picks return once there&apos;s tape to break down.</p>
                )}
              </div>
            </Reveal>
          </div>
        </section>

        <div className="mt-6">
          <Top25Ticker games={show.top25Ticker} />
        </div>
      </div>
    </>
  );
}
