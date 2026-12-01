// EA's ProspectStarRating enum, converted to a plain number for display -
// previously duplicated in src/build.js (recruiting commits) and
// src/build/freshmanImpact.js; a 4th call site (OnE Recruiting board) is
// what triggered pulling this into one shared place.
const STAR_RATING_VALUES = { ONE_STAR: 1, TWO_STAR: 2, THREE_STAR: 3, FOUR_STAR: 4, FIVE_STAR: 5 };

export function starRatingToNumber(rawStars) {
  return STAR_RATING_VALUES[rawStars] ?? null;
}
