// OnE Recruiting - Roster Plan tab: scholarship/class balance, a
// year-progression-based depth-chart gap forecast, and graduating-senior
// attrition. Source is Roster.json (already captured, signed-roster-only,
// no fog-of-war concern - these are the user's own players, fully visible
// to them in-game including real OverallRating/TraitDevelopment).
//
// Phase 0 spike findings this module leans on:
// - No scholarship-cap field exists anywhere in the save (checked Team and
//   every table name matching scholarship/roster-limit/league-rule).
//   SCHOLARSHIP_LIMIT below is a hardcoded app-level constant (the real
//   NCAA FBS limit), not read from the save - Team.ActiveRosterSize (a
//   live headcount, not a cap) happened to equal it exactly in testing,
//   which is reassuring but not proof; flagged for the user to confirm if
//   CFB 27's own ruleset ever differs.
// - AbsoluteGoProChance/AbsoluteTransferChance (captured in PLAYER_FIELDS,
//   originally intended for this feature) are unpopulated in real testing -
//   every sampled roster player had -1 for both, a sentinel "not set" value,
//   not real data. Attrition here is therefore graduation-only (SchoolYear
//   progression), not a transfer/draft-risk model - do not resurrect a
//   probability-based attrition feature on these two fields without first
//   confirming they're actually populated in a real save.
// - No queryable transfer-portal PROSPECT table exists (only portal
//   activity/event tables - AddToTransferPortalEvent etc., nothing with a
//   listable pool of available players and their attributes) - a
//   portal-vs-HS cost comparison isn't buildable from real data and is
//   deliberately not attempted here.

const SCHOLARSHIP_LIMIT = 85;

const YEAR_PROGRESSION = { Freshman: 'Sophomore', Sophomore: 'Junior', Junior: 'Senior', Senior: null };

function classBalance(roster) {
  const byYear = {};
  for (const p of roster) byYear[p.SchoolYear] = (byYear[p.SchoolYear] ?? 0) + 1;
  return byYear;
}

function positionBalance(roster) {
  const byPosition = new Map();
  for (const p of roster) {
    if (!byPosition.has(p.Position)) byPosition.set(p.Position, { position: p.Position, count: 0, byYear: {} });
    const entry = byPosition.get(p.Position);
    entry.count++;
    entry.byYear[p.SchoolYear] = (entry.byYear[p.SchoolYear] ?? 0) + 1;
  }
  return [...byPosition.values()].sort((a, b) => b.count - a.count);
}

// Rough forward projection: ages every player's SchoolYear by `yearsOut`
// years and drops anyone who'd have graduated - no future recruiting
// classes are modeled in (this app doesn't know who signs next year), so
// this is honestly a "who's left if nobody new arrives" floor, not a real
// future-roster prediction. Framed that way in the UI layer.
function projectForward(roster, yearsOut) {
  return roster.filter((p) => {
    let year = p.SchoolYear;
    for (let i = 0; i < yearsOut; i++) {
      year = YEAR_PROGRESSION[year];
      if (year == null) return false;
    }
    return true;
  });
}

function depthChartGaps(roster) {
  const positions = [...new Set(roster.map((p) => p.Position))];
  return positions
    .map((position) => {
      const current = roster.filter((p) => p.Position === position);
      const currentStarter = current.reduce((best, p) => ((p.OverallRating ?? 0) > (best?.OverallRating ?? -1) ? p : best), null);
      const projections = [1, 2, 3].map((yearsOut) => {
        const future = projectForward(roster, yearsOut).filter((p) => p.Position === position);
        return { yearsOut, depth: future.length };
      });
      return {
        position,
        currentDepth: current.length,
        currentStarter: currentStarter ? { name: `${currentStarter.FirstName} ${currentStarter.LastName}`, overallRating: currentStarter.OverallRating, schoolYear: currentStarter.SchoolYear } : null,
        projections,
        gapWarning: projections.some((p) => p.depth === 0),
      };
    })
    .sort((a, b) => (a.gapWarning === b.gapWarning ? a.position.localeCompare(b.position) : a.gapWarning ? -1 : 1));
}

function graduatingSeniors(roster) {
  return roster
    .filter((p) => p.SchoolYear === 'Senior')
    .map((p) => ({ name: `${p.FirstName} ${p.LastName}`, position: p.Position, overallRating: p.OverallRating ?? null }))
    .sort((a, b) => (b.overallRating ?? 0) - (a.overallRating ?? 0));
}

export function buildRecruitingRosterPlan({ roster }) {
  const byYear = classBalance(roster);
  return {
    scholarshipLimit: SCHOLARSHIP_LIMIT,
    activeScholarships: roster.length,
    scholarshipsRemaining: Math.max(0, SCHOLARSHIP_LIMIT - roster.length),
    byYear,
    byPosition: positionBalance(roster),
    depthChartGaps: depthChartGaps(roster),
    graduatingSeniors: graduatingSeniors(roster),
  };
}
