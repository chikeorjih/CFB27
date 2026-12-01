// OnE Recruiting - Depth Chart tab. Ranks the user's own signed roster
// within each base position by OverallRating - real, populated, and fully
// visible to the user for their own roster already (no fog-of-war concern;
// that only applies to recruit-linked Player records, see board.js).
//
// This does NOT reproduce the game's own literal in-game DepthChart table
// or its scheme-specific slot labels (e.g. "Slot Receiver", "Power Back") -
// that table's join back to a team was never confirmed as reliable (see the
// PLAYER_FIELDS comment in snapshot.js) and formation-role assignment isn't
// captured. Instead this uses the same proxy rosterPlan.js already
// established: the highest-rated player at a base position (QB, WR, LT,
// etc.) is treated as the starter, next-highest as the backup, and so on.
// "Since seniors graduate" is a same-season snapshot filter (drop Seniors),
// not a multi-year projection - no future recruiting classes are modeled in.

const POSITION_GROUPS = {
  Offense: ['QB', 'HB', 'FB', 'WR', 'TE', 'LT', 'LG', 'C', 'RG', 'RT'],
  Defense: ['LE', 'RE', 'DT', 'LOLB', 'MLB', 'ROLB', 'CB', 'FS', 'SS'],
  'Special Teams': ['K', 'P'],
};

function buildPositionEntry(position, roster) {
  const players = roster
    .filter((p) => p.Position === position)
    .map((p) => ({
      name: `${p.FirstName} ${p.LastName}`,
      jerseyNumber: p.JerseyNum ?? null,
      schoolYear: p.SchoolYear ?? null,
      overallRating: p.OverallRating ?? null,
    }))
    .sort((a, b) => (b.overallRating ?? -1) - (a.overallRating ?? -1));
  return { position, players };
}

export function buildRecruitingDepthChart({ roster }) {
  const groups = Object.entries(POSITION_GROUPS).map(([label, positions]) => ({
    label,
    positions: positions.map((position) => buildPositionEntry(position, roster)),
  }));
  return { groups };
}
