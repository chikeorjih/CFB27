import type { RevealedQuality } from "@/lib/types";

// Only ever renders when revealedQuality === "GEM" - which itself is only
// ever set when the recruit is 100% scouted (see isFullyScouted() in
// src/lib/intel.js). Never shown based on a guess at scouting progress.
export function GemIcon({ revealedQuality }: { revealedQuality: RevealedQuality }) {
  if (revealedQuality !== "GEM") return null;
  return (
    <span className="text-emerald-500" title="Fully scouted — a gem">
      ◆
    </span>
  );
}
