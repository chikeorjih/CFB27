// OnE Recruiting - Board tab: per-target battle tracker (stage-aware, vs.
// real rival influence), dealbreaker satisfaction check, and week-over-week
// diff. Source data is data/snapshots/<snapshotId>/RecruitingBoardDetail.json
// (see src/snapshot.js's resolveRecruitingBoard) - fog-of-war-safe on the
// way in for OverallRating/TraitDevelopment (never captured for a
// recruit-linked record, full stop). QualityModifier (GEM/NORMAL/BUST) IS
// captured raw at the snapshot layer, but only because the user confirmed
// its real reveal condition is "100% scouted" - this module is responsible
// for gating it via isFullyScouted() below before it's ever written out as
// revealedQuality. The raw qualityModifier key itself must never appear in
// this module's output.
//
// Phase 0 spike findings this module leans on (see the project's plan doc):
// UserRecruitTarget is already scoped to the human-controlled team's own
// board (confirmed against a real save, no extra join needed); RecruitStage
// really does take exactly these 7 values (Invalid/Top10/Top5/Top3/Battle/
// SoftCommitted/HardCommitted); RecruitingDealbreaker is real and populated,
// Motivation1/2/3 were not (uniformly "0000" in testing) so this
// deliberately does not build a ranked-motivations feature on top of them.

import { starRatingToNumber } from '../../lib/starRating.js';
import { isFullyScouted } from '../../lib/intel.js';

const STAGE_ORDER = ['Top10', 'Top5', 'Top3', 'Battle', 'SoftCommitted', 'HardCommitted'];

// Only these two RecruitingDealbreaker values have a direct, real per-team
// "grade" field to check against (see snapshot.js's TEAM_FIELDS comment for
// why the others don't get a fabricated grade). Values are literal
// already-graded strings from the save ("Cplus", "Aplus", ...) - exactly
// what a program-management screen would show the user in-game.
const DEALBREAKER_GRADE_FIELD = {
  BrandExposure: 'ProgramPointsBrandExposureGrade',
  ConferencePrestige: 'ProgramPointsConferencePrestigeGrade',
};

const GRADE_RANK = { Aplus: 12, A: 11, Aminus: 10, Bplus: 9, B: 8, Bminus: 7, Cplus: 6, C: 5, Cminus: 4, Dplus: 3, D: 2, Dminus: 1, F: 0 };

// "Satisfied" means the program's own grade on that axis clears a C - a
// deliberately simple, explainable bar rather than a tuned/opaque one.
// Exported - also reused by prospects.js, since this only needs a real
// dealbreaker value + userTeam's own real grade fields, neither of which is
// board-scoped (unlike NILExpectation/UnlockedIntelBitfield).
export function dealbreakerCheck(dealbreaker, userTeam) {
  if (!dealbreaker || dealbreaker === 'Invalid') return { dealbreaker: null, gradeAvailable: false, satisfied: null };

  const gradeField = DEALBREAKER_GRADE_FIELD[dealbreaker];
  if (gradeField && userTeam[gradeField]) {
    const grade = userTeam[gradeField];
    const rank = GRADE_RANK[grade] ?? null;
    return { dealbreaker, gradeAvailable: true, grade, satisfied: rank != null ? rank >= GRADE_RANK.C : null };
  }

  if (dealbreaker === 'ChampionshipContender') {
    const wins = (userTeam.ConfWin ?? 0) + (userTeam.NonConfWin ?? 0);
    const losses = (userTeam.ConfLoss ?? 0) + (userTeam.NonConfLoss ?? 0);
    const played = wins + losses;
    if (played === 0) return { dealbreaker, gradeAvailable: false, satisfied: null };
    const winPct = wins / played;
    const ranked = userTeam.CFPPoll_CurrentRank != null && userTeam.CFPPoll_CurrentRank >= 1 && userTeam.CFPPoll_CurrentRank <= 25;
    return { dealbreaker, gradeAvailable: true, grade: null, winPct: Number(winPct.toFixed(3)), ranked, satisfied: ranked || winPct >= 0.7 };
  }

  // PlayingTime, CoachPrestige, PlayingStyle, ProPotential, ProximityToHome:
  // no confirmed direct team-level field yet - surfaced informationally,
  // not graded. See snapshot.js's TEAM_FIELDS comment.
  return { dealbreaker, gradeAvailable: false, satisfied: null };
}

function teamName(teamsByTeamIndex, teamId) {
  return teamsByTeamIndex.get(teamId)?.DisplayName ?? null;
}

// NOTE: ProspectTargetSchool.TeamId refers to Team.TeamIndex, a separate
// stable id field from this app's usual "teamId" (Team.index, the row
// number) - confirmed against a real save (Missouri: index 72, TeamIndex
// 54). teamsByTeamIndex/userTeamIndex below are keyed/compared on
// Team.TeamIndex specifically for this reason - do not swap in the
// row-number teamsById map here.
function battleTracker(target, teamsByTeamIndex, userTeamIndex) {
  const rivals = target.rivalSchools.map((r) => ({ teamId: r.teamId, teamName: teamName(teamsByTeamIndex, r.teamId), influence: r.influence ?? 0 }));
  const totalInfluence = rivals.reduce((sum, r) => sum + r.influence, 0);
  const userInfluence = rivals.find((r) => r.teamId === userTeamIndex)?.influence ?? target.influenceTotal ?? 0;
  const topRival = rivals.filter((r) => r.teamId !== userTeamIndex).sort((a, b) => b.influence - a.influence)[0] ?? null;
  // A plain influence-share estimate, not a modeled probability - stated as
  // "estimate" throughout the UI layer, not presented as a real game stat.
  const winProbability = totalInfluence > 0 ? Number((userInfluence / totalInfluence).toFixed(3)) : null;
  const urgency = target.stage === 'Battle' || target.stage === 'SoftCommitted' ? 'high' : target.stage === 'Top3' ? 'medium' : 'low';
  return { rivals, userInfluence, totalInfluence, topRival, winProbability, urgency };
}

// Compares this week's target list against last week's already-built
// recruiting-board.json (loaded by build.js the same way buildSeasonPickTally
// reads a prior week's gameday-preview.json - no separate accumulator file).
function weekOverWeekDiff(target, previousTargetsById) {
  const prev = previousTargetsById.get(target.recruitId);
  if (!prev) return { isNew: true, stageChanged: false, previousStage: null, influenceChange: null, nilOfferChange: null };
  return {
    isNew: false,
    stageChanged: prev.stage !== target.stage,
    previousStage: prev.stage,
    influenceChange: target.influenceTotal != null && prev.influenceTotal != null ? target.influenceTotal - prev.influenceTotal : null,
    nilOfferChange: target.currentNilOffer != null && prev.currentNilOffer != null ? target.currentNilOffer - prev.currentNilOffer : null,
  };
}

export function buildRecruitingBoard({ recruitingBoardDetail, userTeam, teamsById, previousBoard }) {
  const teamsByTeamIndex = new Map([...teamsById.values()].map((t) => [t.TeamIndex, t]));
  const userTeamIndex = userTeam.TeamIndex;

  const previousTargetsById = new Map((previousBoard?.targets ?? []).map((t) => [t.recruitId, t]));
  const droppedRecruitIds = new Set((previousBoard?.targets ?? []).map((t) => t.recruitId));

  const targets = recruitingBoardDetail.targets.map((target) => {
    droppedRecruitIds.delete(target.recruitId);
    // Destructured out of the spread on purpose - qualityModifier must never
    // appear as a raw key in the output; revealedQuality below is the only
    // gated, safe derivative of it.
    const { qualityModifier, ...safeTarget } = target;
    return {
      ...safeTarget,
      stars: starRatingToNumber(target.stars),
      dealbreakerCheck: dealbreakerCheck(target.dealbreaker, userTeam),
      battleTracker: battleTracker(target, teamsByTeamIndex, userTeamIndex),
      diff: weekOverWeekDiff(target, previousTargetsById),
      revealedQuality: isFullyScouted(target.unlockedIntelBits) ? qualityModifier ?? null : null,
    };
  });

  // Anyone on last week's board who isn't on this week's - either they
  // committed elsewhere, hard-committed to the user (should still be in
  // this week's list while stage is HardCommitted, so this is genuinely
  // "gone"), or the user dropped them. We can't tell which from this data
  // alone; surfaced as a plain "no longer on your board" list.
  const droppedThisWeek = [...droppedRecruitIds].map((recruitId) => {
    const prev = previousTargetsById.get(recruitId);
    return { recruitId, name: prev?.name ?? null, lastKnownStage: prev?.stage ?? null };
  });

  const byStage = {};
  for (const stage of STAGE_ORDER) byStage[stage] = 0;
  for (const t of targets) byStage[t.stage] = (byStage[t.stage] ?? 0) + 1;

  return {
    hours: recruitingBoardDetail.hours,
    targets,
    droppedThisWeek,
    summary: {
      totalTargets: targets.length,
      byStage,
      urgentCount: targets.filter((t) => t.battleTracker.urgency === 'high').length,
      dealbreakerAtRiskCount: targets.filter((t) => t.dealbreakerCheck.satisfied === false).length,
    },
  };
}
