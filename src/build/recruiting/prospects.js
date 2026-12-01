import { starRatingToNumber } from '../../lib/starRating.js';
import { dealbreakerCheck } from './board.js';
import { isFullyScouted } from '../../lib/intel.js';

// See board.js's identical comment: ProspectTargetSchool.TeamId refers to
// Team.TeamIndex, a separate stable id from this app's usual row-number
// "teamId" - teamsByTeamIndex must be keyed on TeamIndex, not team.index.
function teamName(teamsByTeamIndex, teamId) {
  return teamsByTeamIndex.get(teamId)?.DisplayName ?? null;
}

// Sorted highest-interest-first so "how do I rank" is just this array's
// index - the user's own school (if present at all, i.e. if they've
// actually spent hours on this recruit) is flagged via isUserTeam rather
// than exposing userTeamIndex to the client.
function rankedInterest(rivalSchools, teamsByTeamIndex, userTeamIndex) {
  return [...rivalSchools]
    .map((r) => ({ teamId: r.teamId, teamName: teamName(teamsByTeamIndex, r.teamId), influence: r.influence ?? 0, isUserTeam: r.teamId === userTeamIndex }))
    .sort((a, b) => b.influence - a.influence);
}

// OnE Recruiting - Prospects tab. The full national prospect pool (see
// resolveAllProspects in snapshot.js), cross-referenced against the user's
// own active board so already-tracked recruits are flagged rather than
// duplicated as a separate concept, plus each recruit's real rival-school
// interest ranking (same ProspectTargetSchool data the Board tab's battle
// tracker already uses for the user's own ~34 targets, here resolved for
// every prospect nationally).
//
// "Focus" marks (which prospects the user wants to prioritize next time
// they play) are NOT baked in here - that's user-generated state layered in
// live by the web app at request time (web/lib/focusProspects.ts), not
// something that should require a full re-parse/rebuild to update.
export function buildRecruitingProspects({ allProspects, board, teamsById, userTeam, schoolPipeline }) {
  const onBoardIds = new Set(board.targets.map((t) => t.recruitId));
  // NILExpectation only exists on the user's own RecruitTarget/board rows
  // (confirmed: Missouri's RecruitingBoard.RecruitsRef resolves to ~31 rows,
  // the same active-board population as UserRecruitTarget's 34, not the
  // full 4100-prospect national pool) - a prospect the user hasn't actually
  // started recruiting has no real expectation number to show, so this is
  // null rather than fabricated for the ~4070 prospects not on the board.
  const nilExpectationByRecruitId = new Map(board.targets.map((t) => [t.recruitId, t.nilExpectation]));
  // UnlockedIntelBitfield (the "N of 14 scouted" meter) lives on
  // UserRecruitTarget too - same board-only scope as NILExpectation above,
  // so it's null (not 0) for a prospect the user hasn't added to their
  // board, rather than implying "zero scouted."
  const intelBitsByRecruitId = new Map(board.targets.map((t) => [t.recruitId, t.unlockedIntelBits]));
  const teamsByTeamIndex = new Map([...teamsById.values()].map((t) => [t.TeamIndex, t]));
  const userTeamIndex = userTeam.TeamIndex;

  // schoolPipeline is already sorted strongest-first (see
  // resolveSchoolPipeline in snapshot.js) - a pipeline's 1-based position in
  // that list IS "how far down my pipeline list this region sits". A
  // pipeline the user's program has no real presence in simply isn't a key
  // here at all (not a 0 - see the snapshot.js comment on why).
  const pipelineRankByCode = new Map((schoolPipeline ?? []).map((p, i) => [p.pipeline, i + 1]));

  const prospects = allProspects
    .map((p) => {
      // Destructured out of the spread on purpose - qualityModifier must
      // never appear as a raw key in the output; revealedQuality below is
      // the only gated, safe derivative of it.
      const { qualityModifier, ...safeProspect } = p;
      const rivalSchools = rankedInterest(p.rivalSchools ?? [], teamsByTeamIndex, userTeamIndex);
      // Where the user's own school ranks among everyone shown recruiting
      // this prospect - null if the user's program isn't recruiting them at
      // all (not present in the real ProspectTargetSchool list).
      const userIndex = rivalSchools.findIndex((r) => r.isUserTeam);
      const unlockedIntelBits = intelBitsByRecruitId.get(p.recruitId) ?? null;
      return {
        ...safeProspect,
        stars: starRatingToNumber(p.stars),
        isOnBoard: onBoardIds.has(p.recruitId),
        rivalSchools,
        userInterestRank: userIndex === -1 ? null : userIndex + 1,
        totalSchoolsInterested: rivalSchools.length,
        pipelineRank: p.homePipeline ? pipelineRankByCode.get(p.homePipeline) ?? null : null,
        nilExpectation: nilExpectationByRecruitId.get(p.recruitId) ?? null,
        dealbreakerCheck: dealbreakerCheck(p.dealbreaker, userTeam),
        unlockedIntelBits,
        revealedQuality: isFullyScouted(unlockedIntelBits) ? qualityModifier ?? null : null,
      };
    })
    .sort((a, b) => (a.nationalRank ?? Infinity) - (b.nationalRank ?? Infinity));

  return { prospects, pipelineTotal: (schoolPipeline ?? []).length };
}
