import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { buildPunditTakes } from './build/pundits.js';
import { buildRecapShow } from './build/recapShow.js';
import { buildGamedayPreview, buildBigGameOfTheWeek, buildPreviewScript, buildMatchupPicks } from './build/gamedayPreview.js';
import { buildNationalStories } from './build/nationalStories.js';
import { buildTeamReportArticle } from './build/teamReportArticle.js';
import { buildPostgameArticles } from './build/postgameArticles.js';
import { buildSeasonContext } from './build/seasonPhase.js';
import { buildPowerRankings } from './build/powerRankings.js';
import { buildFreshmanImpact } from './build/freshmanImpact.js';
import { buildProgressionAudit } from './build/progressionAudit.js';
import { buildSelfScout } from './build/selfScout.js';
import { buildTacticalPreview } from './build/tacticalPreview.js';
import { buildPlayoffBracket } from './build/playoffBracket.js';
import { buildResumeAudit } from './build/resumeAudit.js';
import { buildMatchupTaleOfTheTape } from './build/matchupTaleOfTheTape.js';
import { buildRecruitingBoard } from './build/recruiting/board.js';
import { buildRecruitingBudget } from './build/recruiting/budget.js';
import { buildRecruitingRosterPlan } from './build/recruiting/rosterPlan.js';
import { buildRecruitingDepthChart } from './build/recruiting/depthChart.js';
import { buildRecruitingProspects } from './build/recruiting/prospects.js';
import { starRatingToNumber } from './lib/starRating.js';
import { isFullyScouted } from './lib/intel.js';

// Compiles the latest snapshot in the archive (data/snapshots/) into the
// three JSON documents the webapp needs: top25.json, team-spotlight.json,
// and player-spotlight.json - all centered on the franchise-controlled team
// recorded in that snapshot's meta.json. Safe to re-run any time; always
// rebuilds from the archive rather than mutating prior output.
//
// Usage: node src/build.js [--snapshots data/snapshots] [--out data/site]

// Accepts both --flag=value and --flag value.
function parseArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq !== -1) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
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
  metas.sort((a, b) => (a.dynastyId ?? '').localeCompare(b.dynastyId ?? '') || a.seasonYear - b.seasonYear || a.week - b.week);
  return metas;
}

async function loadJson(dir, name) {
  return JSON.parse(await readFile(path.join(dir, `${name}.json`), 'utf8'));
}

async function writeJson(filePath, data) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// This build always regenerates every JSON file from the archive - true
// and safe for every file except the three narrative artifacts, which
// generateNarratives.js may have already replaced with real LLM output
// (tracked in .narrative-meta.json). Without this check, running `npm run
// build` again after generating narratives would silently clobber that
// real content back to the free template version while the sidecar kept
// claiming it was still LLM-generated - a real bug caught by hand-testing
// the two scripts back to back, not a hypothetical.
async function loadNarrativeMeta(weekOutDir) {
  try {
    return JSON.parse(await readFile(path.join(weekOutDir, '.narrative-meta.json'), 'utf8'));
  } catch {
    return {};
  }
}

async function writeJsonUnlessLlmGenerated(weekOutDir, name, artifactKey, narrativeMeta, data) {
  if (narrativeMeta[artifactKey]?.source === 'llm') {
    console.log(`    ${name}.json already LLM-generated, preserving it`);
    return;
  }
  await writeJson(path.join(weekOutDir, `${name}.json`), data);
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

function toHex(r, g, b) {
  if (r == null || g == null || b == null) return null;
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

// EA's generic FCS placeholder opponents ("FCS Midwest", "FCS East", ...)
// carry whatever arbitrary background color the save happens to assign -
// forced to a fixed blue instead so they're visually consistent across
// every FCS opponent (see web/components/TeamBadge.tsx for the matching
// fixed fcs.png badge used for these same teams).
const FCS_PRIMARY_COLOR = '#2563eb';
const isFcsPlaceholder = (displayName) => /^fcs/i.test(displayName ?? '');

function summarizeTeam(team, conferenceByTeamId, userTeamId) {
  if (!team) return null;
  return {
    id: team.index,
    name: {
      display: team.DisplayName,
      short: team.ShortName,
      nickname: team.NickName,
    },
    colors: {
      primary: isFcsPlaceholder(team.DisplayName) ? FCS_PRIMARY_COLOR : toHex(team.TEAM_BACKGROUNDCOLORR, team.TEAM_BACKGROUNDCOLORG, team.TEAM_BACKGROUNDCOLORB),
      secondary: toHex(team.TEAM_BACKGROUNDCOLORR2, team.TEAM_BACKGROUNDCOLORG2, team.TEAM_BACKGROUNDCOLORB2),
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

const POLL_RANK_FIELDS = {
  cfp: { rank: 'CFPPoll_CurrentRank', lastWeek: 'CFPPoll_LastWeeksRank' },
  coaches: { rank: 'CoachesPoll_CurrentRank', lastWeek: 'CoachesPoll_LastWeeksRank' },
  media: { rank: 'MediaPoll_CurrentRank', lastWeek: 'MediaPoll_LastWeeksRank' },
};

function buildPollList(teams, conferenceByTeamId, userTeamId, pollKey) {
  const { rank: rankField, lastWeek: lastWeekField } = POLL_RANK_FIELDS[pollKey];
  const ranked = teams.filter((t) => isRealRank(t[rankField])).sort((a, b) => a[rankField] - b[rankField]).slice(0, 25);
  return ranked.map((team) => {
    const lastWeek = isRealRank(team[lastWeekField]) ? team[lastWeekField] : null;
    const rank = team[rankField];
    return { rank, movement: lastWeek ? lastWeek - rank : null, team: summarizeTeam(team, conferenceByTeamId, userTeamId) };
  });
}

function buildTop25(teams, conferenceByTeamId, userTeamId) {
  const pollKey = choosePoll(teams);
  return { poll: pollKey, teams: buildPollList(teams, conferenceByTeamId, userTeamId, pollKey) };
}

// Unlike buildTop25 (a single "best available" poll for widgets that only
// have room for one board), the Polls page shows the two human-voted polls
// side by side regardless of which one CFP availability would otherwise
// prefer - CFP rankings aren't a full separate ballot voters fill out, so
// there's no third board to add here.
function buildPolls(teams, conferenceByTeamId, userTeamId) {
  return {
    coaches: buildPollList(teams, conferenceByTeamId, userTeamId, 'coaches'),
    media: buildPollList(teams, conferenceByTeamId, userTeamId, 'media'),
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
    passingYards: s.OFFPASSYARDS ?? null,
    rushingYards: s.OFFRUSHYARDS ?? null,
    rushAttempts: s.RUSHATTEMPTS ?? null,
    passAttempts: s.PASSATTEMPTS ?? null,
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

// The most recent week with any published, completed game anywhere in the
// league - independent of the user's own team. Used to source "what
// happened around the country" content (Helmet Stickers, the pundits/
// recap-show bye-week branches) on the user's own bye week, when the
// current calendar week (meta.week) has nothing published yet for anyone -
// the whole league advances in lockstep and the upcoming week's games
// simply haven't been simmed yet at the point a bye-week snapshot is taken.
function latestPublishedLeagueWeek(seasonGames) {
  const weeks = seasonGames.filter((g) => g.HasBeenPublished && g.GameStatus && g.GameStatus !== 'Unplayed').map((g) => g.SeasonWeek ?? 0);
  return weeks.length > 0 ? Math.max(...weeks) : null;
}

function buildTeamSpotlight(snap, teamsById, conferenceByTeamId, phase, isByeWeek) {
  const userTeam = teamsById.get(snap.meta.userTeamId);
  const teamSummary = summarizeTeam(userTeam, conferenceByTeamId, snap.meta.userTeamId);

  if (isByeWeek) {
    return {
      snapshotId: snap.meta.snapshotId,
      team: teamSummary,
      week: null,
      game: null,
      note: `Bye week - ${teamSummary.name.display} is off. Check back next week for the next matchup.`,
    };
  }

  const game = findLatestPublishedGame(snap.SeasonGame, snap.meta.userTeamId);

  if (!game) {
    // Preseason gets its own note (there's no "recap" to speak of yet, just
    // anticipation) rather than the generic no-game-yet fallback, which
    // otherwise reads the same whether it's August or an early-season week
    // whose one game hasn't been published yet.
    const note =
      phase === 'preseason'
        ? `Preseason - ${teamSummary.name.display}'s schedule opens soon. Check back once Week 1 kicks off.`
        : 'No published games yet this season.';
    return { snapshotId: snap.meta.snapshotId, team: teamSummary, week: null, game: null, note };
  }

  const isHome = game.HomeTeamRef.rowNumber === snap.meta.userTeamId;
  const opponentId = isHome ? game.AwayTeamRef.rowNumber : game.HomeTeamRef.rowNumber;
  const opponent = teamsById.get(opponentId);
  // Current-state summary (colors/record/short name) for the matchup banner
  // - additive alongside the plain `name` string every existing consumer
  // already reads, not a replacement for it.
  const opponentSummary = summarizeTeam(opponent, conferenceByTeamId, snap.meta.userTeamId);
  const ourStatsRef = isHome ? game.HomeTeamStatCacheRef : game.AwayTeamStatCacheRef;
  const oppStatsRef = isHome ? game.AwayTeamStatCacheRef : game.HomeTeamStatCacheRef;
  const ourStats = ourStatsRef ? snap.teamStatsById.get(ourStatsRef.rowNumber) : null;
  const oppStats = oppStatsRef ? snap.teamStatsById.get(oppStatsRef.rowNumber) : null;
  const ourScore = isHome ? game.HomeScore : game.AwayScore;
  const oppScore = isHome ? game.AwayScore : game.HomeScore;
  const margin = ourScore - oppScore;
  const result = ourScore > oppScore ? 'W' : ourScore < oppScore ? 'L' : 'T';
  const efficiency = computeEfficiency(ourStats);
  const opponentEfficiency = computeEfficiency(oppStats);

  return {
    snapshotId: snap.meta.snapshotId,
    team: teamSummary,
    week: game.SeasonWeek,
    game: {
      opponent: {
        id: opponentId,
        name: opponent?.DisplayName ?? null,
        short: opponentSummary?.name.short ?? null,
        colors: opponentSummary?.colors ?? { primary: null, secondary: null },
        record: opponentSummary?.record ?? null,
      },
      isHome,
      result,
      score: { us: ourScore, opponent: oppScore, margin },
      date: { month: game.GameDateMonth, day: game.GameDateDay, dayOfWeek: game.DayOfWeek ?? null },
      attendance: game.Attendance ?? null,
      quarterFlow: quarterFlow(game, isHome),
      efficiency,
      opponentEfficiency,
      threePointTakeaway: threePointTakeaway(efficiency, teamSummary, result, margin),
    },
  };
}

function base(p) {
  return { playerId: p.playerId, name: p.name, position: p.position };
}

// Every category table on the box score's back face is derived from the
// same weekly performers list the player spotlight already computes - no
// separate parse needed, just a different slice/sort per stat category,
// with the specific numeric fields that category's table needs as columns.
function buildPlayerBoxScore(performers) {
  const offense = performers.filter((p) => p.statType === 'GameOffensiveStats');
  const defense = performers.filter((p) => p.statType === 'GameDefensiveStats');
  const oline = performers.filter((p) => p.statType === 'GameOLineStats');
  const kicking = performers.filter((p) => p.statType === 'GameKickingStats');

  const passing = offense
    .filter((p) => (p.stats.PASSATTEMPTS ?? 0) > 0)
    .sort((a, b) => (b.stats.PASSYARDS ?? 0) - (a.stats.PASSYARDS ?? 0))
    .slice(0, 2)
    .map((p) => ({
      ...base(p),
      comp: p.stats.PASSCOMPLETED ?? 0,
      att: p.stats.PASSATTEMPTS ?? 0,
      yards: p.stats.PASSYARDS ?? 0,
      tds: p.stats.PASSTDS ?? 0,
      ints: p.stats.PASSINTS ?? 0,
      longest: p.stats.PASSLONGEST ?? 0,
    }));

  const rushing = offense
    .filter((p) => (p.stats.RUSHATTEMPTS ?? 0) > 0)
    .sort((a, b) => (b.stats.RUSHYARDS ?? 0) - (a.stats.RUSHYARDS ?? 0))
    .slice(0, 4)
    .map((p) => ({ ...base(p), carries: p.stats.RUSHATTEMPTS ?? 0, yards: p.stats.RUSHYARDS ?? 0, tds: p.stats.RUSHTDS ?? 0, longest: p.stats.RUSHLONGEST ?? 0 }));

  const receiving = offense
    .filter((p) => (p.stats.RECEIVECATCHES ?? 0) > 0)
    .sort((a, b) => (b.stats.RECEIVEYARDS ?? 0) - (a.stats.RECEIVEYARDS ?? 0))
    .slice(0, 4)
    .map((p) => ({ ...base(p), catches: p.stats.RECEIVECATCHES ?? 0, yards: p.stats.RECEIVEYARDS ?? 0, tds: p.stats.RECEIVETDS ?? 0, longest: p.stats.RECEIVELONGEST ?? 0 }));

  const turnovers = defense
    .filter((p) => (p.stats.DSECINTS ?? 0) > 0 || (p.stats.DLINEFUMBLERECOVERIES ?? 0) > 0)
    .sort((a, b) => (b.stats.DSECINTS ?? 0) + (b.stats.DLINEFUMBLERECOVERIES ?? 0) - ((a.stats.DSECINTS ?? 0) + (a.stats.DLINEFUMBLERECOVERIES ?? 0)))
    .slice(0, 4)
    .map((p) => ({ ...base(p), ints: p.stats.DSECINTS ?? 0, intYards: p.stats.DSECINTRETURNYARDS ?? 0, fumbleRec: p.stats.DLINEFUMBLERECOVERIES ?? 0 }));

  const defenseTop = defense
    .filter((p) => (p.stats.DEFTACKLES ?? 0) + (p.stats.ASSDEFTACKLES ?? 0) > 0)
    .sort((a, b) => (b.stats.DEFTACKLES ?? 0) + (b.stats.ASSDEFTACKLES ?? 0) - ((a.stats.DEFTACKLES ?? 0) + (a.stats.ASSDEFTACKLES ?? 0)))
    .slice(0, 4)
    .map((p) => ({
      ...base(p),
      tackles: (p.stats.DEFTACKLES ?? 0) + (p.stats.ASSDEFTACKLES ?? 0),
      tfl: p.stats.DEFTACKLESFORLOSS ?? 0,
      sacks: (p.stats.DLINESACKS ?? 0) + (p.stats.DLINEHALFSACK ?? 0) * 0.5,
    }));

  const trenches = oline
    .filter((p) => (p.stats.OLINEPANCAKES ?? 0) > 0)
    .sort((a, b) => (b.stats.OLINEPANCAKES ?? 0) - (a.stats.OLINEPANCAKES ?? 0))
    .slice(0, 3)
    .map((p) => ({ ...base(p), pancakes: p.stats.OLINEPANCAKES ?? 0, sacksAllowed: p.stats.OLINESACKSALLOWED ?? 0 }));

  const specialTeams = kicking
    .filter((p) => (p.stats.KICKFGATTEMPTS ?? 0) > 0 || (p.stats.PUNTATTEMPTS ?? 0) > 0)
    .sort((a, b) => (b.stats.KICKFGATTEMPTS ?? 0) + (b.stats.PUNTATTEMPTS ?? 0) - ((a.stats.KICKFGATTEMPTS ?? 0) + (a.stats.PUNTATTEMPTS ?? 0)))
    .slice(0, 2)
    .map((p) => ({
      ...base(p),
      fgMade: p.stats.KICKFGMADE ?? 0,
      fgAttempts: p.stats.KICKFGATTEMPTS ?? 0,
      fgLongest: p.stats.KICKFGLONGEST ?? 0,
      puntAttempts: p.stats.PUNTATTEMPTS ?? 0,
      puntNetYards: p.stats.PUNTNETYARDS ?? 0,
    }));

  return { passing, rushing, receiving, turnovers, defense: defenseTop, trenches, specialTeams };
}

// Every published game league-wide for a given week, winner/loser resolved
// with full team summaries and efficiency stats on both sides. This is what
// lets the Helmet Stickers feature pick standout teams from across the
// country instead of only the user's own franchise team - the parser
// already reads Team/SeasonGame/TeamStats for the whole league (see
// snapshot.js), it's just never been surfaced outside the user's own game
// until now.
function buildWeeklyGameResults(snap, teamsById, conferenceByTeamId, week) {
  if (week == null) return [];
  const results = [];
  for (const g of snap.SeasonGame) {
    if (g.SeasonWeek !== week || !g.GameStatus || g.GameStatus === 'Unplayed' || !g.HasBeenPublished) continue;
    if (g.HomeScore == null || g.AwayScore == null || g.HomeScore === g.AwayScore) continue; // no ties to crown

    const home = teamsById.get(g.HomeTeamRef?.rowNumber);
    const away = teamsById.get(g.AwayTeamRef?.rowNumber);
    if (!home || !away) continue;

    const homeSummary = summarizeTeam(home, conferenceByTeamId, snap.meta.userTeamId);
    const awaySummary = summarizeTeam(away, conferenceByTeamId, snap.meta.userTeamId);
    const homeStats = g.HomeTeamStatCacheRef ? snap.teamStatsById.get(g.HomeTeamStatCacheRef.rowNumber) : null;
    const awayStats = g.AwayTeamStatCacheRef ? snap.teamStatsById.get(g.AwayTeamStatCacheRef.rowNumber) : null;
    const homeWon = g.HomeScore > g.AwayScore;

    results.push({
      winner: homeWon ? homeSummary : awaySummary,
      loser: homeWon ? awaySummary : homeSummary,
      winnerScore: homeWon ? g.HomeScore : g.AwayScore,
      loserScore: homeWon ? g.AwayScore : g.HomeScore,
      margin: Math.abs(g.HomeScore - g.AwayScore),
      winnerEfficiency: computeEfficiency(homeWon ? homeStats : awayStats),
      loserEfficiency: computeEfficiency(homeWon ? awayStats : homeStats),
    });
  }
  return results;
}

// The subset of this week's games that involve at least one Top 25 team,
// for the scrolling score ticker on the Gameday page - reuses the same
// league-wide weeklyGames list the Helmet Stickers feature draws from, just
// filtered/annotated with each side's rank (null if that side isn't ranked).
// Sorted by the better-ranked team first so the ticker reads top-down like a
// real score bug.
function buildTop25Ticker(weeklyGames, top25) {
  const rankByTeamId = new Map(top25.teams.map((t) => [t.team.id, t.rank]));
  return weeklyGames
    .filter((g) => rankByTeamId.has(g.winner.id) || rankByTeamId.has(g.loser.id))
    .map((g) => ({
      winner: { id: g.winner.id, isUserTeam: g.winner.isUserTeam, name: g.winner.name.display, short: g.winner.name.short, colors: g.winner.colors, rank: rankByTeamId.get(g.winner.id) ?? null },
      loser: { id: g.loser.id, isUserTeam: g.loser.isUserTeam, name: g.loser.name.display, short: g.loser.name.short, colors: g.loser.colors, rank: rankByTeamId.get(g.loser.id) ?? null },
      winnerScore: g.winnerScore,
      loserScore: g.loserScore,
    }))
    .sort((a, b) => (a.winner.rank ?? a.loser.rank ?? 99) - (b.winner.rank ?? b.loser.rank ?? 99));
}

// Each ranked team's own next unplayed game, for the Gameday Preview page's
// "other big games" panel. Filtering by "same week as the user's next game"
// (the obvious first approach) turns out to be structurally broken for this
// game mode: the CPU auto-sims every other team's game the moment a week
// turns over, while the user's own game sits Unplayed until they actually
// play it - so by the time there's a next game to preview, every *other*
// team's game for that same week has usually already happened. Resolving
// each ranked team's genuine next game (whatever week that falls on)
// sidesteps that entirely. De-duplicated so a ranked-vs-ranked matchup
// (each side "discovers" the same game from its own side) only appears once.
function findNextGameForTeam(seasonGames, teamId) {
  const upcoming = seasonGames
    .filter((g) => (g.HomeTeamRef?.rowNumber === teamId || g.AwayTeamRef?.rowNumber === teamId) && g.GameStatus === 'Unplayed')
    .sort((a, b) => (a.SeasonWeek ?? 0) - (b.SeasonWeek ?? 0));
  const next = upcoming[0];
  if (!next) return null;
  const isHome = next.HomeTeamRef.rowNumber === teamId;
  return { week: next.SeasonWeek, opponentId: isHome ? next.AwayTeamRef.rowNumber : next.HomeTeamRef.rowNumber, isHome };
}

function buildUpcomingTop25Games(snap, teamsById, conferenceByTeamId, top25, seedBase) {
  const rankByTeamId = new Map(top25.teams.map((t) => [t.team.id, t.rank]));
  const seen = new Set();
  const results = [];

  for (const entry of top25.teams) {
    if (entry.team.isUserTeam) continue; // already the spotlight on the left
    const next = findNextGameForTeam(snap.SeasonGame, entry.team.id);
    if (!next) continue;

    const dedupeKey = [entry.team.id, next.opponentId].sort((a, b) => a - b).join('-');
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const opponentRow = teamsById.get(next.opponentId);
    if (!opponentRow) continue;
    const opponentSummary = summarizeTeam(opponentRow, conferenceByTeamId, snap.meta.userTeamId);

    const teamSide = { id: entry.team.id, isUserTeam: false, name: entry.team.name.display, short: entry.team.name.short, colors: entry.team.colors, rank: entry.rank };
    const opponentSide = {
      id: opponentSummary.id,
      isUserTeam: opponentSummary.isUserTeam,
      name: opponentSummary.name.display,
      short: opponentSummary.name.short,
      colors: opponentSummary.colors,
      rank: rankByTeamId.get(next.opponentId) ?? null,
    };

    // Neutral crew picks for this matchup (neither team is the user's, so
    // no homer bias) - reuses the same generic prediction core as the Big
    // Game of the Week, just seeded per-game so each card's picks vary.
    const homeSummary = next.isHome ? entry.team : opponentSummary;
    const awaySummary = next.isHome ? opponentSummary : entry.team;
    const picks = buildMatchupPicks({ seedBase: `${seedBase}-other-${homeSummary.id}-${awaySummary.id}`, teamA: homeSummary, teamB: awaySummary, isHomeA: true, homerTeamId: null });

    results.push({ home: next.isHome ? teamSide : opponentSide, away: next.isHome ? opponentSide : teamSide, week: next.week, picks });
  }

  return results.sort((a, b) => (a.home.rank ?? a.away.rank ?? 99) - (b.home.rank ?? b.away.rank ?? 99));
}

// Prestige rank is the closest real (not fabricated) proxy the save data
// has for "power program" - there's no literal blue-blood flag, but a top-
// tier prestige rating is a reasonable stand-in for it.
const POWER_PRESTIGE_THRESHOLD = 40;

function isPowerTeam(team) {
  return team.prestige.rank != null && team.prestige.rank <= POWER_PRESTIGE_THRESHOLD;
}

// Picks which of this week's ranked matchups (already computed by
// buildUpcomingTop25Games, sorted best-rank-first) becomes the marquee
// "Big Game of the Week." Two soft preferences, applied as tiers rather
// than a single sort so the better condition always wins outright:
//   1. Ranked-vs-ranked beats ranked-vs-power-program beats ranked-vs-
//      anyone-else (Array.sort is stable, so within a tier the original
//      best-rank-first order from buildUpcomingTop25Games survives).
//   2. Within the best tier available, prefer a matchup that doesn't
//      reuse either team from *last* week's big game, so the same
//      marquee team doesn't get featured twice in a row when a good
//      alternative exists - falls back to the top pick anyway if every
//      candidate would repeat one (small ranked pool some weeks).
// Only resolves full team summaries for a shortlist (the pool is already
// sorted, so the top ~15 covers every reasonable choice) rather than the
// whole league.
function selectBigGameOfTheWeek(candidates, teamsById, conferenceByTeamId, userTeamId, previousBigGameTeamIds) {
  if (candidates.length === 0) return null;

  const shortlist = candidates.slice(0, 15).map((entry) => ({
    entry,
    home: summarizeTeam(teamsById.get(entry.home.id), conferenceByTeamId, userTeamId),
    away: summarizeTeam(teamsById.get(entry.away.id), conferenceByTeamId, userTeamId),
  }));

  function tierOf({ entry, home, away }) {
    if (entry.home.rank != null && entry.away.rank != null) return 0;
    if ((entry.home.rank != null && isPowerTeam(away)) || (entry.away.rank != null && isPowerTeam(home))) return 1;
    return 2;
  }

  function repeatsLastWeek({ home, away }) {
    return !!previousBigGameTeamIds && (previousBigGameTeamIds.has(home.id) || previousBigGameTeamIds.has(away.id));
  }

  const byTier = [...shortlist].sort((a, b) => tierOf(a) - tierOf(b));
  const chosen = byTier.find((c) => !repeatsLastWeek(c)) ?? byTier[0];

  return { home: chosen.home, away: chosen.away, week: chosen.entry.week };
}

// Fixed roster for the season-long pick tally - same four personas
// gameday-preview.json's picks already carry personaId/speaker for, kept
// here too since a week with no scheduled game (empty picks[]) still needs
// a persona list to carry the running tally forward with zero new grades.
const GAMEDAY_PICK_PERSONAS = [
  { personaId: 'analyst', speaker: 'Rece Davis' },
  { personaId: 'trenches', speaker: 'Marcus Spears' },
  { personaId: 'skeptic', speaker: 'Paul Finebaum' },
  { personaId: 'insider', speaker: 'Desmond Howard' },
];

// Looks up the real outcome of a specific (week, teamA, teamB) matchup
// directly from the current snapshot's own SeasonGame archive - which
// already holds the full season's schedule/results (every week, not just
// "this" one), so the latest snapshot alone is enough to resolve any prior
// week's game. Returns null (not resolvable yet, or a tie - there's no
// winner to grade a pick against) rather than guessing.
function resolveMatchupWinner(seasonGames, week, teamAId, teamBId) {
  const game = seasonGames.find((g) => {
    const home = g.HomeTeamRef?.rowNumber;
    const away = g.AwayTeamRef?.rowNumber;
    return g.SeasonWeek === week && ((home === teamAId && away === teamBId) || (home === teamBId && away === teamAId));
  });
  if (!game || !game.GameStatus || game.GameStatus === 'Unplayed' || !game.HasBeenPublished) return null;
  if (game.HomeScore == null || game.AwayScore == null || game.HomeScore === game.AwayScore) return null;
  return game.HomeScore > game.AwayScore ? game.HomeTeamRef.rowNumber : game.AwayTeamRef.rowNumber;
}

// Recomputed from scratch on every build run - deliberately NOT an
// incremental "read last week's already-frozen tally and add one grade"
// accumulator. That was the first version of this function, and it had a
// real bug: a past week's *picks* aren't actually immutable the way its
// tally contribution was being treated - generate-narratives can (and
// often does, per the normal pipeline) rewrite a week's picks via LLM
// *after* a later week's build already graded the old deterministic
// version and froze the result. Recomputing from whatever's currently on
// disk for every prior week, every time, means the tally can never drift
// out of sync with the picks actually being displayed. A season is at
// most a few dozen weeks, each just two small JSON reads - not worth
// optimizing away.
//
// Tracks each persona's record picking the national Big Game of the Week
// (bigGame), not the user's own team's game - the marquee matchup is the
// one every persona picks a side of neutrally (see buildBigGameOfTheWeek/
// buildMatchupPicks), so it's the fairer, more universally-meaningful
// record to keep than "did you correctly predict the user's own team,"
// which the personas are otherwise expected to be biased about (Marcus's
// homer lean, in particular). Resolved via resolveMatchupWinner above
// against the *current* snapshot's own full-season SeasonGame data, not by
// assuming a past week's own recap ever recorded that specific matchup's
// result - the marquee matchup is somebody else's game, not the user's, so
// there's no team-spotlight-style artifact anywhere that already tracks it.
async function buildSeasonPickTally(priorWeekOutDirs, currentWeekOutDir, seasonGames) {
  const tally = new Map(GAMEDAY_PICK_PERSONAS.map((p) => [p.personaId, { personaId: p.personaId, speaker: p.speaker, correct: 0, incorrect: 0 }]));
  const allWeekOutDirs = [...priorWeekOutDirs, currentWeekOutDir];

  // The same real matchup can legitimately get rediscovered as Big Game of
  // the Week across more than one week's preview before it's actually
  // played - buildUpcomingTop25Games resolves each ranked team's own next
  // *unplayed* game, which can stay "next" across several builds in a row,
  // and selectBigGameOfTheWeek's repeat-avoidance only ever guards against
  // repeating *last* week's specific pick, not any still-upcoming matchup
  // previewed further back. Keyed by (week, the two team ids) so every real
  // game only ever contributes to the tally once no matter how many week-
  // folders previewed it - later previews of the same still-unplayed
  // matchup overwrite earlier ones here, since a preview closer to kickoff
  // is the more meaningful "final" prediction to grade.
  const latestBigGameByMatchup = new Map();
  for (const weekOutDir of allWeekOutDirs) {
    const predicting = await loadJson(weekOutDir, 'gameday-preview').catch(() => null);
    const bigGame = predicting?.bigGame;
    if (!bigGame?.picks?.length || !bigGame.home || !bigGame.away || bigGame.week == null) continue;
    const key = `${bigGame.week}-${[bigGame.home.id, bigGame.away.id].sort((a, b) => a - b).join('-')}`;
    latestBigGameByMatchup.set(key, bigGame);
  }

  for (const bigGame of latestBigGameByMatchup.values()) {
    const actualWinnerId = resolveMatchupWinner(seasonGames, bigGame.week, bigGame.home.id, bigGame.away.id);
    if (actualWinnerId == null) continue;

    for (const pick of bigGame.picks) {
      const entry = tally.get(pick.personaId);
      if (!entry) continue;
      if (pick.teamId === actualWinnerId) entry.correct++;
      else entry.incorrect++;
    }
  }

  return [...tally.values()];
}

function buildPlayerSpotlight(snap, isByeWeek) {
  if (isByeWeek) return { week: null, spotlight: null, alsoNotable: [], note: 'Bye week - no game this week to spotlight a player from.' };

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
      jerseyNumber: player.JerseyNum ?? null,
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
    boxScore: buildPlayerBoxScore(performers),
  };
}

// Builds all four documents for one snapshot, writing to
// data/site/weeks/<snapshotId>/ so every parsed week stays browsable rather
// than only ever showing the latest one.
async function buildForSnapshot(meta, weekOutDir, previousWeekOutDir, priorWeekOutDirs, previousMeta) {
  const [Team, SeasonGame, TeamStats, ConferenceMap, Roster, RosterGameLogs, TeamReport] = await Promise.all([
    loadJson(meta.dir, 'Team'),
    loadJson(meta.dir, 'SeasonGame'),
    loadJson(meta.dir, 'TeamStats'),
    loadJson(meta.dir, 'ConferenceMap'),
    loadJson(meta.dir, 'Roster'),
    loadJson(meta.dir, 'RosterGameLogs'),
    loadJson(meta.dir, 'TeamReport'),
  ]);
  // RecruitingBoardDetail.json doesn't exist for snapshots captured before
  // this feature existed (a live save only reflects its current state, so
  // there's no way to backfill it for already-passed weeks) - missing file
  // just means an empty board, not a build failure.
  let RecruitingBoardDetail;
  try {
    RecruitingBoardDetail = await loadJson(meta.dir, 'RecruitingBoardDetail');
  } catch {
    RecruitingBoardDetail = { hours: null, targets: [] };
  }
  // Same "predates this feature" story as RecruitingBoardDetail above.
  let AllProspects;
  try {
    AllProspects = await loadJson(meta.dir, 'AllProspects');
  } catch {
    AllProspects = [];
  }
  let SchoolPipeline;
  try {
    SchoolPipeline = await loadJson(meta.dir, 'SchoolPipeline');
  } catch {
    SchoolPipeline = [];
  }

  const teamsById = new Map(Team.map((t) => [t.index, t]));
  const conferenceByTeamId = new Map();
  for (const conf of Object.values(ConferenceMap)) {
    for (const teamId of conf.teamIndexes) conferenceByTeamId.set(teamId, conf.name);
  }

  const snap = {
    meta,
    SeasonGame,
    Roster,
    RosterGameLogs,
    teamStatsById: new Map(TeamStats.map((s) => [s.index, s])),
  };

  const generatedAt = new Date().toISOString();
  const narrativeMeta = await loadNarrativeMeta(weekOutDir);

  // Season phase + bye-week detection - see src/build/seasonPhase.js for why
  // week-number thresholds (not the raw, largely-uninformative meta.stage/
  // weekType strings) drive this. Computed early so every builder below can
  // read seasonContext.isByeWeek/phase, not just the file this writes out.
  const seasonContext = buildSeasonContext({
    week: meta.week,
    stage: meta.stage,
    weekType: meta.weekType,
    seasonGames: SeasonGame,
    userTeamId: meta.userTeamId,
  });
  await writeJson(path.join(weekOutDir, 'season-context.json'), { generatedAt, snapshotId: meta.snapshotId, ...seasonContext });

  const top25 = buildTop25(Team, conferenceByTeamId, meta.userTeamId);
  await writeJson(path.join(weekOutDir, 'top25.json'), { generatedAt, snapshotId: meta.snapshotId, ...top25 });

  const polls = buildPolls(Team, conferenceByTeamId, meta.userTeamId);
  await writeJson(path.join(weekOutDir, 'polls.json'), { generatedAt, snapshotId: meta.snapshotId, ...polls });

  // On10 national stories - grounded in the Top 25 board only (the one
  // genuinely league-wide data this tool has), see src/build/nationalStories.js.
  // Phase-specific stories are prepended on top of that baseline set:
  //  - Preseason: Power Rankings (real, league-wide team ratings) and a
  //    Freshman Impact Class piece scoped to the user's own roster
  //    (Roster.json isn't captured league-wide - see freshmanImpact.js).
  //  - Mid-season: a Progression Audit comparing this week's roster OVRs
  //    against the prior archived snapshot's (also own-roster-only).
  //  - Bye week: a Self-Scout piece using real league-wide team stats.
  // All are no-ops outside their gating phase/condition.
  const userTeamName = teamsById.get(meta.userTeamId)?.DisplayName ?? meta.userTeamName;
  const phaseStories = [];
  if (seasonContext.phase === 'preseason') {
    phaseStories.push(
      buildPowerRankings({ teams: Team, conferenceByTeamId, userTeamId: meta.userTeamId }),
      buildFreshmanImpact({ teamName: userTeamName, roster: Roster })
    );
  }
  if (seasonContext.phase === 'mid-season' && previousMeta) {
    const previousRoster = await loadJson(previousMeta.dir, 'Roster').catch(() => null);
    phaseStories.push(buildProgressionAudit({ teamName: userTeamName, roster: Roster, previousRoster }));
  }
  if (seasonContext.isByeWeek) {
    phaseStories.push(
      buildSelfScout({
        teamName: userTeamName,
        userTeamId: meta.userTeamId,
        conference: conferenceByTeamId.get(meta.userTeamId) ?? null,
        seasonGames: SeasonGame,
        teamStatsById: new Map(TeamStats.map((s) => [s.index, s])),
        conferenceByTeamId,
      })
    );
  }
  // Championship week: a scheme-matchup preview for the week's marquee game.
  // The "marquee game" here is picked the same way the Gameday Preview
  // page's Big Game of the Week is (selectBigGameOfTheWeek over
  // buildUpcomingTop25Games) - recomputed here rather than threaded from
  // that later section, same "cheap enough not to bother wiring through"
  // call this file already makes for buildSeasonPickTally.
  if (seasonContext.phase === 'championship') {
    const upcomingForTactical = buildUpcomingTop25Games(snap, teamsById, conferenceByTeamId, top25, meta.snapshotId);
    const bigGameForTactical = selectBigGameOfTheWeek(upcomingForTactical, teamsById, conferenceByTeamId, meta.userTeamId, null);
    if (bigGameForTactical) {
      phaseStories.push(
        buildTacticalPreview({
          home: bigGameForTactical.home,
          away: bigGameForTactical.away,
          homeRaw: teamsById.get(bigGameForTactical.home.id),
          awayRaw: teamsById.get(bigGameForTactical.away.id),
        })
      );
    }
  }

  // The playoff bracket itself is relevant both during Championship Week
  // (the Gameday Final page previews it, see below) and Playoff Selection
  // (where it's reused for the First Four Out / Tale-of-the-Tape stories) -
  // written to its own file in both phases.
  if (seasonContext.phase === 'championship' || seasonContext.phase === 'playoff-selection') {
    const playoffBracket = buildPlayoffBracket(top25);
    await writeJson(path.join(weekOutDir, 'playoff-bracket.json'), { generatedAt, snapshotId: meta.snapshotId, ...playoffBracket });

    if (seasonContext.phase === 'playoff-selection') {
      phaseStories.push(
        buildResumeAudit({ top25, seasonGames: SeasonGame, teamsById }),
        buildMatchupTaleOfTheTape(playoffBracket)
      );
    }
  }
  const nationalStories = [...phaseStories.filter(Boolean), ...buildNationalStories({ seedBase: meta.snapshotId, top25 })];
  await writeJsonUnlessLlmGenerated(weekOutDir, 'national-stories', 'nationalStories', narrativeMeta, {
    generatedAt,
    snapshotId: meta.snapshotId,
    stories: nationalStories,
  });

  const teamSpotlight = buildTeamSpotlight(snap, teamsById, conferenceByTeamId, seasonContext.phase, seasonContext.isByeWeek);
  await writeJson(path.join(weekOutDir, 'team-spotlight.json'), { generatedAt, snapshotId: meta.snapshotId, ...teamSpotlight });

  const playerSpotlight = buildPlayerSpotlight(snap, seasonContext.isByeWeek);
  await writeJson(path.join(weekOutDir, 'player-spotlight.json'), {
    generatedAt,
    snapshotId: meta.snapshotId,
    teamId: meta.userTeamId,
    ...playerSpotlight,
  });

  const userTeamRecord = teamsById.get(meta.userTeamId);
  const recruiting = {
    nationalClassRank: userTeamRecord?.TopClassRank ?? null,
    conferenceClassRank: userTeamRecord?.TopClassConferenceRank ?? null,
    // ProspectStarRating is a string enum ("THREE_STAR"), not a number -
    // same conversion as freshmanImpact.js's starCount(), duplicated here
    // rather than shared since it's a single 5-entry lookup. The frontend's
    // StarRow does Math.round(stars), which would throw on a raw string.
    commits: TeamReport.commits.map((c) => {
      // Destructured out of the spread on purpose - qualityModifier must
      // never appear as a raw key in the output; revealedQuality below is
      // the only gated, safe derivative of it. Same discipline as
      // board.js/prospects.js.
      const { qualityModifier, ...safeCommit } = c;
      return {
        ...safeCommit,
        stars: starRatingToNumber(c.stars),
        revealedQuality: isFullyScouted(c.unlockedIntelBits) ? qualityModifier ?? null : null,
      };
    }),
  };
  // The Beat Report article's three prose paragraphs are the only part of
  // team-report.json subject to LLM preservation - recruiting/nextGame are
  // pure data and must be refreshed every build even once the article is
  // LLM-generated (same "narrative preserved, data refreshed" split as
  // gameday-preview.json's pickTally below). A plain writeJsonUnlessLlmGenerated
  // call here previously froze the WHOLE file, including recruiting.commits,
  // the moment the article went LLM - real bug, caught when a resolveCommits
  // fix (see snapshot.js) never reached data/site/ because of it.
  const article = buildTeamReportArticle({ teamSpotlight, playerSpotlight, recruiting, nextGame: TeamReport.nextGame, top25, isByeWeek: seasonContext.isByeWeek });
  if (narrativeMeta.teamReportArticle?.source === 'llm') {
    const existingTeamReport = await loadJson(weekOutDir, 'team-report').catch(() => null);
    if (existingTeamReport) {
      await writeJson(path.join(weekOutDir, 'team-report.json'), { ...existingTeamReport, recruiting, nextGame: TeamReport.nextGame });
      console.log('    team-report.json narrative preserved, recruiting/nextGame refreshed');
    }
  } else {
    await writeJson(path.join(weekOutDir, 'team-report.json'), {
      generatedAt,
      snapshotId: meta.snapshotId,
      recruiting,
      nextGame: TeamReport.nextGame,
      article,
    });
  }

  // The "OnE" page's two postgame articles (Report Card + Numbered
  // Rewatch), replacing the old Beat Report - see
  // src/build/postgameArticles.js. Same LLM-preservation guard as the rest
  // of the narrative artifacts.
  const postgameArticles = buildPostgameArticles({ teamSpotlight, playerSpotlight, nextGame: TeamReport.nextGame, top25, isByeWeek: seasonContext.isByeWeek });
  await writeJsonUnlessLlmGenerated(weekOutDir, 'postgame-articles', 'postgameArticles', narrativeMeta, {
    generatedAt,
    snapshotId: meta.snapshotId,
    ...postgameArticles,
  });

  // OnE Recruiting - Board + Budget (see src/build/recruiting/). Not
  // LLM-gated (dense tabular/financial data, not prose). Week-over-week diff
  // and the hours ROI ranker's rival-momentum signal both read the *prior*
  // week's already-written recruiting-board.json, same pattern as pundits'
  // "last week I said" continuity above - no separate accumulator file.
  let previousRecruitingBoard = null;
  if (previousWeekOutDir) {
    try {
      previousRecruitingBoard = await loadJson(previousWeekOutDir, 'recruiting-board');
    } catch {
      // no prior recruiting-board.json (archive predates this feature, or a dynasty's first week) - fine, diff just starts fresh
    }
  }
  const userTeamRaw = teamsById.get(meta.userTeamId) ?? {};
  const recruitingBoard = buildRecruitingBoard({
    recruitingBoardDetail: RecruitingBoardDetail,
    userTeam: userTeamRaw,
    teamsById,
    previousBoard: previousRecruitingBoard,
  });
  await writeJson(path.join(weekOutDir, 'recruiting-board.json'), { generatedAt, snapshotId: meta.snapshotId, ...recruitingBoard });

  const recruitingProspects = buildRecruitingProspects({
    allProspects: AllProspects,
    board: recruitingBoard,
    teamsById,
    userTeam: userTeamRaw,
    schoolPipeline: SchoolPipeline,
  });
  await writeJson(path.join(weekOutDir, 'recruiting-prospects.json'), { generatedAt, snapshotId: meta.snapshotId, ...recruitingProspects });

  const recruitingBudget = buildRecruitingBudget({ board: recruitingBoard, previousBoard: previousRecruitingBoard, userTeam: userTeamRaw });
  await writeJson(path.join(weekOutDir, 'recruiting-budget.json'), { generatedAt, snapshotId: meta.snapshotId, ...recruitingBudget });

  // OnE Recruiting - Roster Plan (Phase 2). Reuses Roster.json, already
  // captured for every week - no new raw capture needed.
  const recruitingRosterPlan = buildRecruitingRosterPlan({ roster: Roster });
  await writeJson(path.join(weekOutDir, 'recruiting-roster-plan.json'), { generatedAt, snapshotId: meta.snapshotId, ...recruitingRosterPlan });

  const recruitingDepthChart = buildRecruitingDepthChart({ roster: Roster });
  await writeJson(path.join(weekOutDir, 'recruiting-depth-chart.json'), { generatedAt, snapshotId: meta.snapshotId, ...recruitingDepthChart });

  // League-wide weekly results, keyed off the right "current week": normally
  // that's the user's own just-played game's week (teamSpotlight.week), but
  // on the user's own bye week there is no such week, and the actual
  // upcoming calendar week (meta.week) hasn't been simmed for anyone yet
  // either (the whole league advances in lockstep) - so a bye week instead
  // reaches back to the most recent week that has anything published at all
  // (see latestPublishedLeagueWeek). Computed once, ahead of both pundits
  // and recap-show, so each can source their own bye-week "focus on other
  // teams" content from the same league-wide results.
  const weeklyGamesWeek = seasonContext.isByeWeek ? latestPublishedLeagueWeek(SeasonGame) : teamSpotlight.week;
  const weeklyGames = buildWeeklyGameResults(snap, teamsById, conferenceByTeamId, weeklyGamesWeek);

  // Pundits are generated here (not in the web app) so they're computed once
  // and persisted - the web app just reads pundits.json. This also means
  // each week's roundtable can read the *previous* week's pundits.json for
  // continuity ("last week I said...") since weeks are always built in
  // chronological order.
  let previousPundits = null;
  if (previousWeekOutDir) {
    try {
      previousPundits = await loadJson(previousWeekOutDir, 'pundits');
    } catch {
      // no prior pundits.json (e.g. archive predates this feature) - fine, memory just starts fresh
    }
  }
  const punditTakes = buildPunditTakes(
    { top25, teamSpotlight, playerSpotlight, recruiting, nextGame: TeamReport.nextGame, weeklyGames, isByeWeek: seasonContext.isByeWeek },
    previousPundits
  );
  await writeJsonUnlessLlmGenerated(weekOutDir, 'pundits', 'pundits', narrativeMeta, { generatedAt, snapshotId: meta.snapshotId, takes: punditTakes });

  // The GameDay Final show script - a multi-persona conversation, computed
  // once at build time same as pundits.json (see src/build/recapShow.js for
  // the segment pool and the LLM-backed-generator extension point).
  const recapShow = buildRecapShow({ top25, teamSpotlight, playerSpotlight, recruiting, nextGame: TeamReport.nextGame, weeklyGames, isByeWeek: seasonContext.isByeWeek });
  const top25Ticker = buildTop25Ticker(weeklyGames, top25);
  await writeJsonUnlessLlmGenerated(weekOutDir, 'recap-show', 'recapShow', narrativeMeta, {
    generatedAt,
    snapshotId: meta.snapshotId,
    ...recapShow,
    top25Ticker,
  });

  // Gameday Preview - the one forward-looking page in the app (everything
  // else recaps games already played). Built from the user's next scheduled
  // game (already resolved in snapshot.js) plus every other ranked team's
  // own next scheduled game (see buildUpcomingTop25Games for why "same
  // week" doesn't work here).
  const nextGame = TeamReport.nextGame;
  const nextOpponent = nextGame ? summarizeTeam(teamsById.get(nextGame.opponentId), conferenceByTeamId, meta.userTeamId) : null;
  const gamedayPreview = buildGamedayPreview({
    seedBase: meta.snapshotId,
    userTeam: teamSpotlight.team,
    opponent: nextOpponent,
    isHome: nextGame?.isHome ?? null,
    week: nextGame?.week ?? null,
    isByeWeek: seasonContext.isByeWeek,
  });
  const otherUpcomingGames = buildUpcomingTop25Games(snap, teamsById, conferenceByTeamId, top25, meta.snapshotId);

  // The national "big game of the week" - prefers a ranked-vs-ranked (or
  // ranked-vs-power-program) matchup over a merely ranked-vs-anyone one,
  // and tries not to repeat either team from last week's pick. See
  // selectBigGameOfTheWeek for the tie-break/tier logic. Last week's
  // choice is safe to read directly (not the recompute-from-scratch
  // pattern pickTally needs) - which teams make up the big game is decided
  // once at build time and never touched again by generate-narratives, so
  // it can't go stale the way picks/tallies could.
  let previousBigGameTeamIds = null;
  if (previousWeekOutDir) {
    try {
      const previousGamedayPreview = await loadJson(previousWeekOutDir, 'gameday-preview');
      if (previousGamedayPreview.bigGame) {
        previousBigGameTeamIds = new Set([previousGamedayPreview.bigGame.home.id, previousGamedayPreview.bigGame.away.id]);
      }
    } catch {
      // no prior gameday-preview.json - fine, no repeat to avoid yet
    }
  }
  const bigGamePicks = buildBigGameOfTheWeek({
    seedBase: meta.snapshotId,
    ...(selectBigGameOfTheWeek(otherUpcomingGames, teamsById, conferenceByTeamId, meta.userTeamId, previousBigGameTeamIds) ?? { home: null, away: null, week: null }),
  });
  const previewScript = buildPreviewScript(meta.snapshotId, {
    userTeam: teamSpotlight.team,
    opponent: nextOpponent,
    isHome: nextGame?.isHome ?? null,
    week: nextGame?.week ?? null,
    bigGame: bigGamePicks,
    isByeWeek: seasonContext.isByeWeek,
  });

  // Season-long pick tally is recomputed fresh every run (see
  // buildSeasonPickTally for why) and, unlike the rest of this file, is
  // NOT subject to the LLM-preservation guard below - it depends on other
  // weeks' picks, which generate-narratives can rewrite at any time, so it
  // can never be safely frozen the way narrative prose can. If this week's
  // narrative is otherwise preserved (LLM-generated), only the pickTally
  // field gets refreshed in place; everything else is left untouched.
  const pickTally = await buildSeasonPickTally(priorWeekOutDirs ?? [], weekOutDir, SeasonGame);

  if (narrativeMeta.gamedayPreview?.source === 'llm') {
    const existingGamedayPreview = await loadJson(weekOutDir, 'gameday-preview').catch(() => null);
    if (existingGamedayPreview) {
      await writeJson(path.join(weekOutDir, 'gameday-preview.json'), { ...existingGamedayPreview, pickTally });
      console.log('    gameday-preview.json narrative preserved, pick tally refreshed');
    }
  } else {
    await writeJson(path.join(weekOutDir, 'gameday-preview.json'), {
      generatedAt,
      snapshotId: meta.snapshotId,
      ...gamedayPreview,
      script: previewScript,
      bigGame: bigGamePicks,
      otherGames: otherUpcomingGames,
      pickTally,
    });
  }

  // The snapshot's own meta.week is "CurrentWeek" from the save (can be
  // mid-week, ahead of the last completed game). The team-spotlight's game
  // week is the actual last-played game, which is what's shown throughout
  // the page - return it so the week selector/image-selection labels
  // (always "gameWeek + 1") match. teamSpotlight.week is null both during
  // preseason (no concept of "this week" yet - genuinely no fallback week
  // number makes sense) and on a bye week (there IS a real current week,
  // there's just no game to point to) - a bye needs its own fallback of
  // meta.week - 1 so "+1" reconstructs meta.week itself, same as every
  // played week already does by construction. Without this, a bye week's
  // label fell back to raw meta.week (no -1), which "+1" then displayed one
  // full week ahead of where the bye actually falls in the schedule.
  return teamSpotlight.week ?? (seasonContext.isByeWeek ? meta.week - 1 : null);
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const snapshotsDir = path.resolve(flags.snapshots ?? 'data/snapshots');
  const outDir = path.resolve(flags.out ?? 'data/site');
  const dynastyFilter = typeof flags.dynasty === 'string' ? flags.dynasty : null;

  const snapshotMetas = await listSnapshots(snapshotsDir);
  if (snapshotMetas.length === 0) {
    console.error(`No snapshots found in ${snapshotsDir}. Run \`npm run snapshot -- "<save path>"\` first.`);
    process.exit(1);
  }

  // --dynasty scopes which weeks actually get rebuilt (cheap re-runs after a
  // narrative/prompt change) - it never shrinks the site itself. Every other
  // dynasty's already-built weeks are carried forward from the manifest that
  // already exists on disk rather than dropped or rebuilt.
  let previousManifest = null;
  if (dynastyFilter) {
    if (!snapshotMetas.some((m) => m.dynastyId === dynastyFilter)) {
      console.error(`No snapshots found for --dynasty ${dynastyFilter}.`);
      process.exit(1);
    }
    previousManifest = await loadJson(outDir, 'manifest').catch(() => null);
    if (!previousManifest) {
      console.error(`--dynasty ${dynastyFilter} requires an existing data/site/manifest.json (run a full \`npm run build\` first).`);
      process.exit(1);
    }
  }

  // "Current" is whichever snapshot was captured most recently in real time
  // (max exportedAt), not just the last one in sort order - sort order now
  // groups by dynasty first, so "last in the list" no longer means "most
  // recently played" once more than one dynasty exists.
  const currentMeta = snapshotMetas.reduce((a, b) => (new Date(b.exportedAt) > new Date(a.exportedAt) ? b : a));
  console.log(`${snapshotMetas.length} snapshot(s) in archive, current: ${currentMeta.snapshotId} (${currentMeta.userTeamName})`);

  const availableSnapshots = [];
  let previousWeekOutDir = null;
  let previousMeta = null;
  let priorWeekOutDirs = [];
  let currentDynastyId = null;

  for (const meta of snapshotMetas) {
    if (meta.dynastyId !== currentDynastyId) {
      // Crossing into a new dynasty's block (snapshotMetas is sorted by
      // dynastyId first) - reset all cross-week continuity state so a
      // dynasty's first week never sees a different dynasty's last week as
      // "last week" context (progression-audit deltas, pundit "said last
      // week" memory, season pick-tally streaks).
      previousWeekOutDir = null;
      previousMeta = null;
      priorWeekOutDirs = [];
      currentDynastyId = meta.dynastyId;
    }

    const weekOutDir = path.join(outDir, 'weeks', meta.snapshotId);

    if (dynastyFilter && meta.dynastyId !== dynastyFilter) {
      // Out of scope for this run - carry its previous manifest entry
      // forward untouched instead of rebuilding it or dropping it.
      const existingEntry = previousManifest.availableSnapshots.find((e) => e.snapshotId === meta.snapshotId);
      if (existingEntry) availableSnapshots.push(existingEntry);
      previousWeekOutDir = weekOutDir;
      previousMeta = meta;
      priorWeekOutDirs.push(weekOutDir);
      continue;
    }

    console.log(`Building week ${meta.snapshotId}...`);
    const gameWeek = await buildForSnapshot(meta, weekOutDir, previousWeekOutDir, priorWeekOutDirs, previousMeta);
    availableSnapshots.push({ snapshotId: meta.snapshotId, dynastyId: meta.dynastyId, seasonYear: meta.seasonYear, week: meta.week, gameWeek });
    previousWeekOutDir = weekOutDir;
    previousMeta = meta;
    priorWeekOutDirs.push(weekOutDir);
  }

  const dynastiesById = new Map();
  for (const meta of snapshotMetas) {
    const existing = dynastiesById.get(meta.dynastyId);
    if (!existing) {
      dynastiesById.set(meta.dynastyId, {
        id: meta.dynastyId,
        name: meta.userTeamName ?? meta.dynastyId,
        sourceFile: meta.sourceFile,
        weekCount: 1,
        latestExportedAt: meta.exportedAt,
      });
    } else {
      existing.weekCount += 1;
      if (new Date(meta.exportedAt) > new Date(existing.latestExportedAt)) {
        existing.name = meta.userTeamName ?? existing.name;
        existing.sourceFile = meta.sourceFile;
        existing.latestExportedAt = meta.exportedAt;
      }
    }
  }
  const dynasties = [...dynastiesById.values()].sort((a, b) => new Date(b.latestExportedAt) - new Date(a.latestExportedAt));

  await writeJson(path.join(outDir, 'manifest.json'), {
    generatedAt: new Date().toISOString(),
    currentSnapshot: { snapshotId: currentMeta.snapshotId, dynastyId: currentMeta.dynastyId, seasonYear: currentMeta.seasonYear, week: currentMeta.week },
    availableSnapshots,
    dynasties,
    archiveDepth: snapshotMetas.length,
    userTeamId: currentMeta.userTeamId,
    userTeamName: currentMeta.userTeamName,
  });

  console.log(`\nDone. Site data written to ${outDir} (${snapshotMetas.length} week(s))`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
