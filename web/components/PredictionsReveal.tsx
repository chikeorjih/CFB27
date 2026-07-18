"use client";

import { useState } from "react";
import Image from "next/image";
import { PUNDIT_PHOTOS } from "@/lib/punditPhotos";
import { PUNDIT_COLORS } from "@/lib/punditColors";
import { TeamBadge } from "@/components/TeamBadge";
import type { GamedayPreviewBigGame, GamedayPreviewPick } from "@/lib/types";

// Styled after ESPN College GameDay's picks strip: a small headshot badge
// above each name, then a solid team-color swatch with the pick's logo
// large and centered - the colored block is what actually reads as "the
// pick" at a glance. Persona colors stay on the name label (that's still
// each pundit's own identity); the pick itself is all team color/logo, not
// persona color.
function PreviewPickCard({ pick }: { pick: GamedayPreviewPick }) {
  const photo = PUNDIT_PHOTOS[pick.personaId];
  const color = PUNDIT_COLORS[pick.personaId] ?? "#999";
  const firstName = pick.speaker.split(" ")[0];
  const teamPrimary = pick.colors.primary ?? "#1a1d22";

  return (
    <div className="flex flex-col">
      <div className="flex justify-center pt-3">
        <div
          className="relative h-10 w-10 shrink-0 overflow-hidden border-2"
          style={{ borderColor: color, boxShadow: "0 0 12px 5px rgba(0,0,0,0.75)" }}
        >
          {photo && <Image src={photo} alt={pick.speaker} fill className="object-cover object-top" sizes="40px" />}
        </div>
      </div>
      <p className="truncate px-1.5 pt-1.5 text-center text-[11px] font-bold uppercase tracking-wide text-white">{firstName}</p>
      <div className="mt-1.5 flex flex-1 items-center justify-center p-2" style={{ backgroundColor: teamPrimary }}>
        <TeamBadge short={pick.teamShort} display={pick.teamName} colors={pick.colors} size="xl" />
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
  const [revealed, setRevealed] = useState(false);

  if (picks.length === 0) {
    return <p className="text-white/70">No picks yet - the crew weighs in once there&apos;s a game on the schedule.</p>;
  }

  if (!revealed) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="cursor-pointer border border-white/30 bg-white/10 px-5 py-2.5 font-stat text-xs font-bold uppercase tracking-wide text-white transition-colors hover:border-white/60 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          Show Predictions
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-4">
      <div>
        <p className="eyebrow mb-2 text-[10px] text-white/70">{myTeamLabel}</p>
        <div className="grid grid-cols-4 gap-3">
          {picks.map((pick) => (
            <PreviewPickCard key={pick.personaId} pick={pick} />
          ))}
        </div>
      </div>

      {bigGame && (
        <div>
          <p className="eyebrow mb-2 text-[10px] text-white/70">
            Big Game of the Week: {bigGame.away.name.short} @ {bigGame.home.name.short}
          </p>
          <div className="grid grid-cols-4 gap-3">
            {bigGame.picks.map((pick) => (
              <PreviewPickCard key={pick.personaId} pick={pick} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
