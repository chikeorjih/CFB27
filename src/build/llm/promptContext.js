// Builds the real-data JSON blob handed to the LLM. Deliberately reads from
// what's *already* built rather than recomputing anything: the already-
// written per-week JSON in data/site/weeks/<snapshotId>/ (the same output
// build.js's deterministic pass produces) plus the raw narrative-context
// files snapshot.js writes to data/snapshots/<snapshotId>/. This keeps
// generateNarratives.js from having to duplicate any of build.js's own
// logic - it only ever reads finished files.

function isNeutralSiteGame(teamSpotlight, neutralStadiumRows) {
  if (!teamSpotlight?.game || !Array.isArray(neutralStadiumRows) || neutralStadiumRows.length === 0) return false;
  const userId = teamSpotlight.team?.id;
  const opponentId = teamSpotlight.game.opponent?.id;
  if (userId == null || opponentId == null) return false;
  return neutralStadiumRows.some((row) => {
    if (!row.IsEnabled) return false;
    const a = row.Team1Ref?.rowNumber;
    const b = row.Team2Ref?.rowNumber;
    return (a === userId && b === opponentId) || (a === opponentId && b === userId);
  });
}

export function buildDataContext({ top25, teamSpotlight, playerSpotlight, teamReport, recapShow, narrativeContext, neutralStadiumRows, archivedWeekCount, isByeWeek }) {
  return {
    team: teamSpotlight.team,
    game: teamSpotlight.game,
    isByeWeek: !!isByeWeek,
    isNeutralSiteGame: isNeutralSiteGame(teamSpotlight, neutralStadiumRows),
    playerSpotlight: {
      spotlight: playerSpotlight.spotlight,
      alsoNotable: playerSpotlight.alsoNotable,
      boxScore: playerSpotlight.boxScore,
    },
    top25: top25.teams,
    recruiting: teamReport.recruiting,
    nextGame: teamReport.nextGame,
    otherNotableResultsThisWeek: recapShow?.top25Ticker?.slice(0, 8) ?? [],
    scheme: narrativeContext?.userTeamScheme ?? null,
    coach: narrativeContext?.userCoach ?? null,
    nextOpponentCoach: narrativeContext?.nextOpponentCoach ?? null,
    currentInjuries: narrativeContext?.injuries ?? [],
    rivalries: narrativeContext?.rivalries ?? [],
    archivedWeekCount,
  };
}

// The per-run "what's real vs. what must be omitted" notes that get
// appended to every prompt - operationalizes the no-fabrication rule
// concretely instead of relying on the model to remember a static
// instruction. Extend this if a future data source turns out to be
// unreliable/sparse the same way.
export function formatDataAvailabilityNotes(dataContext) {
  const notes = [
    'travel_distance_miles: NOT AVAILABLE in this data source - do not mention or invent a specific travel distance.',
    'clutch_rating: NOT AVAILABLE as a literal field - do not invent a numeric "clutch rating." Speak qualitatively about composure only if it is clearly grounded in other real data provided below.',
    `season-over-season history: only ${dataContext.archivedWeekCount} week(s) of this tool's own archive exist - do not claim a longer week-over-week trend than that. All-time rivalry records under "rivalries" ARE real and may be cited in full - they come from the save file itself, not this tool's archive.`,
  ];
  if (dataContext.isByeWeek) {
    notes.push(
      'isByeWeek: true - the user\'s own team has NO game this week. Do not describe them playing, winning, or losing this week. Reference otherNotableResultsThisWeek (real games from around the country) or nextGame (their real upcoming opponent) instead, each persona in their own voice - do not have every persona repeat the same point.'
    );
  }
  if (!dataContext.currentInjuries || dataContext.currentInjuries.length === 0) {
    notes.push('injuries: none currently reported on the roster - do not invent an injury storyline this week.');
  }
  if (!dataContext.scheme?.offense && !dataContext.scheme?.defense) {
    notes.push('scheme/archetype: not available this run - do not invent a scheme label.');
  }
  return notes.map((n) => `- ${n}`).join('\n');
}
