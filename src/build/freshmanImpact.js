// Freshman Impact Class - a preseason-only On10 story scoped to the user's
// own roster only. Roster.json only ever contains the franchise-controlled
// team's ~85 players, never other schools' (see snapshot.js/README) - a
// genuinely nationwide "top freshman class" ranking isn't buildable from
// what's captured, so this is honestly framed as a look at one program's own
// incoming class rather than a national ranking.

const HIGH_DEV_TRAITS = new Set(['College_Impact', 'College_Star']);

// ProspectStarRating comes off the roster as a string enum
// (ONE_STAR/TWO_STAR/THREE_STAR/FOUR_STAR, presumably FIVE_STAR too, though
// none has been observed in this save yet), not a number - mapped here to
// both the numeric threshold check below and the display line.
const STAR_RATING_VALUES = { ONE_STAR: 1, TWO_STAR: 2, THREE_STAR: 3, FOUR_STAR: 4, FIVE_STAR: 5 };
const starCount = (rating) => STAR_RATING_VALUES[rating] ?? null;

export function buildFreshmanImpact({ teamName, roster }) {
  const freshmen = (roster ?? []).filter((p) => p.SchoolYear === 'Freshman');
  if (freshmen.length === 0) return null;

  const notable = freshmen
    .filter((p) => HIGH_DEV_TRAITS.has(p.TraitDevelopment) || (p.OverallRating ?? 0) >= 70 || (starCount(p.ProspectStarRating) ?? 0) >= 4)
    .sort((a, b) => (b.OverallRating ?? 0) - (a.OverallRating ?? 0));

  const spotlight = notable.length > 0 ? notable : [...freshmen].sort((a, b) => (b.OverallRating ?? 0) - (a.OverallRating ?? 0));
  const top = spotlight.slice(0, 4);

  const nameLine = (p) => {
    const stars = starCount(p.ProspectStarRating);
    return `${p.FirstName} ${p.LastName} (${p.Position}${stars ? `, ${stars}-star` : ''}${p.OverallRating != null ? `, ${p.OverallRating} OVR` : ''})`;
  };

  const body = [
    `${teamName}'s roster brings in ${freshmen.length} true freshm${freshmen.length === 1 ? 'an' : 'en'} this preseason.`,
    top.length > 0 ? `The names to watch: ${top.map(nameLine).join(', ')}.` : null,
    notable.length > 0
      ? 'Development traits and early ratings suggest at least one of this group pushes for real snaps before the year is out.'
      : "None of them jump off the page yet on paper, but preseason ratings undersell plenty of players who end up starting by October.",
  ].filter(Boolean);

  return {
    id: 'preseason-freshman-impact',
    category: `${teamName} Freshman Impact Class`,
    headline: `Freshmen to Watch on ${teamName}'s Roster This Fall`,
    teaser: 'A look at the first-year players who could crack the two-deep.',
    body,
  };
}
