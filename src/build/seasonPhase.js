// Derives which point in the season a given week represents, plus whether
// the user's own team has no game this week (a "bye"). Neither concept
// exists in the raw save data as a single clean flag today: meta.json's
// weekType/stage come straight from EA's SeasonInfo table, but every
// archived snapshot so far reports "RegularSeason"/"NFLSeason" regardless of
// actual week number (the underlying madden-franchise package shares stage
// naming across games), so week-number thresholds are the primary signal
// here - the raw stage/weekType string only overrides that when it
// unambiguously says something the week number alone can't tell (preseason,
// offseason, playoffs). These thresholds mirror
// context/scripts/seasonflow.md's own phase breakdown and are a best-effort
// approximation - no preseason, championship, or playoff snapshot has been
// captured yet to validate them against, so treat them as a starting point
// to tighten once real data for those phases exists.

export const SEASON_PHASE = {
  PRESEASON: 'preseason',
  EARLY_SEASON: 'early-season',
  MID_SEASON: 'mid-season',
  LATE_SEASON: 'late-season',
  CHAMPIONSHIP: 'championship',
  PLAYOFF_SELECTION: 'playoff-selection',
  PLAYOFFS: 'playoffs',
  NATIONAL_CHAMPIONSHIP: 'national-championship',
  OFFSEASON: 'offseason',
};

const PHASE_LABELS = {
  [SEASON_PHASE.PRESEASON]: 'Preseason',
  [SEASON_PHASE.EARLY_SEASON]: 'Early Season',
  [SEASON_PHASE.MID_SEASON]: 'Mid-Season',
  [SEASON_PHASE.LATE_SEASON]: 'Late Season',
  [SEASON_PHASE.CHAMPIONSHIP]: 'Championship Week',
  [SEASON_PHASE.PLAYOFF_SELECTION]: 'Playoff Selection',
  [SEASON_PHASE.PLAYOFFS]: 'Playoffs',
  [SEASON_PHASE.NATIONAL_CHAMPIONSHIP]: 'National Championship',
  [SEASON_PHASE.OFFSEASON]: 'Off-Season',
};

export function phaseLabel(phase) {
  return PHASE_LABELS[phase] ?? phase;
}

export function derivePhase({ week, stage, weekType }) {
  const raw = `${stage ?? ''} ${weekType ?? ''}`.toLowerCase();
  if (raw.includes('offseason') || raw.includes('off-season')) return SEASON_PHASE.OFFSEASON;
  if (raw.includes('preseason') || raw.includes('pre-season')) return SEASON_PHASE.PRESEASON;
  if (raw.includes('national championship')) return SEASON_PHASE.NATIONAL_CHAMPIONSHIP;
  if (raw.includes('playoff')) return SEASON_PHASE.PLAYOFFS;

  if (week == null || week < 1) return SEASON_PHASE.PRESEASON;
  if (week <= 4) return SEASON_PHASE.EARLY_SEASON;
  if (week <= 8) return SEASON_PHASE.MID_SEASON;
  if (week <= 10) return SEASON_PHASE.LATE_SEASON;
  if (week <= 13) return SEASON_PHASE.CHAMPIONSHIP;
  return SEASON_PHASE.PLAYOFF_SELECTION;
}

// True if the user's own team has no SeasonGame row scheduled for the exact
// current week - distinct from "no game published yet" (already handled
// elsewhere as an empty state via findLatestPublishedGame) and from "no
// games left ever" (season/career over). Reuses the same team-ref-matching
// shape as findNextGameForTeam (src/build.js) rather than introducing a
// second way to test "is this team in this SeasonGame row."
//
// currentWeek (meta.week) is 1-indexed; SeasonGame.SeasonWeek is 0-indexed -
// the "-1" here is that conversion. Without it, this compared the two
// numbering systems directly and got the bye-detection off by a full week
// (e.g. incorrectly calling a week with an already-played game a bye, while
// missing the real bye a week later).
export function deriveByeWeek(seasonGames, userTeamId, currentWeek) {
  if (currentWeek == null) return false;
  const seasonWeek = currentWeek - 1;
  return !seasonGames.some((g) => {
    const isHome = g.HomeTeamRef?.rowNumber === userTeamId;
    const isAway = g.AwayTeamRef?.rowNumber === userTeamId;
    return (isHome || isAway) && g.SeasonWeek === seasonWeek;
  });
}

export function buildSeasonContext({ week, stage, weekType, seasonGames, userTeamId }) {
  const phase = derivePhase({ week, stage, weekType });
  // Bye-week detection only makes sense once real games are on the board -
  // preseason/offseason weeks have no meaningful "scheduled this week" check.
  const isByeWeek =
    phase === SEASON_PHASE.PRESEASON || phase === SEASON_PHASE.OFFSEASON
      ? false
      : deriveByeWeek(seasonGames, userTeamId, week);
  return { phase, phaseLabel: phaseLabel(phase), isByeWeek };
}
