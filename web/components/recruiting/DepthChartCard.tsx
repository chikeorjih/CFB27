"use client";

import { useState } from "react";
import type { DepthChartPosition, DepthChartPlayer, SchoolYear } from "@/lib/types";
import { POSITION_LABEL } from "@/lib/format";

const YEAR_ABBR: Record<SchoolYear, string> = {
  Freshman: "FR",
  Sophomore: "SO",
  Junior: "JR",
  Senior: "SR",
};

// Rating color key (starters and backups alike): 85+ green, 80-84 light
// green, 75-79 yellow, 70-74 orange, below 70 red.
function ratingColor(rating: number | null): string {
  if (rating == null) return "text-muted";
  if (rating >= 85) return "bg-emerald-700 text-white";
  if (rating >= 80) return "bg-emerald-300 text-emerald-950";
  if (rating >= 75) return "bg-yellow-400 text-yellow-950";
  if (rating >= 70) return "bg-orange-500 text-white";
  return "bg-red-500 text-white";
}

function PlayerRow({ rank, player }: { rank: number; player: DepthChartPlayer }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 text-xs">
      <span className="w-4 shrink-0 font-stat font-bold text-amber-400">{rank}</span>
      <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{player.name}</span>
      <span className="w-6 shrink-0 text-center text-[10px] text-muted">
        {player.schoolYear ? YEAR_ABBR[player.schoolYear] ?? player.schoolYear : "—"}
      </span>
      <span className={`w-8 shrink-0 px-1 py-0.5 text-center font-stat font-bold ${ratingColor(player.overallRating)}`}>
        {player.overallRating ?? "—"}
      </span>
    </div>
  );
}

export function DepthChartCard({ entry, graduationMode }: { entry: DepthChartPosition; graduationMode: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const label = POSITION_LABEL[entry.position] ?? entry.position;
  const [starter, ...rest] = entry.players;

  const isCritical = graduationMode && entry.players.length === 0;
  const isThin = graduationMode && entry.players.length === 1;
  const borderClass = isCritical ? "border-red-500/70" : isThin ? "border-amber-500/70" : "border-border/60";

  return (
    <div className={`border bg-surface-raised ${borderClass}`}>
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
        <span className="eyebrow text-[10px] font-semibold text-muted">{label}</span>
        <span className="font-stat text-[10px] text-muted">{entry.position}</span>
      </div>

      {!starter ? (
        <p className={`px-3 py-3 text-xs ${isCritical ? "text-red-500" : "text-muted"}`}>
          {isCritical ? "No players left — top recruiting need" : "No players at this position."}
        </p>
      ) : (
        <>
          <PlayerRow rank={1} player={starter} />
          {isThin && <p className="px-3 pb-2 text-[10px] text-amber-500">Only 1 left — recruiting priority</p>}
          {rest.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="w-full cursor-pointer border-t border-border/40 px-3 py-1.5 text-center text-[10px] text-muted transition-colors hover:text-foreground"
            >
              {expanded ? "Show less ▴" : `+${rest.length} ▾`}
            </button>
          )}
          {expanded && (
            <div className="border-t border-border/40">
              {rest.map((p, i) => (
                <PlayerRow key={`${p.name}-${i}`} rank={i + 2} player={p} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
