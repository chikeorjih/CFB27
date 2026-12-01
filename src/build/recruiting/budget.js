// OnE Recruiting - Budget tab: hours ROI ranker, NIL cash-flow/refund
// model, overpay cost projector, and the Program Points ("Dynasty Points")
// spend breakdown across recruiting/facilities/staff/NIL. Confirmed real
// against a real save (see the plan doc / snapshot.js's TEAM_FIELDS) -
// Team.ProgramPointBudget/RemainingProgramPoints/*ProgramPointsSpent are
// real, populated fields, not a fabricated shared currency.
//
// Two of these views are explicitly model-based estimates, not raw game
// stats, and are labeled as such wherever they're surfaced: the overpay
// projector's multi-year cost is a simple compounding assumption (no real
// future-year data exists to read), and the hours ROI ranker's "rival
// momentum" is a proxy built from rival schools' own week-over-week
// TeamInfluence change (real, visible data) rather than their hours spent
// (deliberately not captured - see the fog-of-war note in board.js/the plan
// doc for why rival-side hours/NIL stay out of this app entirely).

function ratio(numerator, denominator, decimals = 2) {
  return denominator ? Number((numerator / denominator).toFixed(decimals)) : null;
}

// Points gained per hour spent this period, with a "lost cause" flag when
// hours are being spent but the interest gap vs. the leading rival is both
// large and not closing.
function hoursRoiForTarget(target, previousTarget) {
  const hours = target.hoursSpentCurrent ?? 0;
  const roiPerHour = ratio(target.influenceDelta ?? 0, hours);

  const topRivalInfluence = target.battleTracker?.topRival?.influence ?? 0;
  const interestGap = topRivalInfluence - (target.battleTracker?.userInfluence ?? 0);

  let rivalMomentum = null;
  if (previousTarget?.battleTracker?.topRival && target.battleTracker?.topRival) {
    rivalMomentum = target.battleTracker.topRival.influence - previousTarget.battleTracker.topRival.influence;
  }

  let flag = 'normal';
  if (hours >= 5 && interestGap > 150 && (rivalMomentum == null || rivalMomentum >= 0)) {
    flag = 'lost-cause';
  } else if (roiPerHour != null && roiPerHour >= 20) {
    flag = 'strong';
  }

  return {
    recruitId: target.recruitId,
    name: target.name,
    stage: target.stage,
    hoursSpentCurrent: hours,
    influenceDelta: target.influenceDelta ?? null,
    roiPerHour,
    interestGap,
    rivalMomentum,
    flag,
  };
}

function nilCashFlow(targets, userTeam) {
  const inFlight = targets.filter((t) => t.stage !== 'HardCommitted');
  const committed = targets.filter((t) => t.stage === 'HardCommitted');
  const totalInFlight = inFlight.reduce((sum, t) => sum + (t.currentNilOffer ?? 0), 0);
  const totalCommitted = committed.reduce((sum, t) => sum + (t.currentNilOffer ?? 0), 0);

  return {
    totalInFlight,
    totalCommitted,
    // The refund mechanic (offers deduct immediately, refund if the recruit
    // goes elsewhere or is dropped) is handled by the game itself -
    // RemainingProgramPoints is already net of every currently-offered
    // dollar, so it's the real, live "how much more can I safely add"
    // number rather than something this app needs to model separately.
    remainingProgramPoints: userTeam.RemainingProgramPoints ?? null,
    programPointBudget: userTeam.ProgramPointBudget ?? null,
  };
}

// A simple, clearly-labeled projection - not a real game stat. Assumes a
// recruit who's being paid above their original expectation now will expect
// at least the same premium at each future retention/re-negotiation point;
// this is a stated modeling assumption, not something read from the save.
function overpayProjection(target, yearsOut = 3) {
  const expectation = target.originalNilExpectation ?? target.nilExpectation;
  const offer = target.currentNilOffer;
  if (!expectation || offer == null || offer <= expectation) return null;

  const overpayAmount = offer - expectation;
  const overpayRatio = ratio(offer, expectation, 3);
  const projectedYears = [];
  let running = offer;
  for (let year = 1; year <= yearsOut; year++) {
    projectedYears.push({ year, projectedCost: Math.round(running) });
    running += overpayAmount; // flat compounding assumption, stated above
  }

  return {
    recruitId: target.recruitId,
    name: target.name,
    originalExpectation: expectation,
    currentOffer: offer,
    overpayAmount,
    overpayRatio,
    projectedYears,
  };
}

export function buildRecruitingBudget({ board, previousBoard, userTeam }) {
  const previousTargetsById = new Map((previousBoard?.targets ?? []).map((t) => [t.recruitId, t]));

  const hoursRoi = board.targets
    .map((t) => hoursRoiForTarget(t, previousTargetsById.get(t.recruitId)))
    .sort((a, b) => (b.roiPerHour ?? -Infinity) - (a.roiPerHour ?? -Infinity));

  const overpay = board.targets.map((t) => overpayProjection(t)).filter(Boolean).sort((a, b) => b.overpayRatio - a.overpayRatio);

  return {
    programPoints: {
      budget: userTeam.ProgramPointBudget ?? null,
      remaining: userTeam.RemainingProgramPoints ?? null,
      rollover: userTeam.RolloverProgramPoints ?? null,
      spentByCategory: {
        recruiting: userTeam.RecruitProgramPointsSpent ?? null,
        facilities: userTeam.FacilitiesProgramPointsSpent ?? null,
        staff: userTeam.StaffProgramPointsSpent ?? null,
        nil: userTeam.NILProgramPointsSpent ?? null,
      },
    },
    hoursRoi,
    nilCashFlow: nilCashFlow(board.targets, userTeam),
    overpay,
    lostCauseCount: hoursRoi.filter((r) => r.flag === 'lost-cause').length,
  };
}
