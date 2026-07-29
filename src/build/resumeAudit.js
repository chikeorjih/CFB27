// "First Four Out" Resume Audit - the four teams just outside the 12-team
// bracket cutoff (ranks 13-16 in the current Top 25), compared on record,
// point differential, and wins over ranked (Top 25) teams - all computable
// from real, league-wide SeasonGame/Team data. Strength of schedule is
// approximated as the average win percentage of a team's opponents (no raw
// SOS rating is captured by this tool - see context/scripts/seasonflow.md's
// note on this), not the real committee's SOS metric. Only produced during
// Playoff Selection - see seasonflow.md Phase 4.

function playedGames(seasonGames, teamId) {
  return seasonGames.filter((g) => {
    if (!g.GameStatus || g.GameStatus === 'Unplayed' || !g.HasBeenPublished) return false;
    return g.HomeTeamRef?.rowNumber === teamId || g.AwayTeamRef?.rowNumber === teamId;
  });
}

function pointDifferential(games, teamId) {
  let diff = 0;
  for (const g of games) {
    const isHome = g.HomeTeamRef?.rowNumber === teamId;
    const us = isHome ? g.HomeScore : g.AwayScore;
    const opp = isHome ? g.AwayScore : g.HomeScore;
    if (us != null && opp != null) diff += us - opp;
  }
  return diff;
}

function rankedWinCount(games, teamId, rankByTeamId) {
  let count = 0;
  for (const g of games) {
    const isHome = g.HomeTeamRef?.rowNumber === teamId;
    const oppId = isHome ? g.AwayTeamRef?.rowNumber : g.HomeTeamRef?.rowNumber;
    if (!rankByTeamId.has(oppId)) continue;
    const us = isHome ? g.HomeScore : g.AwayScore;
    const opp = isHome ? g.AwayScore : g.HomeScore;
    if (us != null && opp != null && us > opp) count++;
  }
  return count;
}

function winPct(team) {
  const { wins, losses, ties } = team.record;
  const total = wins + losses + ties;
  return total > 0 ? wins / total : 0;
}

function approximateSOS(games, teamsById, teamId) {
  const opponentIds = new Set();
  for (const g of games) {
    const isHome = g.HomeTeamRef?.rowNumber === teamId;
    const oppId = isHome ? g.AwayTeamRef?.rowNumber : g.HomeTeamRef?.rowNumber;
    if (oppId != null) opponentIds.add(oppId);
  }
  const pcts = [...opponentIds]
    .map((id) => teamsById.get(id))
    .filter(Boolean)
    .map((t) => winPct({ record: { wins: (t.ConfWin ?? 0) + (t.NonConfWin ?? 0), losses: (t.ConfLoss ?? 0) + (t.NonConfLoss ?? 0), ties: (t.ConfTie ?? 0) + (t.NonConfTie ?? 0) } }));
  return pcts.length > 0 ? Number((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(3)) : null;
}

function formatRecord(record) {
  return record.ties ? `${record.wins}-${record.losses}-${record.ties}` : `${record.wins}-${record.losses}`;
}

export function buildResumeAudit({ top25, seasonGames, teamsById }) {
  const ranked = [...top25.teams].sort((a, b) => a.rank - b.rank);
  const bubble = ranked.slice(12, 16); // ranks 13-16, just outside the 12-team field
  if (bubble.length === 0) return null;

  const rankByTeamId = new Map(ranked.map((e) => [e.team.id, e.rank]));

  const resumes = bubble.map((entry) => {
    const t = entry.team;
    const games = playedGames(seasonGames, t.id);
    return {
      team: t,
      rank: entry.rank,
      diff: pointDifferential(games, t.id),
      rankedWins: rankedWinCount(games, t.id, rankByTeamId),
      sos: approximateSOS(games, teamsById, t.id),
    };
  });

  const body = [
    `With the 12-team field about to lock in, here's the resume case for the four teams sitting just outside it: ${resumes
      .map(
        (r) =>
          `No. ${r.rank} ${r.team.name.display} (${formatRecord(r.team.record)}, ${r.diff >= 0 ? '+' : ''}${r.diff} point differential, ${r.rankedWins} win${
            r.rankedWins === 1 ? '' : 's'
          } over ranked teams)`
      )
      .join('; ')}.`,
    "Strength of schedule here is approximated from opponents' combined winning percentage, not an official committee rating - there's no raw SOS figure captured by this tool.",
  ];

  return {
    id: 'first-four-out-resume-audit',
    category: 'First Four Out Resume Audit',
    headline: 'The Resume Case for the First Four Out',
    teaser: "Four teams on the wrong side of the cut line - here's what their numbers say.",
    body,
  };
}
