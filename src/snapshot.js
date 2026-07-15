import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openFranchise, readAll, createTableCache, resolveRef } from './lib/franchise.js';

// Extracts one week's worth of data from a CFB27 dynasty save, scoped
// tightly to what the three webapp screens actually need: a Top 25 board, a
// weekly Team Spotlight, and a weekly Player Spotlight - all centered on
// whichever team is franchise-controlled. Every table read below requests
// only the specific fields those screens use (via madden-franchise's
// `readRecords(attribsToLoad)`), and roster/stat data is only resolved for
// the user's own team's players, not the other ~16,000 league-wide.
//
// Writes to an immutable, append-only archive under data/snapshots/<snapshotId>/
// - re-running this for a later week/season adds a new folder rather than
// overwriting prior ones, so `npm run build` can always see the full history.
//
// Usage: node src/snapshot.js "<path-to-save-file>" [outputDir]

const STAT_TABLES = ['GameOffensiveStats', 'GameDefensiveStats', 'GameOLineStats', 'GameKickingStats'];

const TEAM_FIELDS = [
  'DisplayName', 'ShortName', 'LongName', 'NickName', 'NickNameAlt', 'TEAM_PREFIX_NAME',
  'CFPPoll_CurrentRank', 'CFPPoll_LastWeeksRank', 'CFPPoll_CurrentPoints',
  'CoachesPoll_CurrentRank', 'CoachesPoll_LastWeeksRank', 'CoachesPoll_CurrentPoints', 'CoachesPoll_FirstPlaceVotes',
  'MediaPoll_CurrentRank', 'MediaPoll_LastWeeksRank', 'MediaPoll_CurrentPoints', 'MediaPoll_FirstPlaceVotes',
  'ConfWin', 'ConfLoss', 'ConfTie', 'NonConfWin', 'NonConfLoss', 'NonConfTie',
  'SeasonWinLossStreak', 'PrestigeRank', 'PrestigeDisplay', 'TeamPrestige',
  'TEAM_RATINGOVR', 'TEAM_RATINGOFF', 'TEAM_RATINGDEF',
];

const COACH_FIELDS = ['IsUserControlled', 'TeamIndex', 'FirstName', 'LastName'];

const SEASON_GAME_FIELDS = [
  'HomeTeam', 'AwayTeam', 'GameStatus', 'HasBeenPublished', 'SeasonWeek',
  'HomeScore', 'AwayScore',
  'HomeScoreQuarter1', 'HomeScoreQuarter2', 'HomeScoreQuarter3', 'HomeScoreQuarter4', 'HomeScoreOT',
  'AwayScoreQuarter1', 'AwayScoreQuarter2', 'AwayScoreQuarter3', 'AwayScoreQuarter4', 'AwayScoreOT',
  'HomeTeamStatCache', 'AwayTeamStatCache', 'GameDateMonth', 'GameDateDay', 'Attendance',
];

const TEAM_STATS_FIELDS = [
  'OFFREDZONES', 'OFFREDZONETDS', 'THIRDDOWNS', 'THIRDDOWNCONV', 'FOURTHDOWNS', 'FOURTHDOWNCONV',
  'POSSESSIONTIME', 'TAKEAWAYS', 'GIVEAWAYS', 'SACKS', 'SACKSALLOWED', 'TOTALYARDS', 'OFFYARDS',
  'PENALTIES', 'PENALTYYARDS', 'RUSHATTEMPTS', 'PASSATTEMPTS',
];

const PLAYER_FIELDS = [
  'TeamIndex', 'FirstName', 'LastName', 'Position', 'OverallRating', 'GameStats',
  'TraitDevelopment', 'ProspectStarRating', 'SchoolYear', 'JerseyNum',
];

function pad(n) {
  return String(n).padStart(2, '0');
}

async function resolveConferenceMembership(franchise, tableCache) {
  const { records: conferences } = await readAll(franchise, 'Conference', ['Name', 'TeamSlots']);
  const map = {};
  for (const conf of conferences) {
    if (!conf.TeamSlotsRef?.tableId) continue;
    const arrRow = await resolveRef(tableCache, conf.TeamSlotsRef);
    if (!arrRow) continue;
    const teamIndexes = Object.values(arrRow)
      .filter((v) => v && typeof v === 'object' && v.tableId)
      .map((v) => v.rowNumber);
    if (teamIndexes.length > 0) map[conf.index] = { name: conf.Name, teamIndexes };
  }
  return map;
}

// Only resolves game logs for the given roster (the user's team), not the
// whole league - this is what keeps player-spotlight resolution cheap.
async function buildRosterGameLogs(franchise, tableCache, roster) {
  const logs = [];
  for (const player of roster) {
    const arrRef = player.GameStatsRef;
    if (!arrRef?.tableId) continue;
    const arrRow = await resolveRef(tableCache, arrRef);
    if (!arrRow) continue;

    const games = [];
    for (const [key, slotRef] of Object.entries(arrRow)) {
      const match = key.match(/^GameStats(\d+)Ref$/);
      if (!match || !slotRef?.tableId) continue;
      const slotIndex = Number(match[1]);

      const table = await tableCache.get(slotRef.tableId);
      if (!table || !STAT_TABLES.includes(table.name)) continue;
      const statRow = table.records.get(slotRef.rowNumber);
      if (!statRow) continue;

      // The stat row's own SeasonGame/OpposingTeam back-references are stale
      // (these stat tables are finite pools reused across a 30-year dynasty).
      // The player's own array slot index reliably matches the season week -
      // build.js resolves opponent/result from the team's own SeasonGame
      // schedule using this slot index instead.
      const { index, SeasonGameRef, OpposingTeamRef, ...stats } = statRow;
      games.push({ statType: table.name, slotIndex, stats });
    }

    if (games.length > 0) {
      games.sort((a, b) => a.slotIndex - b.slotIndex);
      logs.push({ player: player.index, games });
    }
  }
  return logs;
}

async function main() {
  const [filePath, outDirArg] = process.argv.slice(2);
  if (!filePath) {
    console.error('Usage: node src/snapshot.js "<path-to-save-file>" [outputDir]');
    process.exit(1);
  }

  console.log(`Opening ${filePath} ...`);
  const franchise = await openFranchise(filePath);
  const tableCache = createTableCache(franchise);

  const { records: seasonInfoRecords } = await readAll(franchise, 'SeasonInfo');
  const seasonInfo = seasonInfoRecords[0];
  if (!seasonInfo) throw new Error('SeasonInfo table not found or empty - cannot determine current week.');

  console.log('  finding franchise-controlled team...');
  const { records: coaches } = await readAll(franchise, 'Coach', COACH_FIELDS);
  const userCoach = coaches.find((c) => c.IsUserControlled);
  if (!userCoach) throw new Error('No user-controlled coach found in this save.');
  const userTeamId = userCoach.TeamIndex;

  const { records: teams } = await readAll(franchise, 'Team', TEAM_FIELDS);
  const userTeam = teams.find((t) => t.index === userTeamId);
  console.log(`  franchise team: ${userTeam?.DisplayName ?? userTeamId}`);

  console.log('  resolving conference membership...');
  const conferenceMap = await resolveConferenceMembership(franchise, tableCache);

  console.log('  reading season schedule...');
  const { records: seasonGames } = await readAll(franchise, 'SeasonGame', SEASON_GAME_FIELDS);

  console.log('  reading team stat cache...');
  const { records: teamStats } = await readAll(franchise, 'TeamStats', TEAM_STATS_FIELDS);

  console.log('  reading roster for franchise team only...');
  const { records: allPlayersLite } = await readAll(franchise, 'Player', PLAYER_FIELDS);
  const roster = allPlayersLite.filter((p) => p.TeamIndex === userTeamId);
  console.log(`    ${roster.length} players on roster`);

  console.log('  resolving roster game logs...');
  const rosterGameLogs = await buildRosterGameLogs(franchise, tableCache, roster);

  const snapshotId = `y${seasonInfo.CurrentYear}-wk${pad(seasonInfo.CurrentWeek)}`;
  const outBase = path.resolve(outDirArg ?? 'data/snapshots');
  const outDir = path.join(outBase, snapshotId);
  await mkdir(outDir, { recursive: true });

  await writeFile(path.join(outDir, 'Team.json'), JSON.stringify(teams), 'utf8');
  await writeFile(path.join(outDir, 'SeasonGame.json'), JSON.stringify(seasonGames), 'utf8');
  await writeFile(path.join(outDir, 'TeamStats.json'), JSON.stringify(teamStats), 'utf8');
  await writeFile(path.join(outDir, 'ConferenceMap.json'), JSON.stringify(conferenceMap), 'utf8');
  await writeFile(path.join(outDir, 'Roster.json'), JSON.stringify(roster), 'utf8');
  await writeFile(path.join(outDir, 'RosterGameLogs.json'), JSON.stringify(rosterGameLogs), 'utf8');

  const meta = {
    snapshotId,
    seasonYear: seasonInfo.CurrentYear,
    week: seasonInfo.CurrentWeek,
    weekType: seasonInfo.CurrentWeekType,
    stage: seasonInfo.CurrentStage,
    gameType: franchise.gameType,
    gameYear: franchise.gameYear,
    userTeamId,
    userTeamName: userTeam?.DisplayName ?? null,
    sourceFile: path.resolve(filePath),
    exportedAt: new Date().toISOString(),
  };
  await writeFile(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');

  console.log(`\nDone. Snapshot written to ${outDir}`);
  console.log('Run `npm run build` to compile this into webapp-ready JSON in data/site/.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
