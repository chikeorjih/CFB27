import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openFranchise, readAll, createTableCache, resolveRef, formatSnapshotId } from './lib/franchise.js';
import { dynastyIdForFile } from './lib/paths.js';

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
  'TEAM_BACKGROUNDCOLORR', 'TEAM_BACKGROUNDCOLORG', 'TEAM_BACKGROUNDCOLORB',
  'TEAM_BACKGROUNDCOLORR2', 'TEAM_BACKGROUNDCOLORG2', 'TEAM_BACKGROUNDCOLORB2',
  'TopClassRank', 'TopClassConferenceRank', 'CommittedPlayers', 'UserCharacter', 'Roster',
  // Narrative-context additions (storytelling instructions doc) - scheme
  // identity and "hostile environment" signal, both real per-team columns,
  // no extra resolution cost since Team is already read league-wide.
  'CurrentOffensiveScheme', 'CurrentDefensiveScheme', 'ToughestPlacesRank', 'ToughestPlacesScore',
  // The team's own direct pointer to its current head coach - see the
  // coachTenure() resolution below for why this is used instead of joining
  // Coach.TeamIndex.
  'HeadCoach',
];

const COACH_FIELDS = [
  'IsUserControlled', 'TeamIndex', 'FirstName', 'LastName',
  // Coaching-tenure narrative signal (structural-rebuild-vs-decay angle) -
  // scoped to just the user's coach + that week's opponent coach at use
  // time, but the table itself is small/cheap to read in full like Team is.
  'DominantArchetype', 'YearsCoaching', 'SeasonsWithTeam', 'CareerWinSeasons',
];

const SEASON_GAME_FIELDS = [
  'HomeTeam', 'AwayTeam', 'GameStatus', 'HasBeenPublished', 'SeasonWeek',
  'HomeScore', 'AwayScore',
  'HomeScoreQuarter1', 'HomeScoreQuarter2', 'HomeScoreQuarter3', 'HomeScoreQuarter4', 'HomeScoreOT',
  'AwayScoreQuarter1', 'AwayScoreQuarter2', 'AwayScoreQuarter3', 'AwayScoreQuarter4', 'AwayScoreOT',
  'HomeTeamStatCache', 'AwayTeamStatCache', 'GameDateMonth', 'GameDateDay', 'Attendance',
  // Weather narrative signal - real per-game conditions (already-played
  // games only; there's no separate "forecast" for the next unplayed one).
  'WindSpeed', 'PrecipitationChance', 'PrecipitationIntensity', 'Temperature', 'Weather',
  // No real kickoff-time field exists in this table (checked - there isn't
  // one). DayOfWeek is the closest real signal for day-vs-night lighting:
  // real college football's non-Saturday games are essentially always
  // night games, while Saturday spans every time slot and genuinely can't
  // be narrowed further from what's captured here.
  'DayOfWeek',
];

const TEAM_STATS_FIELDS = [
  'OFFREDZONES', 'OFFREDZONETDS', 'THIRDDOWNS', 'THIRDDOWNCONV', 'FOURTHDOWNS', 'FOURTHDOWNCONV',
  'POSSESSIONTIME', 'TAKEAWAYS', 'GIVEAWAYS', 'SACKS', 'SACKSALLOWED', 'TOTALYARDS', 'OFFYARDS',
  'OFFPASSYARDS', 'OFFRUSHYARDS', 'PENALTIES', 'PENALTYYARDS', 'RUSHATTEMPTS', 'PASSATTEMPTS',
];

const PLAYER_FIELDS = [
  'TeamIndex', 'FirstName', 'LastName', 'Position', 'OverallRating', 'GameStats',
  'TraitDevelopment', 'ProspectStarRating', 'SchoolYear', 'JerseyNum',
  'PLYR_HOME_STATE', 'PLYR_HOME_TOWN',
  // Depth-chart/injury/pipeline narrative signals, franchise roster only.
  // (There's a real DepthChart table and a real SchoolPipelineInfluence
  // table too, but neither has a field that cleanly joins back to a team
  // without guessing at an unverified indirection - skipped rather than
  // built on an unconfirmed table relationship. RedshirtStatus/
  // PLYR_ISCAPTAIN/SchoolYear plus OverallRating already cover most of the
  // "who's the starter vs. next man up" narrative value: the highest-rated
  // healthy player at a position is a reliable proxy for "starter" without
  // needing the literal depth chart ordering.)
  'RedshirtStatus', 'PLYR_ISCAPTAIN', 'InjuryRating', 'ToughnessRating', 'WasPreviouslyInjured',
  'AbsoluteTransferChance', 'AbsoluteGoProChance', 'HomePipeline',
];

// EA's internal scheme codes aren't display-ready - map the ones actually
// observed in a real save to readable names, with a same-string fallback
// for anything unmapped (new codes added in a future game update, etc.).
const OFFENSIVE_SCHEME_NAMES = {
  OFF_AIR_RAID: 'Air Raid',
  OFF_MULTIPLE_OFFENSE: 'Multiple',
  OFF_OPTION: 'Option',
  OFF_PISTOL: 'Pistol',
  OFF_POWER_SPREAD: 'Power Spread',
  OFF_PRO_STYLE: 'Pro Style',
  OFF_RUN_AND_SHOOT: 'Run and Shoot',
  OFF_SPREAD: 'Spread',
  OFF_SPREAD_OPTION: 'Spread Option',
  OFF_VEER_AND_SHOOT: 'Veer and Shoot',
};

const DEFENSIVE_SCHEME_NAMES = {
  DEF_BASE3_4: 'Base 3-4',
  DEF_BASE4_3: 'Base 4-3',
  DEF_3_2_6: '3-2-6',
  DEF_3_3_5: '3-3-5',
  DEF_3_3_5_TITE: '3-3-5 Tite',
  DEF_3_4_MULTIPLE: 'Multiple 3-4',
  DEF_4_2_5: '4-2-5',
  DEF_4_3_MULTIPLE: 'Multiple 4-3',
  DEF_MULTIPLE_DEFENSE: 'Multiple',
};

function schemeDisplayName(code, map) {
  if (!code) return null;
  return map[code] ?? code;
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

// Team.CommittedPlayers looked like the obvious source for this but is
// empty all season in practice - it only gets populated once a recruit is
// formally signed (converted to a real roster-eligible Player row), not at
// verbal commitment. Real in-season commitments instead live in the
// RecruitingBoard -> Recruit chain: RecruitingBoard[teamIndex].Recruits is
// a per-team array of Recruit refs (same team-index-as-row-number
// convention as CommittedPlayers/Roster), each Recruit has a RecruitStage
// ('HardCommitted'/'SoftCommitted' for real commits, 'Top10'/'Top5'/'Top3'/
// 'Battle' for uncommitted recruits still deciding) and a Player ref for
// the prospect's own details. Confirmed against a real save with 11 true
// commits sitting here while CommittedPlayers was all-null.
const COMMIT_STAGES = new Set(['HardCommitted', 'SoftCommitted']);

async function resolveCommits(tableCache, userTeam, recruitingBoards, recruitsByIndex, playersByIndex) {
  const board = recruitingBoards.find((b) => b.index === userTeam.index);
  if (!board?.RecruitsRef?.tableId) return [];
  const arrRow = await resolveRef(tableCache, board.RecruitsRef);
  if (!arrRow) return [];

  const commits = [];
  for (const ref of Object.values(arrRow)) {
    if (!ref || typeof ref !== 'object' || !ref.tableId) continue;
    const recruit = recruitsByIndex.get(ref.rowNumber);
    if (!recruit || !COMMIT_STAGES.has(recruit.RecruitStage)) continue;
    const player = recruit.PlayerRef ? playersByIndex.get(recruit.PlayerRef.rowNumber) : null;
    if (!player) continue;
    commits.push({
      playerId: player.index,
      name: `${player.FirstName} ${player.LastName}`,
      position: player.Position,
      stars: player.ProspectStarRating ?? null,
      homeState: player.PLYR_HOME_STATE ?? null,
      homeTown: player.PLYR_HOME_TOWN ?? null,
    });
  }
  return commits;
}

// Team.Roster (an array the team record itself maintains) is the reliable
// current-roster signal - Player.TeamIndex can be stale on individual player
// rows (observed: an entire 85-man group whose own TeamIndex field still
// pointed at a different team than the one that actually lists them on its
// Team.Roster). Same class of bug as the Coach.TeamIndex/Team.UserCharacter
// mismatch, just on player records instead of the coach record.
async function resolveRoster(tableCache, userTeam, playersByIndex) {
  if (!userTeam.RosterRef?.tableId) return [];
  const arrRow = await resolveRef(tableCache, userTeam.RosterRef);
  if (!arrRow) return [];

  const roster = [];
  for (const ref of Object.values(arrRow)) {
    if (!ref || typeof ref !== 'object' || !ref.tableId) continue;
    const player = playersByIndex.get(ref.rowNumber);
    if (player) roster.push(player);
  }
  return roster;
}

function findNextGame(seasonGames, teamsById, userTeamId) {
  const upcoming = seasonGames
    .filter((g) => {
      const isHome = g.HomeTeamRef?.rowNumber === userTeamId;
      const isAway = g.AwayTeamRef?.rowNumber === userTeamId;
      return (isHome || isAway) && g.GameStatus === 'Unplayed';
    })
    .sort((a, b) => (a.SeasonWeek ?? 0) - (b.SeasonWeek ?? 0));

  const next = upcoming[0];
  if (!next) return null;
  const isHome = next.HomeTeamRef.rowNumber === userTeamId;
  const opponentId = isHome ? next.AwayTeamRef.rowNumber : next.HomeTeamRef.rowNumber;
  const opponent = teamsById.get(opponentId);
  return { week: next.SeasonWeek, opponentId, opponentName: opponent?.DisplayName ?? null, isHome };
}

// Injury is a small, league-wide table (dozens of rows, not thousands) -
// cheap to read in full and filter down to the franchise roster in JS,
// rather than trying to join it at the query level.
function resolveInjuries(injuryRows, rosterIndices) {
  return injuryRows
    .filter((row) => row.PlayerRef?.tableId && rosterIndices.has(row.PlayerRef.rowNumber))
    .map((row) => ({
      playerId: row.PlayerRef.rowNumber,
      type: row.Type ?? null,
      severity: row.Severity ?? null,
      minDuration: row.MinDuration ?? null,
      maxDuration: row.MaxDuration ?? null,
    }));
}

// Rivalry is league-wide (every rivalry pair in the game, not just this
// save's teams that have played each other) - filtered down to only the
// franchise team's own rivalries.
function resolveRivalries(rivalryRows, userTeamId) {
  return rivalryRows
    .filter((row) => row.Team1Ref?.rowNumber === userTeamId || row.Team2Ref?.rowNumber === userTeamId)
    .map((row) => {
      const userIsTeam1 = row.Team1Ref.rowNumber === userTeamId;
      const opponentId = userIsTeam1 ? row.Team2Ref?.rowNumber ?? null : row.Team1Ref?.rowNumber ?? null;
      return {
        name: row.Name ?? null,
        opponentId,
        userWins: userIsTeam1 ? row.Team1Wins ?? null : row.Team2Wins ?? null,
        opponentWins: userIsTeam1 ? row.Team2Wins ?? null : row.Team1Wins ?? null,
        streakTeam: row.StreakTeam ?? null,
        streakLength: row.StreakLength ?? null,
        firstYearPlayed: row.FirstYearPlayed ?? null,
      };
    });
}

async function main() {
  const [filePath, outDirArg] = process.argv.slice(2);
  if (!filePath) {
    console.error('Usage: node src/snapshot.js "<path-to-save-file>" [outputDir]');
    process.exit(1);
  }

  const dynastyId = dynastyIdForFile(filePath);

  console.log(`Opening ${filePath} ...`);
  const franchise = await openFranchise(filePath);
  const tableCache = createTableCache(franchise);

  const { records: seasonInfoRecords } = await readAll(franchise, 'SeasonInfo');
  const seasonInfo = seasonInfoRecords[0];
  if (!seasonInfo) throw new Error('SeasonInfo table not found or empty - cannot determine current week.');

  console.log('  finding franchise-controlled team...');
  const { records: teams } = await readAll(franchise, 'Team', TEAM_FIELDS);
  const teamsById = new Map(teams.map((t) => [t.index, t]));

  // Coach is small/cheap league-wide (like Team), read in full up front
  // regardless of which team-detection path fires below, since it's also
  // needed afterward for the user coach's + next opponent's coach's tenure
  // fields - narrative context, not just the detection fallback.
  const { records: coaches } = await readAll(franchise, 'Coach', COACH_FIELDS);
  const coachesByIndex = new Map(coaches.map((c) => [c.index, c]));

  // Team.UserCharacter (which team's coach slot is explicitly tied to the
  // human profile) is the reliable signal. Coach.TeamIndex can go stale -
  // e.g. in one observed save, the user's coach record still pointed at a
  // team he'd apparently left, while the *team's own* UserCharacter field
  // correctly pointed back at his coach row from the new team's side.
  let userTeam = teams.find((t) => t.UserCharacterRef?.tableId);
  let userTeamId = userTeam?.index;

  if (userTeamId == null) {
    console.log('  no team has UserCharacter set - falling back to Coach.IsUserControlled...');
    const userCoach = coaches.find((c) => c.IsUserControlled);
    if (!userCoach) throw new Error('No user-controlled coach or team found in this save.');
    userTeamId = userCoach.TeamIndex;
    userTeam = teamsById.get(userTeamId);
  }

  console.log(`  franchise team: ${userTeam?.DisplayName ?? userTeamId}`);

  console.log('  resolving conference membership...');
  const conferenceMap = await resolveConferenceMembership(franchise, tableCache);

  console.log('  reading season schedule...');
  const { records: seasonGames } = await readAll(franchise, 'SeasonGame', SEASON_GAME_FIELDS);

  console.log('  reading team stat cache...');
  const { records: teamStats } = await readAll(franchise, 'TeamStats', TEAM_STATS_FIELDS);

  console.log('  reading roster for franchise team only...');
  const { records: allPlayersLite } = await readAll(franchise, 'Player', PLAYER_FIELDS);
  const playersByIndex = new Map(allPlayersLite.map((p) => [p.index, p]));
  const roster = userTeam ? await resolveRoster(tableCache, userTeam, playersByIndex) : [];
  console.log(`    ${roster.length} players on roster`);

  console.log('  resolving roster game logs...');
  const rosterGameLogs = await buildRosterGameLogs(franchise, tableCache, roster);

  console.log('  resolving recruiting class + next game (franchise team only)...');
  const { records: recruitingBoards } = await readAll(franchise, 'RecruitingBoard', ['Recruits']);
  const { records: allRecruits } = await readAll(franchise, 'Recruit', ['Player', 'RecruitStage']);
  const recruitsByIndex = new Map(allRecruits.map((r) => [r.index, r]));
  const commits = userTeam ? await resolveCommits(tableCache, userTeam, recruitingBoards, recruitsByIndex, playersByIndex) : [];
  const nextGame = findNextGame(seasonGames, teamsById, userTeamId);

  console.log('  reading narrative-context tables (injuries, rivalries, neutral sites)...');
  const { records: injuryRows } = await readAll(franchise, 'Injury');
  const rosterIndices = new Set(roster.map((p) => p.index));
  const injuries = resolveInjuries(injuryRows, rosterIndices);

  const { records: rivalryRows } = await readAll(franchise, 'Rivalry');
  const rivalries = resolveRivalries(rivalryRows, userTeamId);

  const { records: neutralStadiumRows } = await readAll(franchise, 'ScheduleNeutralStadium');

  // Resolved via the team's own HeadCoachRef, not by joining Coach.TeamIndex
  // - TeamIndex can go stale after a coaching change the same way
  // Coach.IsUserControlled can (see the UserCharacter comment above): in one
  // observed save, the actual head coach's own TeamIndex still pointed at a
  // team he'd left, while a different coach's stale TeamIndex pointed *at*
  // this team - a TeamIndex join can silently resolve to the wrong person
  // entirely. The team record's own reference to its coach doesn't have
  // that failure mode.
  function headCoachOf(team) {
    const rowNumber = team?.HeadCoachRef?.rowNumber;
    return rowNumber != null ? coachesByIndex.get(rowNumber) ?? null : null;
  }
  const userCoach = headCoachOf(userTeam);
  const opponentCoach = nextGame ? headCoachOf(teamsById.get(nextGame.opponentId)) : null;
  function coachTenure(coach) {
    if (!coach) return null;
    return {
      name: coach.FirstName && coach.LastName ? `${coach.FirstName} ${coach.LastName}` : null,
      archetype: coach.DominantArchetype ?? null,
      yearsCoaching: coach.YearsCoaching ?? null,
      seasonsWithTeam: coach.SeasonsWithTeam ?? null,
      careerWinSeasons: coach.CareerWinSeasons ?? null,
    };
  }

  const narrativeContext = {
    userTeamScheme: {
      offense: schemeDisplayName(userTeam?.CurrentOffensiveScheme, OFFENSIVE_SCHEME_NAMES),
      defense: schemeDisplayName(userTeam?.CurrentDefensiveScheme, DEFENSIVE_SCHEME_NAMES),
    },
    userCoach: coachTenure(userCoach),
    nextOpponentCoach: coachTenure(opponentCoach),
    injuries,
    rivalries,
  };

  const snapshotId = formatSnapshotId(dynastyId, seasonInfo.CurrentYear, seasonInfo.CurrentWeek);
  const outBase = path.resolve(outDirArg ?? 'data/snapshots');
  const outDir = path.join(outBase, snapshotId);
  await mkdir(outDir, { recursive: true });

  await writeFile(path.join(outDir, 'Team.json'), JSON.stringify(teams), 'utf8');
  await writeFile(path.join(outDir, 'SeasonGame.json'), JSON.stringify(seasonGames), 'utf8');
  await writeFile(path.join(outDir, 'TeamStats.json'), JSON.stringify(teamStats), 'utf8');
  await writeFile(path.join(outDir, 'ConferenceMap.json'), JSON.stringify(conferenceMap), 'utf8');
  await writeFile(path.join(outDir, 'Roster.json'), JSON.stringify(roster), 'utf8');
  await writeFile(path.join(outDir, 'RosterGameLogs.json'), JSON.stringify(rosterGameLogs), 'utf8');
  await writeFile(path.join(outDir, 'TeamReport.json'), JSON.stringify({ commits, nextGame }), 'utf8');
  await writeFile(path.join(outDir, 'ScheduleNeutralStadium.json'), JSON.stringify(neutralStadiumRows), 'utf8');
  // Everything the deterministic web-app pipeline doesn't need but the LLM
  // narrative-generation pass does - kept in one file so build.js's
  // existing per-file loading is unaffected by this addition.
  await writeFile(path.join(outDir, 'NarrativeContext.json'), JSON.stringify(narrativeContext), 'utf8');

  const meta = {
    snapshotId,
    dynastyId,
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
