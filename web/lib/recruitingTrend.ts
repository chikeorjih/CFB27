import type { RecruitingTarget } from "./types";
import { formatProgramPoints } from "./format";
import { STAGE_LABEL, STAGE_ORDER } from "./recruitingStages";

export type SigningTrend = "up" | "down" | "flat" | "new";

// "up" = moved closer to signing this week (stage advance, or gained
// interest with no stage move); "down" = the opposite. A stage move always
// outweighs a plain interest swing since it's the stronger real signal.
// Used for the table's row highlighting/arrows - purely about "did this
// recruit's situation change this week", not their absolute standing (see
// signingLikelihood below for that).
export function signingTrend(target: RecruitingTarget): SigningTrend {
  const { diff } = target;
  if (diff.isNew) return "new";
  if (diff.stageChanged && diff.previousStage) {
    const delta = STAGE_ORDER[target.stage] - STAGE_ORDER[diff.previousStage];
    if (delta > 0) return "up";
    if (delta < 0) return "down";
  }
  if (diff.influenceChange) return diff.influenceChange > 0 ? "up" : "down";
  return "flat";
}

// Combines the recruit's overall standing right now (battleTracker's
// win-probability - our share of the total recruiting interest on them,
// from real ProspectTargetSchool data) with any movement since last week
// into one "how likely are we to sign this recruit" score. Standing is the
// primary driver, movement nudges it.
//
// NOTE: winProbability is a plain influence-SHARE, not a real probability -
// for a recruit being chased by 10+ blue-blood programs, even a share as
// low as 0.15-0.30 can be the single BEST share on the board (a plurality,
// not a majority). Empirically, a real board's shares can sit entirely
// under 0.5 - so this is deliberately used for RELATIVE ranking across the
// user's own targets (see WeeklyChangesSummary), never against an absolute
// 0.5 "favored/not favored" cutoff.
export function signingLikelihood(target: RecruitingTarget): number {
  const { diff, battleTracker } = target;
  let score = battleTracker.winProbability ?? 0.5;

  if (diff.stageChanged && diff.previousStage) {
    const stageDelta = STAGE_ORDER[target.stage] - STAGE_ORDER[diff.previousStage];
    score += stageDelta > 0 ? 0.15 : -0.15;
  }
  if (diff.influenceChange) {
    score += Math.max(-0.1, Math.min(0.1, diff.influenceChange / 200));
  }

  return Math.max(0, Math.min(1, score));
}

export function diffParts(target: RecruitingTarget): string[] {
  const { diff } = target;
  const parts: string[] = [];
  if (diff.isNew) {
    parts.push("New on board");
    return parts;
  }
  if (diff.stageChanged && diff.previousStage) {
    parts.push(`${STAGE_LABEL[diff.previousStage]} → ${STAGE_LABEL[target.stage]}`);
  }
  if (diff.influenceChange) parts.push(`${diff.influenceChange > 0 ? "+" : ""}${diff.influenceChange} interest`);
  if (diff.nilOfferChange) parts.push(`${diff.nilOfferChange > 0 ? "+" : ""}${formatProgramPoints(diff.nilOfferChange)} NIL`);
  return parts;
}
