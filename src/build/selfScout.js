// Bye Week Self-Scout Analysis - the user's own team's play-style metrics
// (yards per play, turnover margin, 3rd-down conversion) compared against
// its own conference's average. All computed from real per-game team stats
// - TeamStats.json/SeasonGame.json are both genuinely league-wide captures
// (every team, every game), unlike Roster.json/RosterGameLogs.json which
// only ever cover the user's own franchise team. Only produced on a bye
// week, per context/scripts/seasonflow.md.

function teamGameStatRows(seasonGames, teamStatsById, teamId) {
  const rows = [];
  for (const g of seasonGames) {
    if (!g.GameStatus || g.GameStatus === 'Unplayed' || !g.HasBeenPublished) continue;
    const isHome = g.HomeTeamRef?.rowNumber === teamId;
    const isAway = g.AwayTeamRef?.rowNumber === teamId;
    if (!isHome && !isAway) continue;
    const statRef = isHome ? g.HomeTeamStatCacheRef : g.AwayTeamStatCacheRef;
    const stats = statRef ? teamStatsById.get(statRef.rowNumber) : null;
    if (stats) rows.push(stats);
  }
  return rows;
}

function aggregateStyle(rows) {
  if (rows.length === 0) return null;
  let plays = 0;
  let yards = 0;
  let takeaways = 0;
  let giveaways = 0;
  let thirdConv = 0;
  let thirdAtt = 0;
  for (const s of rows) {
    plays += (s.RUSHATTEMPTS ?? 0) + (s.PASSATTEMPTS ?? 0);
    yards += s.OFFYARDS ?? 0;
    takeaways += s.TAKEAWAYS ?? 0;
    giveaways += s.GIVEAWAYS ?? 0;
    thirdConv += s.THIRDDOWNCONV ?? 0;
    thirdAtt += s.THIRDDOWNS ?? 0;
  }
  return {
    yardsPerPlay: plays > 0 ? Number((yards / plays).toFixed(2)) : null,
    turnoverMargin: takeaways - giveaways,
    thirdDownPct: thirdAtt > 0 ? Number((thirdConv / thirdAtt).toFixed(3)) : null,
    games: rows.length,
  };
}

function formatPct(pct) {
  return pct == null ? '—' : `${Math.round(pct * 100)}%`;
}

export function buildSelfScout({ teamName, userTeamId, conference, seasonGames, teamStatsById, conferenceByTeamId }) {
  const userStyle = aggregateStyle(teamGameStatRows(seasonGames, teamStatsById, userTeamId));
  if (!userStyle) return null;

  const conferenceTeamIds = conference ? [...conferenceByTeamId.entries()].filter(([, name]) => name === conference).map(([id]) => id) : [];
  const conferenceStyles = conferenceTeamIds
    .filter((id) => id !== userTeamId)
    .map((id) => aggregateStyle(teamGameStatRows(seasonGames, teamStatsById, id)))
    .filter(Boolean);

  function avg(key) {
    const values = conferenceStyles.map((s) => s[key]).filter((v) => v != null);
    return values.length > 0 ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)) : null;
  }
  const confAvg = { yardsPerPlay: avg('yardsPerPlay'), thirdDownPct: avg('thirdDownPct') };

  const body = [
    `With the bye week here, a look at how ${teamName} actually plays: ${userStyle.yardsPerPlay ?? '—'} yards per play, a turnover margin of ${
      userStyle.turnoverMargin >= 0 ? '+' : ''
    }${userStyle.turnoverMargin}, and a ${formatPct(userStyle.thirdDownPct)} third-down conversion rate across ${userStyle.games} games this season.`,
    conference && confAvg.yardsPerPlay != null
      ? `Against the ${conference}'s own average (${confAvg.yardsPerPlay} yards per play, ${formatPct(confAvg.thirdDownPct)} on third down), ${teamName} ${
          userStyle.yardsPerPlay >= confAvg.yardsPerPlay ? 'grades out ahead of the pack' : 'still has ground to make up'
        } heading into the second half.`
      : 'No conference average to compare against yet, but these are the numbers worth carrying into the back half of the season.',
  ];

  return {
    id: 'bye-week-self-scout',
    category: `${teamName} Self-Scout`,
    headline: `Bye Week Self-Scout: What ${teamName}'s Numbers Actually Say`,
    teaser: 'A data-driven look in the mirror during the week off.',
    body,
  };
}
