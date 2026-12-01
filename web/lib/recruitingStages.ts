import type { RecruitStage } from "./types";

export const STAGE_LABEL: Record<RecruitStage, string> = {
  Top10: "Top 10",
  Top5: "Top 5",
  Top3: "Top 3",
  Battle: "Battle",
  SoftCommitted: "Verbal",
  HardCommitted: "Hard Commit",
};

export const STAGE_ACCENT: Record<RecruitStage, string> = {
  Top10: "#4a5568",
  Top5: "#2b6cb0",
  Top3: "#805ad5",
  Battle: "#c05621",
  SoftCommitted: "#2f855a",
  HardCommitted: "#1a5c3a",
};

// Rough sequence a recruitment moves through toward a signature - used to
// tell a forward stage move (closer to signing) from a backward one.
export const STAGE_ORDER: Record<RecruitStage, number> = {
  Top10: 0,
  Top5: 1,
  Top3: 2,
  Battle: 3,
  SoftCommitted: 4,
  HardCommitted: 5,
};
