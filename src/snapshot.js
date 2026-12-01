import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openFranchise, readAll, createTableCache, resolveRef, resolveRefArray, formatSnapshotId } from './lib/franchise.js';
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
  // Team.TeamIndex is a SEPARATE stable team-id field from this record's own
  // row number (Team.index, used everywhere else in this app as "teamId")
  // - confirmed against a real save: Missouri's index is 72 but its
  // TeamIndex is 54. ProspectTargetSchool.TeamId (OnE Recruiting battle
  // tracker) refers to THIS field, not Team.index - see
  // src/build/recruiting/board.js for the lookup this feeds.
  'TeamIndex',
  'CFPPoll_CurrentRank', 'CFPPoll_LastWeeksRank', 'CFPPoll_CurrentPoints',
  'CoachesPoll_CurrentRank', 'CoachesPoll_LastWeeksRank', 'CoachesPoll_CurrentPoints', 'CoachesPoll_FirstPlaceVotes',
  'MediaPoll_CurrentRank', 'MediaPoll_LastWeeksRank', 'MediaPoll_CurrentPoints', 'MediaPoll_FirstPlaceVotes',
  'ConfWin', 'ConfLoss', 'ConfTie', 'NonConfWin', 'NonConfLoss', 'NonConfTie',
  'SeasonWinLossStreak', 'PrestigeRank', 'PrestigeDisplay', 'TeamPrestige',
  'TEAM_RATINGOVR', 'TEAM_RATINGOFF', 'TEAM_RATINGDEF',
  'TEAM_BACKGROUNDCOLORR', 'TEAM_BACKGROUNDCOLORG', 'TEAM_BACKGROUNDCOLORB',
  'TEAM_BACKGROUNDCOLORR2', 'TEAM_BACKGROUNDCOLORG2', 'TEAM_BACKGROUNDCOLORB2',
  'TopClassRank', 'TopClassConferenceRank', 'CommittedPlayers', 'UserCharacter', 'Roster',
  // Program Points (OnE Recruiting Budget feature) - the user's own
  // program-management currency/budget, fully visible to them in-game.
  'ProgramPointBudget', 'RemainingProgramPoints', 'RolloverProgramPoints',
  'RecruitProgramPointsSpent', 'FacilitiesProgramPointsSpent', 'StaffProgramPointsSpent', 'NILProgramPointsSpent',
  // Program "grade" fields - map fairly directly onto a couple of the real
  // RecruitingDealbreaker enum values (BrandExposure, ConferencePrestige),
  // used to grade whether the program can satisfy those specific
  // dealbreakers. The other dealbreaker values (PlayingTime, CoachPrestige,
  // PlayingStyle, ProPotential, ProximityToHome) don't have an equally
  // direct, confirmed team-level field yet - deliberately not fabricating a
  // grade for those; they're surfaced as informational-only for now.
  'ProgramPointsBrandExposureGrade', 'ProgramPointsConferencePrestigeGrade',
  // Narrative-context additions (storytelling instructions doc) - scheme
  // identity and "hostile environment" signal, both real per-team columns,
  // no extra resolution cost since Team is already read league-wide.
  'CurrentOffensiveScheme', 'CurrentDefensiveScheme', 'ToughestPlacesRank', 'ToughestPlacesScore',
  // The team's own direct pointer to its current head coach - see the
  // coachTenure() resolution below for why this is used instead of joining
  // Coach.TeamIndex.
  'HeadCoach',
  // OnE Recruiting Prospects - the user's own program's recruiting-pipeline
  // standing (real, per-team array - see resolveSchoolPipeline below).
  'SchoolPipelineInfluenceList',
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
  // Recruiting-board signals (OnE Recruiting feature) - both real, populated
  // "what this recruit wants" fields the game already shows in its own
  // recruiting hub, not hidden grades. Deliberately NOT adding
  // OverallRating/TraitDevelopment/QualityModifier to any recruit-facing
  // field list - see the fog-of-war note on resolveRecruitingBoard() below
  // for why the safety boundary here is enforced on output, not input.
  'RecruitingDealbreaker', 'IdealRecruitingPitch',
];

// Recruit fields for the OnE Recruiting board. QualityModifier (real values:
// NORMAL/GEM/BUST) was previously excluded here as unconfirmed-visible
// bust-risk metadata - the user confirmed the real reveal condition is
// "100% scouted" (all 14 intel bits unlocked), which this app can check
// without decoding which bit maps to which attribute (same coarse-popcount
// approach IntelMeter already uses). Captured here but MUST stay gated by
// isFullyScouted() at the build layer (board.js/prospects.js) before ever
// reaching a written JSON file - never write the raw value unconditionally.
// CommitScore remains excluded (undocumented composite score, no confirmed
// reveal condition given for it).
const RECRUIT_FIELDS = [
  'Player', 'RecruitStage', 'Class', 'NationalRank', 'PositionRank', 'StateRank',
  'TotalScholarshipOffers', 'TopSchoolsList', 'QualityModifier',
];

const PROSPECT_TARGET_SCHOOL_FIELDS = ['TeamId', 'TeamInfluence'];

const SCHOOL_PIPELINE_FIELDS = ['Pipeline', 'InfluenceLevel', 'InfluenceValue'];

// UserRecruitTarget - the human-controlled team's own recruiting board.
// Every field here is something the game's own recruiting hub already shows
// the user about their own board (hours spent, offers made, action
// checklist) - none of it is hidden opponent/prospect information.
const USER_RECRUIT_TARGET_FIELDS = [
  'Recruit', 'ProspectHoursSpentCurrent', 'ProspectInfluenceDelta',
  'ProspectInfluenceTotal', 'ProspectInfluenceTotalLastWeek', 'NILExpectation', 'OriginalNILExpectation',
  'CurrentNILOffer', 'ScholarshipStatus', 'CurrentScholarshipBonus', 'IsFavorite',
  'ContactFriendsAndFamily', 'ContactHighSchoolCoaches', 'SearchSocialMedia', 'VisitRecruitsSchool', 'SendTheHouse',
  'CommittedWeekNumber', 'SwayPitch', 'UnlockedIntelBitfield',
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
// verbal commitment.
//
// Two earlier approaches were tried and both turned out wrong, in different
// ways, when checked against a real save:
// 1. RecruitingBoard[team].RecruitsRef -> Recruit directly (treating the
//    ref's raw rowNumber as a Recruit index). Those refs actually point at
//    RecruitTarget rows (a different table, tableId 4302 vs Recruit's
//    4281), so this silently matched the wrong recruit by row-number
//    coincidence - e.g. RecruitTarget row 1742 read as Recruit row 1742
//    ("Top3", uncommitted) when it should have followed RecruitTarget
//    row 1742's own Recruit field to the real match, Recruit row 9
//    ("HardCommitted").
// 2. RecruitingBoard[team].RecruitsRef -> RecruitTarget -> (its real
//    Recruit field) -> Recruit, joined correctly this time. This produced a
//    real, correctly-joined commit list - but a DIFFERENT list than
//    UserRecruitTarget's (the human team's own board, used everywhere else
//    in OnE Recruiting) shows as committed for the same team in the same
//    week. RecruitingBoard.RecruitsRef is the same generic per-team
//    tracking mechanism every AI school also has one of; for the human
//    team specifically its membership does not match UserRecruitTarget's
//    (confirmed: real, different names in each, not a subset either way).
//
// Rather than trust either raw table read as "the" commit list, this now
// derives commits from resolveRecruitingBoard()'s already-built targets
// (below) - the same UserRecruitTarget-sourced data every other OnE
// Recruiting feature (including the Board tab) already treats as
// authoritative for this team's own board. This guarantees the OnE News
// commit list and the Board tab's Committed Players section can never
// disagree, by construction, not by hoping two different real tables stay
// in sync.
const COMMIT_STAGES = new Set(['HardCommitted', 'SoftCommitted']);

function deriveCommitsFromBoard(recruitingBoardDetail) {
  return recruitingBoardDetail.targets
    .filter((t) => COMMIT_STAGES.has(t.stage))
    .map((t) => ({
      recruitId: t.recruitId,
      playerId: t.playerId,
      name: t.name,
      position: t.position,
      stars: t.stars,
      homeState: t.homeState,
      homeTown: t.homeTown,
      stage: t.stage,
      currentNilOffer: t.currentNilOffer,
      committedWeekNumber: t.committedWeekNumber,
      unlockedIntelBits: t.unlockedIntelBits,
      // Raw - MUST be gated by isFullyScouted() in build.js before ever
      // reaching a written JSON file. Same discipline as board.js/prospects.js.
      qualityModifier: t.qualityModifier,
    }));
}

// UserRecruitTarget (distinct from the generic per-team RecruitTarget table
// every AI school also has one of) is already scoped to just the
// human-controlled team's own board - confirmed against a real save (15
// rows, matching a real active target list) rather than assumed, so no
// extra RecruitingBoard-membership join is needed here.
//
// FOG OF WAR: the obvious approach - a narrower Player field list for
// recruit lookups - does NOT work with this save-reading library. Empirically
// confirmed: `table.readRecords(fields)` accumulates decoded fields on the
// shared table object across every call in the same process, so a later,
// narrower request still returns fields a wider EARLIER call (like the
// roster-wide PLAYER_FIELDS read above, which includes OverallRating/
// TraitDevelopment) already decoded. The safety boundary here is therefore
// enforced on OUTPUT: hand-pick exactly the fields below from
// `player`/`recruit`, never spread or pass either record through
// unmodified. OverallRating and TraitDevelopment must never appear here,
// full stop. QualityModifier (GEM/NORMAL/BUST) IS captured, raw, below -
// but only because its real reveal condition (100% scouted) was confirmed
// and it's gated into revealedQuality at the build layer before ever
// reaching a written JSON file - see isFullyScouted() in src/lib/intel.js.
async function resolveRecruitingBoard(franchise, tableCache, userTeam, recruitingBoards, recruitsByIndex, playersByIndex) {
  const board = recruitingBoards.find((b) => b.index === userTeam.index);
  const hours = board
    ? {
        processed: board.RecruitingHoursProcessed ?? null,
        total: board.RecruitingHoursTotal ?? null,
        assigned: board.RecruitingHoursAssigned ?? null,
      }
    : null;

  const { records: userTargets } = await readAll(franchise, 'UserRecruitTarget', USER_RECRUIT_TARGET_FIELDS);
  const targets = [];
  for (const target of userTargets) {
    const recruit = target.RecruitRef ? recruitsByIndex.get(target.RecruitRef.rowNumber) : null;
    if (!recruit) continue;
    const player = recruit.PlayerRef ? playersByIndex.get(recruit.PlayerRef.rowNumber) : null;
    if (!player) continue;

    const rivalSchools = await resolveRefArray(tableCache, recruit.TopSchoolsListRef, PROSPECT_TARGET_SCHOOL_FIELDS);

    targets.push({
      recruitId: recruit.index,
      playerId: player.index,
      name: `${player.FirstName} ${player.LastName}`,
      position: player.Position,
      stars: player.ProspectStarRating ?? null,
      schoolYear: player.SchoolYear ?? null,
      homeState: player.PLYR_HOME_STATE ?? null,
      homeTown: player.PLYR_HOME_TOWN ?? null,
      dealbreaker: player.RecruitingDealbreaker ?? null,
      idealPitch: player.IdealRecruitingPitch ?? null,
      stage: recruit.RecruitStage ?? null,
      class: recruit.Class ?? null,
      nationalRank: recruit.NationalRank ?? null,
      positionRank: recruit.PositionRank ?? null,
      stateRank: recruit.StateRank ?? null,
      totalScholarshipOffers: recruit.TotalScholarshipOffers ?? null,
      hoursSpentCurrent: target.ProspectHoursSpentCurrent ?? null,
      influenceDelta: target.ProspectInfluenceDelta ?? null,
      influenceTotal: target.ProspectInfluenceTotal ?? null,
      influenceTotalLastWeek: target.ProspectInfluenceTotalLastWeek ?? null,
      nilExpectation: target.NILExpectation ?? null,
      originalNilExpectation: target.OriginalNILExpectation ?? null,
      currentNilOffer: target.CurrentNILOffer ?? null,
      scholarshipStatus: target.ScholarshipStatus ?? null,
      currentScholarshipBonus: target.CurrentScholarshipBonus ?? null,
      isFavorite: target.IsFavorite ?? false,
      actions: {
        contactFriendsAndFamily: target.ContactFriendsAndFamily ?? false,
        contactHighSchoolCoaches: target.ContactHighSchoolCoaches ?? false,
        searchSocialMedia: target.SearchSocialMedia ?? false,
        visitRecruitsSchool: target.VisitRecruitsSchool ?? false,
        sendTheHouse: target.SendTheHouse ?? false,
      },
      committedWeekNumber: target.CommittedWeekNumber ?? null,
      swayPitch: target.SwayPitch ?? null,
      unlockedIntelBits: target.UnlockedIntelBitfield ?? 0,
      // Raw - MUST be gated by isFullyScouted(unlockedIntelBits) in board.js
      // before ever reaching a written JSON file. See RECRUIT_FIELDS comment.
      qualityModifier: recruit.QualityModifier ?? null,
      rivalSchools: rivalSchools.map((s) => ({ teamId: s.TeamId ?? null, influence: s.TeamInfluence ?? null })),
    });
  }

  return { hours, targets };
}

// Full national prospect pool (OnE Recruiting - "Prospects" tab), not just
// the user's own board. Confirmed against a real save: 4101 total Recruit
// rows (3760 HighSchool + ~340 JUCO, spread Top10 through HardCommitted) -
// several orders of magnitude more than the user's own ~15-34 active
// targets, so build.js/the web layer are responsible for sorting/paging
// this, not this function. Same fog-of-war output discipline as
// resolveRecruitingBoard() above: hand-picked safe fields only, no
// OverallRating/TraitDevelopment/QualityModifier. Excludes the single
// 'Invalid'-stage row observed in testing (an uninitialized sentinel, not a
// real prospect).
//
// Also resolves each recruit's TopSchoolsListRef -> ProspectTargetSchool[]
// (same rival-interest data the board's battle tracker already uses for the
// user's own ~34 targets), one extra resolveRefArray call per recruit -
// acceptable here since this whole function only runs once per snapshot
// capture, not on every page load.
//
// Player.HomePipeline (already in PLAYER_FIELDS) is a real, populated
// recruiting-region code - confirmed against a real save (e.g.
// "SouthFlorida", "MetroAtlanta", "PacificNorthwest") - richer than the raw
// home state, and the same "what this recruit's world looks like" category
// of real, pre-scouting-visible info as homeState/homeTown. 'Invalid' is the
// same uninitialized-sentinel convention as RecruitStage above.
async function resolveAllProspects(tableCache, allRecruits, playersByIndex) {
  const prospects = [];
  for (const recruit of allRecruits) {
    if (!recruit.RecruitStage || recruit.RecruitStage === 'Invalid') continue;
    const player = recruit.PlayerRef ? playersByIndex.get(recruit.PlayerRef.rowNumber) : null;
    if (!player) continue;
    const rivalSchools = await resolveRefArray(tableCache, recruit.TopSchoolsListRef, PROSPECT_TARGET_SCHOOL_FIELDS);
    prospects.push({
      recruitId: recruit.index,
      playerId: player.index,
      name: `${player.FirstName} ${player.LastName}`,
      position: player.Position,
      stars: player.ProspectStarRating ?? null,
      homeState: player.PLYR_HOME_STATE ?? null,
      homeTown: player.PLYR_HOME_TOWN ?? null,
      homePipeline: player.HomePipeline && player.HomePipeline !== 'Invalid' ? player.HomePipeline : null,
      stage: recruit.RecruitStage,
      class: recruit.Class ?? null,
      nationalRank: recruit.NationalRank ?? null,
      positionRank: recruit.PositionRank ?? null,
      stateRank: recruit.StateRank ?? null,
      totalScholarshipOffers: recruit.TotalScholarshipOffers ?? null,
      rivalSchools: rivalSchools.map((s) => ({ teamId: s.TeamId ?? null, influence: s.TeamInfluence ?? null })),
      // Real, populated, and safe pre-scouting info the game already shows
      // for any prospect - "what they want," not a graded hidden attribute.
      // Same fields/reasoning as resolveRecruitingBoard() above.
      dealbreaker: player.RecruitingDealbreaker ?? null,
      idealPitch: player.IdealRecruitingPitch ?? null,
      // Raw - MUST be gated by isFullyScouted() in prospects.js before ever
      // reaching a written JSON file. See RECRUIT_FIELDS comment above.
      qualityModifier: recruit.QualityModifier ?? null,
    });
  }
  return prospects;
}

// OnE Recruiting Prospects - the user's own program's recruiting-pipeline
// standing. Previously flagged as skipped ("neither has a field that
// cleanly joins back to a team without guessing at an unverified
// indirection" - see the PLAYER_FIELDS comment above): re-investigated for
// this feature and Team.SchoolPipelineInfluenceListRef IS a real, confirmed
// per-team join (not shared/global) - Missouri and Alabama resolve to
// different lists via the same ref field. Each team's list is short
// (Missouri: 11 rows in testing) and already sorted strongest-first by
// InfluenceValue - the pipelines a program has NO real presence in simply
// don't appear as a row at all, rather than appearing with a zero.
async function resolveSchoolPipeline(tableCache, userTeam) {
  if (!userTeam?.SchoolPipelineInfluenceListRef?.tableId) return [];
  const rows = await resolveRefArray(tableCache, userTeam.SchoolPipelineInfluenceListRef, SCHOOL_PIPELINE_FIELDS);
  return rows
    .map((r) => ({ pipeline: r.Pipeline ?? null, influenceLevel: r.InfluenceLevel ?? null, influenceValue: r.InfluenceValue ?? 0 }))
    .sort((a, b) => b.influenceValue - a.influenceValue);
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
  const { records: recruitingBoards } = await readAll(franchise, 'RecruitingBoard', [
    'Recruits', 'RecruitingHoursProcessed', 'RecruitingHoursTotal', 'RecruitingHoursAssigned',
  ]);
  // RECRUIT_FIELDS is a superset of what resolveRecruitingBoard itself needs
  // (Player/RecruitStage), so one wide read covers both call sites - same
  // "read once, reuse the map" shape as playersByIndex/roster above.
  const { records: allRecruits } = await readAll(franchise, 'Recruit', RECRUIT_FIELDS);
  const recruitsByIndex = new Map(allRecruits.map((r) => [r.index, r]));
  const nextGame = findNextGame(seasonGames, teamsById, userTeamId);

  console.log('  resolving recruiting board (OnE Recruiting - hours/NIL/battle tracker)...');
  const recruitingBoardDetail = userTeam
    ? await resolveRecruitingBoard(franchise, tableCache, userTeam, recruitingBoards, recruitsByIndex, playersByIndex)
    : { hours: null, targets: [] };
  console.log(`    ${recruitingBoardDetail.targets.length} active recruiting targets`);
  const commits = deriveCommitsFromBoard(recruitingBoardDetail);

  console.log('  resolving full national prospect pool (OnE Recruiting - Prospects)...');
  const allProspects = await resolveAllProspects(tableCache, allRecruits, playersByIndex);
  console.log(`    ${allProspects.length} prospects nationally`);

  console.log('  resolving school pipeline standing (OnE Recruiting - Prospects)...');
  const schoolPipeline = await resolveSchoolPipeline(tableCache, userTeam);
  console.log(`    ${schoolPipeline.length} pipelines with real standing`);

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
  await writeFile(path.join(outDir, 'RecruitingBoardDetail.json'), JSON.stringify(recruitingBoardDetail), 'utf8');
  await writeFile(path.join(outDir, 'AllProspects.json'), JSON.stringify(allProspects), 'utf8');
  await writeFile(path.join(outDir, 'SchoolPipeline.json'), JSON.stringify(schoolPipeline), 'utf8');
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
