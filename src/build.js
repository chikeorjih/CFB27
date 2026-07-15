import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';

// Compiles the latest snapshot in the archive (data/snapshots/) into the
// three JSON documents the webapp needs: top25.json, team-spotlight.json,
// and player-spotlight.json - all centered on the franchise-controlled team
// recorded in that snapshot's meta.json. Safe to re-run any time; always
// rebuilds from the archive rather than mutating prior output.
//
// Usage: node src/build.js [--snapshots data/snapshots] [--out data/site]

function parseArgs(argv) {
  const flags = {};
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      flags[key] = value ?? true;
    }
  }
  return flags;
}

async function listSnapshots(baseDir) {
  const entries = await readdir(baseDir, { withFileTypes: true });
  const metas = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(baseDir, entry.name);
    try {
      const meta = JSON.parse(await readFile(path.join(dir, 'meta.json'), 'utf8'));
      metas.push({ ...meta, dir });
    } catch {
      // incomplete/partial snapshot folder - skip
    }
  }
  metas.sort((a, b) => a.seasonYear - b.seasonYear || a.week - b.week);
  return metas;
}

async function loadJson(dir, name) {
  return JSON.parse(await readFile(path.join(dir, `${name}.json`), 'utf8'));
}

async function writeJson(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// Poll rank fields use 255 as a sentinel for "not applicable" (e.g. FCS
// opponents) and 0 for "not yet ranked" - only 1-25 is an actual ranking.
const isRealRank = (rank) => typeof rank === 'number' && rank >= 1 && rank <= 25;

function pollBlock(team, prefix) {
  const rank = team[`${prefix}_CurrentRank`];
  const lastWeekRank = team[`${prefix}_LastWeeksRank`];
  return {
    rank: isRealRank(rank) ? rank : null,
    lastWeekRank: isRealRank(lastWeekRank) ? lastWeekRank : null,
    points: team[`${prefix}_CurrentPoints`] ?? null,
  };
}

function teamRecord(team) {
  return {
    wins: (team.ConfWin ?? 0) + (team.NonConfWin ?? 0),
    losses: (team.ConfLoss ?? 0) + (team.NonConfLoss ?? 0),
    ties: (team.ConfTie ?? 0) + (team.NonConfTie ?? 0),
  };
}

function summarizeTeam(team, conferenceByTeamId, userTeamId) {
  if (!team) return null;
  return {
    id: team.index,
    name: {
      display: team.DisplayName,
      short: team.ShortName,
      nickname: team.NickName,
    },
    conference: conferenceByTeamId.get(team.index) ?? null,
    isUserTeam: team.index === userTeamId,
    record: teamRecord(team),
    winLossStreak: team.SeasonWinLossStreak ?? null,
    polls: {
      cfp: pollBlock(team, 'CFPPoll'),
      coaches: pollBlock(team, 'CoachesPoll'),
      media: pollBlock(team, 'MediaPoll'),
    },
    prestige: { rank: team.PrestigeRank ?? null, display: team.PrestigeDisplay ?? null },
    ratings: { overall: team.TEAM_RATINGOVR ?? null, offense: team.TEAM_RATINGOFF ?? null, defense: team.TEAM_RATINGDEF ?? null },
  };
}

function choosePoll(teams) {
  if (teams.some((t) => isRealRank(t.CFPPoll_CurrentRank))) return 'cfp';
  if (teams.some((t) => isRealRank(t.CoachesPoll_CurrentRank))) return 'coaches';
  return 'media';
}

function buildTop25(teams, conferenceByTeamId, userTeamId) {
  const pollKey = choosePoll(teams);
  const rankField = { cfp: 'CFPPoll_CurrentRank', coaches: 'CoachesPoll_CurrentRank', media: 'MediaPoll_CurrentRank' }[pollKey];
  const lastWeekField = { cfp: 'CFPPoll_LastWeeksRank', coaches: 'CoachesPoll_LastWeeksRank', media: 'MediaPoll_LastWeeksRank' }[pollKey];

  const ranked = teams.filter((t) => isRealRank(t[rankField])).sort((a, b) => a[rankField] - b[rankField]).slice(0, 25);

  return {
    poll: pollKey,
    teams: ranked.map((team) => {
      const lastWeek = isRealRank(team[lastWeekField]) ? team[lastWeekField] : null;
      const rank = team[rankField];
      return { rank, movement: lastWeek ? lastWeek - rank : null, team: summarizeTeam(team, conferenceByTeamId, userTeamId) };
    }),
  };
}

const QUARTER_KEYS = [
  ['Q1', 'HomeScoreQuarter1', 'AwayScoreQuarter1'],
  ['Q2', 'HomeScoreQuarter2', 'AwayScoreQuarter2'],
  ['Q3', 'HomeScoreQuarter3', 'AwayScoreQuarter3'],
  ['Q4', 'HomeScoreQuarter4', 'AwayScoreQuarter4'],
  ['OT', 'HomeScoreOT', 'AwayScoreOT'],
];

// Real win-probability swings aren't stored in the save (no play-by-play),
// so this cumulative score-margin-by-quarter series is the honest substitute
// for a "momentum" chart.
function quarterFlow(game, isHome) {
  let usCum = 0;
  let oppCum = 0;
  const flow = [];
  for (const [label, homeKey, awayKey] of QUARTER_KEYS) {
    const homePts = game[homeKey] ?? 0;
    const awayPts = game[awayKey] ?? 0;
    if (label === 'OT' && homePts === 0 && awayPts === 0) continue;
    const usPts = isHome ? homePts : awayPts;
    const oppPts = isHome ? awayPts : homePts;
    usCum += usPts;
    oppCum += oppPts;
    flow.push({ quarter: label, usPoints: usPts, oppPoints: oppPts, usCumulative: usCum, oppCumulative: oppCum, margin: usCum - oppCum });
  }
  return flow;
}

function pct(made, attempts) {
  return attempts > 0 ? Number((made / attempts).toFixed(3)) : null;
}

function computeEfficiency(stats) {
  const s = stats ?? {};
  const plays = (s.RUSHATTEMPTS ?? 0) + (s.PASSATTEMPTS ?? 0);
  return {
    redzonePct: pct(s.OFFREDZONETDS, s.OFFREDZONES),
    redzoneAttempts: s.OFFREDZONES ?? null,
    redzoneTDs: s.OFFREDZONETDS ?? null,
    thirdDownPct: pct(s.THIRDDOWNCONV, s.THIRDDOWNS),
    thirdDownAttempts: s.THIRDDOWNS ?? null,
    fourthDownPct: pct(s.FOURTHDOWNCONV, s.FOURTHDOWNS),
    possessionSeconds: s.POSSESSIONTIME ?? null,
    turnoverMargin: (s.TAKEAWAYS ?? 0) - (s.GIVEAWAYS ?? 0),
    takeaways: s.TAKEAWAYS ?? null,
    giveaways: s.GIVEAWAYS ?? null,
    sacksFor: s.SACKS ?? null,
    sacksAllowed: s.SACKSALLOWED ?? null,
    totalYards: s.TOTALYARDS ?? null,
    penaltyYards: s.PENALTYYARDS ?? null,
    penalties: s.PENALTIES ?? null,
    yardsPerPlayProxy: plays > 0 ? Number(((s.OFFYARDS ?? 0) / plays).toFixed(2)) : null,
  };
}

function threePointTakeaway(eff, teamSummary, result, margin) {
  const good = [];
  const bad = [];
  const bigPicture = [];

  if (eff.redzonePct != null && eff.redzonePct >= 0.75 && eff.redzoneAttempts >= 2) {
    good.push(`Red zone offense clicked at ${Math.round(eff.redzonePct * 100)}% (${eff.redzoneTDs}/${eff.redzoneAttempts}).`);
  }
  if (eff.turnoverMargin >= 2) good.push(`Won the turnover battle +${eff.turnoverMargin} (${eff.takeaways} takeaways, ${eff.giveaways} giveaways).`);
  if (eff.thirdDownPct != null && eff.thirdDownPct >= 0.55 && eff.thirdDownAttempts >= 5) {
    good.push(`Money on third down: ${Math.round(eff.thirdDownPct * 100)}% conversions.`);
  }
  if (eff.sacksFor >= 4) good.push(`Pass rush took over with ${eff.sacksFor} sacks.`);
  if (margin >= 21) good.push(`Result was never in doubt - won by ${margin}.`);

  if (eff.sacksAllowed >= 4) bad.push(`Offensive line let the QB get sacked ${eff.sacksAllowed} times.`);
  if (eff.turnoverMargin <= -2) bad.push(`Turnover margin was ${eff.turnoverMargin} - gave the ball away too often.`);
  if (eff.thirdDownPct != null && eff.thirdDownPct <= 0.3 && eff.thirdDownAttempts >= 5) {
    bad.push(`Third-down offense stalled at ${Math.round(eff.thirdDownPct * 100)}%.`);
  }
  if (eff.redzonePct != null && eff.redzonePct <= 0.4 && eff.redzoneAttempts >= 2) {
    bad.push(`Red zone trips too often came away empty (${Math.round(eff.redzonePct * 100)}% TD rate).`);
  }
  if (eff.penalties >= 8) bad.push(`Discipline was an issue: ${eff.penalties} penalties for ${eff.penaltyYards} yards.`);
  if (result === 'L' && Math.abs(margin) <= 7) bad.push(`Let a winnable game slip away, lost by ${Math.abs(margin)}.`);

  bigPicture.push(`Now ${teamSummary.record.wins}-${teamSummary.record.losses}${teamSummary.record.ties ? `-${teamSummary.record.ties}` : ''} on the season.`);
  if (teamSummary.polls.cfp.rank || teamSummary.polls.coaches.rank) {
    const poll = teamSummary.polls.cfp.rank ? teamSummary.polls.cfp : teamSummary.polls.coaches;
    const label = teamSummary.polls.cfp.rank ? 'CFP' : 'Coaches';
    const moved = poll.lastWeekRank ? poll.lastWeekRank - poll.rank : null;
    bigPicture.push(`${label} poll: No. ${poll.rank}${moved ? ` (${moved > 0 ? 'up' : 'down'} ${Math.abs(moved)})` : ''}.`);
  }
  if (teamSummary.record.wins >= 6) bigPicture.push('Bowl eligible.');

  return { good: good.slice(0, 2), bad: bad.slice(0, 2), bigPicture: bigPicture.slice(0, 2) };
}

function findLatestPublishedGame(seasonGames, userTeamId) {
  const games = seasonGames.filter((g) => {
    const isHome = g.HomeTeamRef?.rowNumber === userTeamId;
    const isAway = g.AwayTeamRef?.rowNumber === userTeamId;
    return (isHome || isAway) && g.GameStatus && g.GameStatus !== 'Unplayed' && g.HasBeenPublished;
  });
  games.sort((a, b) => (b.SeasonWeek ?? 0) - (a.SeasonWeek ?? 0));
  return games[0] ?? null;
}

function buildTeamSpotlight(snap, teamsById, conferenceByTeamId) {
  const userTeam = teamsById.get(snap.meta.userTeamId);
  const teamSummary = summarizeTeam(userTeam, conferenceByTeamId, snap.meta.userTeamId);
  const game = findLatestPublishedGame(snap.SeasonGame, snap.meta.userTeamId);

  if (!game) {
    return { team: teamSummary, week: null, game: null, note: 'No published games yet this season.' };
  }

  const isHome = game.HomeTeamRef.rowNumber === snap.meta.userTeamId;
  const opponentId = isHome ? game.AwayTeamRef.rowNumber : game.HomeTeamRef.rowNumber;
  const opponent = teamsById.get(opponentId);
  const ourStatsRef = isHome ? game.HomeTeamStatCacheRef : game.AwayTeamStatCacheRef;
  const ourStats = ourStatsRef ? snap.teamStatsById.get(ourStatsRef.rowNumber) : null;
  const ourScore = isHome ? game.HomeScore : game.AwayScore;
  const oppScore = isHome ? game.AwayScore : game.HomeScore;
  const margin = ourScore - oppScore;
  const result = ourScore > oppScore ? 'W' : ourScore < oppScore ? 'L' : 'T';
  const efficiency = computeEfficiency(ourStats);

  return {
    team: teamSummary,
    week: game.SeasonWeek,
    game: {
      opponent: { id: opponentId, name: opponent?.DisplayName ?? null },
      isHome,
      result,
      score: { us: ourScore, opponent: oppScore, margin },
      date: { month: game.GameDateMonth, day: game.GameDateDay },
      attendance: game.Attendance ?? null,
      quarterFlow: quarterFlow(game, isHome),
      efficiency,
      threePointTakeaway: threePointTakeaway(efficiency, teamSummary, result, margin),
    },
  };
}

function buildPlayerSpotlight(snap) {
  const game = findLatestPublishedGame(snap.SeasonGame, snap.meta.userTeamId);
  if (!game) return { week: null, spotlight: null, alsoNotable: [], note: 'No published games yet this season.' };

  const week = game.SeasonWeek;
  const rosterById = new Map(snap.Roster.map((p) => [p.index, p]));
  const performers = [];

  for (const log of snap.RosterGameLogs) {
    const entry = log.games.find((g) => g.slotIndex === week);
    if (!entry) continue;
    const player = rosterById.get(log.player);
    if (!player) continue;
    performers.push({
      playerId: player.index,
      name: `${player.FirstName} ${player.LastName}`,
      position: player.Position,
      statType: entry.statType,
      gameRating: entry.stats.GAMERATING ?? null,
      stats: entry.stats,
    });
  }

  performers.sort((a, b) => (b.gameRating ?? 0) - (a.gameRating ?? 0));

  return {
    week,
    spotlight: performers[0] ?? null,
    alsoNotable: performers.slice(1, 4),
  };
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const snapshotsDir = path.resolve(flags.snapshots ?? 'data/snapshots');
  const outDir = path.resolve(flags.out ?? 'data/site');

  const snapshotMetas = await listSnapshots(snapshotsDir);
  if (snapshotMetas.length === 0) {
    console.error(`No snapshots found in ${snapshotsDir}. Run \`npm run snapshot -- "<save path>"\` first.`);
    process.exit(1);
  }

  const latestMeta = snapshotMetas[snapshotMetas.length - 1];
  console.log(`Building from snapshot ${latestMeta.snapshotId} (${snapshotMetas.length} snapshot(s) in archive)`);
  console.log(`Franchise team: ${latestMeta.userTeamName}`);

  const [Team, SeasonGame, TeamStats, ConferenceMap, Roster, RosterGameLogs] = await Promise.all([
    loadJson(latestMeta.dir, 'Team'),
    loadJson(latestMeta.dir, 'SeasonGame'),
    loadJson(latestMeta.dir, 'TeamStats'),
    loadJson(latestMeta.dir, 'ConferenceMap'),
    loadJson(latestMeta.dir, 'Roster'),
    loadJson(latestMeta.dir, 'RosterGameLogs'),
  ]);

  const teamsById = new Map(Team.map((t) => [t.index, t]));
  const conferenceByTeamId = new Map();
  for (const conf of Object.values(ConferenceMap)) {
    for (const teamId of conf.teamIndexes) conferenceByTeamId.set(teamId, conf.name);
  }

  const snap = {
    meta: latestMeta,
    SeasonGame,
    Roster,
    RosterGameLogs,
    teamStatsById: new Map(TeamStats.map((s) => [s.index, s])),
  };

  console.log('Building top25.json...');
  const top25 = buildTop25(Team, conferenceByTeamId, latestMeta.userTeamId);
  await writeJson(path.join(outDir, 'top25.json'), { generatedAt: new Date().toISOString(), snapshotId: latestMeta.snapshotId, ...top25 });

  console.log('Building team-spotlight.json...');
  const teamSpotlight = buildTeamSpotlight(snap, teamsById, conferenceByTeamId);
  await writeJson(path.join(outDir, 'team-spotlight.json'), { generatedAt: new Date().toISOString(), snapshotId: latestMeta.snapshotId, ...teamSpotlight });

  console.log('Building player-spotlight.json...');
  const playerSpotlight = buildPlayerSpotlight(snap);
  await writeJson(path.join(outDir, 'player-spotlight.json'), {
    generatedAt: new Date().toISOString(),
    snapshotId: latestMeta.snapshotId,
    teamId: latestMeta.userTeamId,
    ...playerSpotlight,
  });

  await writeJson(path.join(outDir, 'manifest.json'), {
    generatedAt: new Date().toISOString(),
    currentSnapshot: { snapshotId: latestMeta.snapshotId, seasonYear: latestMeta.seasonYear, week: latestMeta.week },
    availableSnapshots: snapshotMetas.map((m) => ({ snapshotId: m.snapshotId, seasonYear: m.seasonYear, week: m.week })),
    archiveDepth: snapshotMetas.length,
    userTeamId: latestMeta.userTeamId,
    userTeamName: latestMeta.userTeamName,
  });

  console.log(`\nDone. Site data written to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
