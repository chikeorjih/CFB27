// Playoff Matchup Tale-of-the-Tape - a statistical overlay (offense/defense
// rating differentials) for each first-round bracket pairing. Reuses the
// same 12-team bracket seeding as playoffBracket.js - only produced once a
// full 12-team field exists. See context/scripts/seasonflow.md Phase 4.

export function buildMatchupTaleOfTheTape(bracket) {
  if (!bracket || bracket.firstRound.length === 0) return null;

  const lines = bracket.firstRound.map(({ higher, lower }) => {
    const higherOffEdge = (higher.team.ratings.offense ?? 0) - (lower.team.ratings.defense ?? 0);
    const lowerOffEdge = (lower.team.ratings.offense ?? 0) - (higher.team.ratings.defense ?? 0);
    const biggestEdgeIsHigher = Math.abs(higherOffEdge) >= Math.abs(lowerOffEdge);
    const edgeTeam = biggestEdgeIsHigher ? (higherOffEdge >= 0 ? higher.team : lower.team) : lowerOffEdge >= 0 ? lower.team : higher.team;

    return `No. ${higher.seed} ${higher.team.name.display} vs. No. ${lower.seed} ${lower.team.name.display}: ${higher.team.name.display}'s offense (${
      higher.team.ratings.offense ?? '—'
    }) against ${lower.team.name.display}'s defense (${lower.team.ratings.defense ?? '—'}); ${lower.team.name.display}'s offense (${
      lower.team.ratings.offense ?? '—'
    }) against ${higher.team.name.display}'s defense (${higher.team.ratings.defense ?? '—'}). Structural edge: ${edgeTeam.name.display}.`;
  });

  return {
    id: 'playoff-tale-of-the-tape',
    category: 'Playoff Matchup Tale-of-the-Tape',
    headline: 'Tale of the Tape: Every First-Round Playoff Matchup',
    teaser: 'The structural mismatches to watch across the opening round.',
    body: lines,
  };
}
