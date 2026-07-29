"use client";

import { useState } from "react";
import { TeamBadge } from "@/components/TeamBadge";
import type { GamedayPreviewBigGame, GamedayPreviewPick } from "@/lib/types";

// Styled after ESPN College GameDay's picks strip: the pundit's name on a
// plain black label, then a solid team-color swatch with the pick's logo
// large and centered - the colored block is what actually reads as "the
// pick" at a glance. No headshot - just the name, so the pick itself stays
// the focal point of each card.
function PreviewPickCard({ pick }: { pick: GamedayPreviewPick }) {
  const firstName = pick.speaker.split(" ")[0];
  const teamPrimary = pick.colors.primary ?? "#1a1d22";

  return (
    <div className="flex flex-col">
      <p className="truncate bg-black px-1.5 py-2 text-center text-[11px] font-bold uppercase tracking-wide text-white">{firstName}</p>
      <div className="flex flex-1 items-center justify-center p-2" style={{ backgroundColor: teamPrimary }}>
        <div
          style={{
            filter: "drop-shadow(1px 0 0 white) drop-shadow(-1px 0 0 white) drop-shadow(0 1px 0 white) drop-shadow(0 -1px 0 white)",
          }}
        >
          <TeamBadge short={pick.teamShort} display={pick.teamName} colors={pick.colors} size="xl" />
        </div>
      </div>
    </div>
  );
}

// Predictions start hidden behind a button - the script above is meant to
// be read first, predictions are the "reveal" payoff after. Two separate
// sets: the user's own team's upcoming game, and the single biggest
// matchup happening anywhere else in the country that week.
export function PredictionsReveal({
  myTeamLabel,
  picks,
  bigGame,
}: {
  myTeamLabel: string;
  picks: GamedayPreviewPick[];
  bigGame: GamedayPreviewBigGame | null;
}) {
  const hasMyTeamPicks = picks.length > 0;
  const [revealed, setRevealed] = useState(false);
  // Only one matchup's picks show at a time - "myTeam" is the default since
  // it's the game the whole page is about; "bigGame" is opt-in via the tab.
  // On a bye week there are no "myTeam" picks at all (see build.js), so the
  // Big Game becomes the only thing to reveal.
  const [activeTab, setActiveTab] = useState<"myTeam" | "bigGame">(hasMyTeamPicks ? "myTeam" : "bigGame");

  if (!hasMyTeamPicks && !bigGame) {
    return <p className="text-white/70">No picks yet - the crew weighs in once there&apos;s a game on the schedule.</p>;
  }

  if (!revealed) {
    return (
      <div className="flex flex-1 items-end justify-start">
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="cursor-pointer border border-white/30 bg-black/60 px-5 py-2.5 font-stat text-xs font-bold uppercase tracking-wide text-white transition-colors hover:border-white/60 hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          Show Predictions
        </button>
      </div>
    );
  }

  const bigGameLabel = bigGame ? `${bigGame.away.name.short} @ ${bigGame.home.name.short}` : "";
  const activePicks = activeTab === "bigGame" && bigGame ? bigGame.picks : picks;

  return (
    <div className="flex flex-1 flex-col justify-end">
      {bigGame && hasMyTeamPicks && (
        <div className="mb-3 flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("myTeam")}
            className={`cursor-pointer border px-3 py-1 font-stat text-[10px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
              activeTab === "myTeam" ? "border-white bg-white text-black" : "border-white/30 bg-black/60 text-white hover:border-white/60 hover:bg-black/75"
            }`}
          >
            {myTeamLabel}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bigGame")}
            className={`cursor-pointer border px-3 py-1 font-stat text-[10px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
              activeTab === "bigGame" ? "border-white bg-white text-black" : "border-white/30 bg-black/60 text-white hover:border-white/60 hover:bg-black/75"
            }`}
          >
            Game of the Week: {bigGameLabel}
          </button>
        </div>
      )}
      {bigGame && !hasMyTeamPicks && (
        <div className="mb-3">
          <span className="border border-white/30 bg-black/60 px-3 py-1 font-stat text-[10px] font-semibold uppercase tracking-wide text-white">
            Game of the Week: {bigGameLabel}
          </span>
        </div>
      )}

      {/* Overlaps the chat panel below by 10px (negative margin, pulled
          above it with z-10) and casts its own shadow down onto it, so the
          cards read as physically sitting on top of that panel rather than
          just stacked above it in the flow. */}
      <div className="relative z-10 -mb-[10px] grid grid-cols-4 gap-3 shadow-[0_10px_16px_-2px_rgba(0,0,0,0.75)]">
        {activePicks.map((pick) => (
          <PreviewPickCard key={pick.personaId} pick={pick} />
        ))}
      </div>
    </div>
  );
}
