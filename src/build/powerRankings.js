// National & Conference Power Rankings - a preseason-only On10 story
// aggregating every team's overall/offense/defense ratings (Team.json's
// TEAM_RATINGOVR/OFF/DEF - real, league-wide data for all ~143 teams, not
// just this week's Top 25 poll) into a national tier list plus a look at
// where the user's own team sits nationally and within its conference.
// Distinct from the existing On10 stories (nationalStories.js), which only
// ever look at ranked teams - this is the one story that reads on every
// team in the league, ranked or not, which is exactly what's useful before
// a single game has been played and a poll has anything to go on.

export function buildPowerRankings({ teams, conferenceByTeamId, userTeamId }) {
  const rated = teams.filter((t) => t.TEAM_RATINGOVR != null);
  if (rated.length === 0) return null;

  const ranked = [...rated].sort((a, b) => b.TEAM_RATINGOVR - a.TEAM_RATINGOVR);
  const top5 = ranked.slice(0, 5);

  const userTeam = teams.find((t) => t.index === userTeamId) ?? null;
  const userRank = userTeam ? ranked.findIndex((t) => t.index === userTeamId) + 1 : null;
  const userConference = userTeam ? conferenceByTeamId.get(userTeam.index) ?? null : null;
  const conferenceTeams = userConference ? ranked.filter((t) => conferenceByTeamId.get(t.index) === userConference) : [];
  const conferenceRank = userTeam && userConference ? conferenceTeams.findIndex((t) => t.index === userTeamId) + 1 : null;

  const body = [
    `${top5.map((t, i) => `${i + 1}. ${t.DisplayName} (${t.TEAM_RATINGOVR} OVR)`).join(', ')} headline the way-too-early national power rankings out of ${ranked.length} teams - built off each program's real overall/offense/defense ratings rather than a preseason poll, since nobody's played a game yet.`,
  ];

  if (userTeam && userRank != null) {
    const conferenceClause =
      userConference && conferenceRank != null ? `, and No. ${conferenceRank} of ${conferenceTeams.length} in the ${userConference}` : '';
    body.push(
      `${userTeam.DisplayName} enters the year rated No. ${userRank} nationally at ${userTeam.TEAM_RATINGOVR} overall (${userTeam.TEAM_RATINGOFF ?? '—'} offense / ${userTeam.TEAM_RATINGDEF ?? '—'} defense)${conferenceClause}.`
    );
  }

  return {
    id: 'preseason-power-rankings',
    category: 'National & Conference Power Rankings',
    headline: `Way-Too-Early Power Rankings: ${top5[0]?.DisplayName ?? 'The Field'} Leads the Country`,
    teaser: 'Before a single snap, here is where the country actually stacks up on paper.',
    body,
  };
}
