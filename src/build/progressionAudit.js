// Mid-Season Progression Audit - team-scoped only (Roster.json is only ever
// captured for the user's own franchise team, never league-wide - see
// context/scripts/seasonflow.md's note on this). Compares this week's
// roster overall ratings against the previous archived snapshot's for the
// same players (matched by player index), surfacing the biggest gainers
// among sub-75-OVR players. OverallRating is the only per-player attribute
// this pipeline captures per week - there's no sub-attribute (speed,
// awareness, etc.) breakdown to audit beyond that single number.

export function buildProgressionAudit({ teamName, roster, previousRoster }) {
  if (!previousRoster || previousRoster.length === 0) return null;

  const previousByIndex = new Map(previousRoster.map((p) => [p.index, p]));
  const gainers = [];
  for (const player of roster ?? []) {
    const prev = previousByIndex.get(player.index);
    if (!prev || prev.OverallRating == null || player.OverallRating == null) continue;
    const delta = player.OverallRating - prev.OverallRating;
    if (delta > 0 && prev.OverallRating < 75) gainers.push({ player, delta, previousOverall: prev.OverallRating });
  }
  if (gainers.length === 0) return null;

  gainers.sort((a, b) => b.delta - a.delta);
  const top = gainers.slice(0, 4);

  const body = [
    `${teamName}'s biggest developmental jumps this week came from players who started outside the top of the depth chart on paper.`,
    `${top
      .map(({ player, previousOverall }) => `${player.FirstName} ${player.LastName} (${player.Position}) climbed from ${previousOverall} to ${player.OverallRating} overall`)
      .join('; ')}.`,
    'Snap volume and coaching development are the likeliest drivers of jumps like these mid-season - worth tracking whether the growth holds.',
  ];

  return {
    id: 'mid-season-progression-audit',
    category: `${teamName} Progression Audit`,
    headline: `Who's Trending Up on ${teamName}'s Roster`,
    teaser: "The most improved players on the roster you might not have noticed yet.",
    body,
  };
}
