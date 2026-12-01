import { asset } from "@/lib/demo";
import Image from "next/image";
import { getManifest, getPlayoffBracket, getRecapShow, getSeasonContext } from "@/lib/data";
import { getStudioImage } from "@/lib/studioImage";
import { getPunditPhoto } from "@/lib/punditPhotos";
import { PUNDIT_COLORS } from "@/lib/punditColors";
import { Reveal } from "@/components/Reveal";
import { TeamBadge } from "@/components/TeamBadge";
import { PlayoffBracket } from "@/components/PlayoffBracket";
import type { HelmetSticker, RecapShowLine, Top25TickerGame } from "@/lib/types";

// Rece hosts/asks the questions, so his lines anchor the left side of the
// conversation like a chat thread; the three panelists responding to him
// anchor the right side.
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
        <div className="mt-1 border px-3 py-2 backdrop-blur-xl" style={{ borderColor: `${color}55`, background: `${color}22` }}>
          <p className="text-[0.74rem] leading-snug text-white/95">{line.text}</p>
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
function HelmetStickerCard({ sticker, weekNumber }: { sticker: HelmetSticker; weekNumber: number }) {
  const photo = getPunditPhoto(sticker.personaId, weekNumber);

  return (
    <div className="flex flex-col border border-border">
      <div
        className="relative h-32 w-full shrink-0 overflow-hidden border-b border-border backdrop-blur-md"
        style={{ background: `linear-gradient(160deg, ${sticker.colors.primary ?? "#333"}66, ${sticker.colors.primary ?? "#333"}40)` }}
      >

        {/* Team logo - the "sticker" applied to the helmet's crown. No
            backdrop box - a crisp white outline hugging the logo's own
            shape instead, stacking four 0-blur directional drop-shadows
            (a single blurred one just reads as a soft glow, not a stroke). */}
        <div
          className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
          style={{
            filter:
              "drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white)",
          }}
        >
          <TeamBadge short={sticker.teamShort} display={sticker.teamName} colors={sticker.colors} size="xl" />
        </div>

        <div className="absolute inset-x-0 bottom-0 p-1.5">
          <p className="truncate text-xs font-bold text-white" style={{ textShadow: "0 0 4px rgba(0,0,0,0.85), 0 0 8px rgba(0,0,0,0.6)" }}>
            {sticker.speaker}
          </p>
        </div>
        <div className="absolute bottom-1.5 right-1.5 h-10 w-10 shrink-0 overflow-hidden border-2 border-border shadow-md shadow-black/50">
          {photo && <Image src={photo} alt={sticker.speaker} fill className="object-cover" sizes="40px" />}
        </div>
      </div>
      {/* Transparent + blurred, same frosted treatment as the pundit cards
          on the recap page - samples the studio photo now sitting behind
          this whole panel instead of a flat surface color. */}
      <div className="flex flex-1 flex-col bg-black/20 p-2 backdrop-blur-xl">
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
  const [show, seasonContext] = await Promise.all([getRecapShow(snapshotId), getSeasonContext(snapshotId)]);
  const isChampionshipWeek = seasonContext.phase === "championship";
  const playoffBracket = isChampionshipWeek ? await getPlayoffBracket(snapshotId) : null;

  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;
  const weekNumber = (viewed.gameWeek ?? viewed.week) + 1;
  const studioImage = getStudioImage(weekNumber);

  return (
    <>
      <div className="w-full px-6 pt-6 lg:px-10">
        {/* Championship Week replaces the whole hero section (studio photo +
            script + Helmet Stickers) with the playoff bracket instead, per
            context/scripts/seasonflow.md Phase 3 - see PlayoffBracket.tsx. */}
        {playoffBracket ? (
          <PlayoffBracket data={playoffBracket} />
        ) : (
        /* Same one-container, 60%/40% pattern as the Recap page - the left
            column carries a studio hero photo as its background with the
            script pinned to a scrollable strip along the bottom third; the
            right column is reserved for the Helmet Stickers feature. */
        <section className="border border-white/15 shadow-2xl shadow-black/50">
          <div className="grid grid-cols-1 items-start lg:grid-cols-[3fr_2fr] lg:divide-x lg:divide-border">
            <Reveal className="min-w-0">
              <div className="relative flex h-[46rem] flex-col overflow-hidden">
                <Image src={studioImage} alt="" fill priority className="object-contain object-[50%_30%]" sizes="(min-width: 1024px) 100vw, 100vw" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/85" />

                <div className="relative z-10 p-6">
                  <div className="flex items-center gap-2">
                    <p className="eyebrow text-[11px] text-white/70">Gameday</p>
                    {seasonContext.phase === "preseason" && (
                      <span className="eyebrow bg-white/15 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">Preseason</span>
                    )}
                    {seasonContext.isByeWeek && (
                      <span className="eyebrow bg-white/15 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">Bye Week</span>
                    )}
                  </div>
                  <h1 className="font-headline mt-1 text-3xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">{show.title}</h1>
                </div>

                {/* Script strip - fixed at ~33% of the column's height,
                    scrolling internally rather than growing the card. The
                    chat background stays put as its own layer while just
                    the text scrolls in the inner div, rather than the
                    image itself scrolling with the content. */}
                <div className="relative z-10 mt-auto h-[40%] overflow-hidden border-t border-white/10">
                  <div
                    className="pointer-events-none absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: `url('${asset("/img/chatbkg.png")}')` }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-black/50" />

                  {/* Drop shadow spilling down from the hero section above -
   
   1788366876245_image.png
   create a prompt for claude code to build an html panel based on this image
   
   Thought for 8s
   Here's a ready-to-use prompt for Claude Code to recreate this ESPN-style social media post panel as an HTML component. I've used placeholder content in the prompt so you can swap in real details — that avoids attributing a quote to a real person for an event that hasn't happened.
   
   Build a single-file, responsive HTML component that recreates an ESPN-style 
   Instagram/social post card. Use inline CSS only (no external files).
   
   LAYOUT: Two-column card, max-width ~900px, dark theme (#0a0a0a background), 
   rounded corners (~12px), subtle border.
   
   LEFT COLUMN (roughly 55% width):
   - A photo area (use a placeholder image or gradient background) showing a 
     celebratory sports moment with confetti overlay effect (small red/white 
     rectangles scattered via CSS, rotated at random angles)
   - Bottom-left overlay banner (dark red background, white text):
     - Small eyebrow text: "2X [CHAMPIONSHIP TITLE]"
     - Large bold headline: "[TEAM NAME]"
     - A gold/yellow pill badge below it: "BACK-TO-BACK"
   - Top-left corner: network logo badge (e.g. "ESPN" in a red rounded box)
   
   RIGHT COLUMN (roughly 45% width), dark background, padded:
   - Header row: circular avatar, bold account name, blue verified checkmark 
     icon, gray timestamp ("31m")
   - Post caption text (white/light gray): a few lines mentioning who said 
     something to whom, after winning an event, with a final colon
   - Blockquote styled with a large decorative quotation mark, italic or 
     regular white text, indented, for the quote itself
   - A line of hashtags in orange/gold text, separated by " | "
   - Divider line
   - "View all X comments" gray link text
   - 3 sample comments, each with: small circular avatar, bold username, 
     gray timestamp, comment text on the next line
   - Bottom engagement bar with icons + counts: heart icon (likes), speech 
     bubble icon (comments), share/retweet icon (shares)
   
   STYLING DETAILS:
   - Font: system sans-serif stack (-apple-system, Segoe UI, Roboto, etc.)
   - White/light-gray text on dark backgrounds throughout
   - Small icons can be inline SVGs (heart, comment bubble, share arrow, 
     verified checkmark)
   - Make it responsive: stack columns vertically on screens under 600px
   
   CONTENT: Use placeholder/generic values for team names, usernames, quotes, 
   and stats so I can swap in real details afterward — don't invent quotes 
   attributed to real people or real events.
   
   Save the result as a single .html file I can open directly in a browser.
   A couple of notes:
   
   I left the actual names, quote, and matchup as placeholders on purpose — the image shows a specific real coach and reporter tied to a 2026–2027 championship game that hasn't happened yet, so I didn't want to bake a fabricated quote from real people into the prompt.
   If you want, tell me the real details you do want in there (once they're real/confirmed) and I can fold them into a finished HTML file directly instead of just the prompt.
   
   
   Write a message…
   
   
   Claude is AI and can make mistakes. Please double-check responses.
   Preview of 1788366876245_image.png
                      an overlay painted after the scrollable content (not
                      this strip's own box-shadow, which would sit behind
                      the chat background/bubbles) so it stays visible over
                      everything here, including chat bubbles scrolled up
                      near the top. */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-12 bg-gradient-to-b from-black/90 to-transparent" />

                  <div className="relative h-full overflow-y-auto p-5">
                    <div className="space-y-5">
                      {show.segments.map((segment) => (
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
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.15} className="min-w-0">
              {/* Same studio-photo backdrop + glass header treatment as the
                  Gameday Crew panel on the recap page - a shared, non-blurred
                  image layer behind everything, with the two header labels
                  as small glass/solid chips instead of plain text. */}
              <div className="relative flex h-[46rem] flex-col overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url('${asset("/img/set.jpg")}')` }}
                />
                <div className="pointer-events-none absolute inset-0 bg-black/30" />

                <div className="relative flex h-full flex-col p-6">
                  <p className="eyebrow w-fit bg-[rgba(198,87,40,1)] px-2 py-1 text-[11px] text-black">Crew Picks of the Week</p>
                  <h2 className="font-headline mt-1 w-fit border border-white/15 bg-black/10 px-2 py-1 text-2xl font-semibold text-white backdrop-blur-[2px]">
                    Helmet Stickers
                  </h2>
                  {show.helmetStickers.length > 0 ? (
                    <div className="mt-5 grid flex-1 grid-cols-2 gap-3 overflow-y-auto">
                      {show.helmetStickers.map((sticker, i) => (
                        <HelmetStickerCard key={i} sticker={sticker} weekNumber={weekNumber} />
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 text-muted">
                      {seasonContext.phase === "preseason"
                        ? "It's the preseason - the crew's Helmet Stickers return once there's tape to break down."
                        : "No games around the country yet this week - the crew's picks return once there's tape to break down."}
                    </p>
                  )}
                </div>

                {/* Left shadow so the Gameday column reads as casting a
                    shadow onto this panel, same treatment as the Gameday
                    Crew panel on the recap page - an overlay (not this
                    div's own box-shadow, which would paint behind its
                    children) so it stays visible over the studio background
                    and the helmet sticker cards themselves. */}
                <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-5 bg-gradient-to-r from-black/70 via-black/25 to-transparent" />
              </div>
            </Reveal>
          </div>
        </section>
        )}

        <div className="mt-6">
          <Top25Ticker games={show.top25Ticker} />
        </div>
      </div>
    </>
  );
}
