// Generates the Beat Report article's three prose paragraphs (recap, on the
// recruiting trail, looking ahead) - moved here (from what used to be a
// request-time function in the web app) so it follows the same
// deterministic-first-then-optional-LLM-upgrade pattern as every other
// narrative artifact, and so an LLM pass can persist a real, longer version.

import { generateJSON } from './llm/index.js';
import { assembleBeatWritingPrompt } from './llm/promptAssembly.js';

function formatRecord(record) {
  return record.ties > 0 ? `${record.wins}-${record.losses}-${record.ties}` : `${record.wins}-${record.losses}`;
}

function formatPct(pct) {
  return pct == null ? '—' : `${Math.round(pct * 100)}%`;
}

// A player's raw stat bag is generic across positions/statTypes - this picks
// the handful of numbers that actually read as a "headline" line for that
// stat type, rather than dumping all ~25 counting stats.
function headlineStatLine(player) {
  const s = player.stats;
  switch (player.statType) {
    case 'GameOffensiveStats': {
      const parts = [];
      if (s.PASSATTEMPTS > 0) parts.push(`${s.PASSCOMPLETED}/${s.PASSATTEMPTS}, ${s.PASSYARDS} yds, ${s.PASSTDS} TD${s.PASSINTS ? `, ${s.PASSINTS} INT` : ''}`);
      if (s.RUSHATTEMPTS > 0) parts.push(`${s.RUSHYARDS} rush yds${s.RUSHTDS ? `, ${s.RUSHTDS} TD` : ''} (${s.RUSHATTEMPTS} car)`);
      if (s.RECEIVECATCHES > 0) parts.push(`${s.RECEIVECATCHES} rec, ${s.RECEIVEYARDS} yds${s.RECEIVETDS ? `, ${s.RECEIVETDS} TD` : ''}`);
      return parts.join(' · ') || 'No stats recorded';
    }
    case 'GameDefensiveStats': {
      const tackles = (s.DEFTACKLES ?? 0) + (s.ASSDEFTACKLES ?? 0);
      const parts = [`${tackles} tkl`];
      if (s.DEFTACKLESFORLOSS) parts.push(`${s.DEFTACKLESFORLOSS} TFL`);
      const sacks = (s.DLINESACKS ?? 0) + (s.DLINEHALFSACK ?? 0) * 0.5;
      if (sacks) parts.push(`${sacks} sack${sacks === 1 ? '' : 's'}`);
      if (s.DSECINTS) parts.push(`${s.DSECINTS} INT`);
      if (s.DEFPASSDEFLECTIONS) parts.push(`${s.DEFPASSDEFLECTIONS} PD`);
      return parts.join(' · ');
    }
    case 'GameOLineStats':
      return `${s.OLINEPANCAKES ?? 0} pancakes${s.OLINESACKSALLOWED ? `, ${s.OLINESACKSALLOWED} sacks allowed` : ''}`;
    case 'GameKickingStats': {
      const parts = [];
      if (s.KICKFGATTEMPTS) parts.push(`${s.KICKFGMADE}/${s.KICKFGATTEMPTS} FG`);
      if (s.PUNTATTEMPTS) parts.push(`${s.PUNTATTEMPTS} punts, ${s.PUNTNETYARDS} net yds`);
      return parts.join(' · ') || 'No stats recorded';
    }
    default:
      return '';
  }
}

function avgStars(commits) {
  const withStars = commits.filter((c) => c.stars != null);
  if (withStars.length === 0) return null;
  return Number((withStars.reduce((sum, c) => sum + c.stars, 0) / withStars.length).toFixed(1));
}

function buildRecap(teamName, teamSpotlight, playerSpotlight, isByeWeek) {
  const { game, team } = teamSpotlight;
  const recordLine = `${formatRecord(team.record)} on the season`;

  if (!game) {
    // Bye week and preseason both leave teamSpotlight.game null, but they
    // need very different framing - a bye-week team already has a real
    // record to point to, a preseason team doesn't.
    return isByeWeek
      ? `${teamName} is on a bye this week, sitting at ${recordLine} with the next matchup still to come.`
      : `${teamName} hasn't taken the field yet this season - the schedule opens soon, and the roster enters the year at ${recordLine}.`;
  }

  const locationLine = game.isHome ? `at home` : `on the road`;
  const oppName = game.opponent.name ?? 'their opponent';
  const eff = game.efficiency;

  const resultClause =
    game.result === 'W'
      ? `improved to ${recordLine} with a ${game.score.us}-${game.score.opponent} win over ${oppName} ${locationLine}`
      : game.result === 'L'
        ? `fell to ${recordLine} after a ${game.score.opponent}-${game.score.us} defeat to ${oppName} ${locationLine}`
        : `played to a ${game.score.us}-${game.score.opponent} tie with ${oppName}, now ${recordLine}`;

  const starClause = playerSpotlight.spotlight ? ` ${playerSpotlight.spotlight.name} led the way, posting ${headlineStatLine(playerSpotlight.spotlight)}.` : '';

  const notes = [];
  if (eff.redzonePct != null && eff.redzoneAttempts && eff.redzoneAttempts > 0) {
    if (eff.redzonePct <= 0.4) notes.push(`red-zone execution was a problem, with just ${eff.redzoneTDs ?? 0} touchdowns on ${eff.redzoneAttempts} trips`);
    else if (eff.redzonePct >= 0.75) notes.push(`the offense was nearly automatic in the red zone at ${formatPct(eff.redzonePct)}`);
  }
  if (eff.turnoverMargin <= -2) notes.push(`turnovers were the story, giving the ball away ${eff.giveaways} times`);
  else if (eff.turnoverMargin >= 2) notes.push(`the defense won the turnover battle decisively`);
  if (eff.possessionSeconds != null && eff.possessionSeconds >= 1900) notes.push(`the offense controlled the clock for most of the afternoon`);

  const noteClause = notes.length > 0 ? ` Beyond the score, ${notes[0]}.` : '';

  return `${teamName} ${resultClause}.${starClause}${noteClause}`;
}

function buildRecruiting(teamName, recruiting, conferenceName) {
  const { nationalClassRank, conferenceClassRank, commits } = recruiting;
  const rankClause =
    nationalClassRank != null
      ? ` Early class rankings have ${teamName}'s 2027 haul projected at No. ${nationalClassRank} nationally${
          conferenceClassRank != null && conferenceName ? ` and No. ${conferenceClassRank} in the ${conferenceName}` : ''
        }.`
      : '';

  if (commits.length === 0) {
    return `On the trail, ${teamName} doesn't have a commitment on the board yet this cycle - the staff is still building relationships before the class starts to take shape.${rankClause}`;
  }

  const stars = avgStars(commits);
  const starLine = stars != null ? ` averaging ${stars} stars per commit` : '';
  const namedCommits = commits.slice(0, 3);
  const names = namedCommits.map((c) => `${c.name} (${c.position}${c.homeState ? `, ${c.homeState}` : ''})`).join(namedCommits.length > 1 ? ', ' : '');
  const moreClause = commits.length > namedCommits.length ? ` and ${commits.length - namedCommits.length} more` : '';

  return `${teamName} has ${commits.length} commitment${commits.length === 1 ? '' : 's'} in the fold${starLine} - most recently ${names}${moreClause}.${rankClause}`;
}

function buildOutlook(teamName, teamSpotlight, nextGame, top25) {
  const { team } = teamSpotlight;

  if (!nextGame) {
    return `No game is currently on the docket for ${teamName} - check back once the schedule advances for a look ahead.`;
  }

  const rankedEntry = top25.teams.find((t) => t.team.id === nextGame.opponentId);
  const opponentDesc = rankedEntry ? `No. ${rankedEntry.rank} ${nextGame.opponentName}` : nextGame.opponentName ?? 'their next opponent';
  const locationLine = nextGame.isHome ? 'at home' : 'on the road';

  const streak = team.winLossStreak;
  const streakClause = streak ? (streak > 0 ? ` riding a ${streak}-game win streak into the matchup` : ` looking to snap a ${Math.abs(streak)}-game slide`) : '';

  const difficultySentence = rankedEntry
    ? `A ranked opponent makes this the toughest test of the season so far, and the margin for error shrinks considerably.`
    : team.record.wins > team.record.losses
      ? `The roster should enter as the more complete team on paper, though this format has produced its share of upsets.`
      : `Every game from here plays a role in how the rest of the season is remembered.`;

  return `Up next is a Week ${nextGame.week + 1} trip ${locationLine} against ${opponentDesc},${streakClause}. ${difficultySentence} All eyes will be on whether ${teamName} can carry this week's momentum forward.`;
}

export function buildTeamReportArticle({ teamSpotlight, playerSpotlight, recruiting, nextGame, top25, isByeWeek }) {
  const teamName = teamSpotlight.team.name.display;
  return {
    recap: buildRecap(teamName, teamSpotlight, playerSpotlight, isByeWeek),
    recruiting: buildRecruiting(teamName, recruiting, teamSpotlight.team.conference),
    outlook: buildOutlook(teamName, teamSpotlight, nextGame, top25),
  };
}

// --- LLM-backed sibling ---
function articleResponseSchema() {
  return {
    type: 'object',
    properties: {
      recap: { type: 'string' },
      recruiting: { type: 'string' },
      outlook: { type: 'string' },
    },
    required: ['recap', 'recruiting', 'outlook'],
  };
}

export async function generateTeamReportArticleLLM({ sources, dataContext }) {
  const artifactInstructions = [
    'Write the three paragraphs of the "Beat Report" article for the user\'s own team - "recap" (this week\'s game), "recruiting" (the recruiting trail), and "outlook" (looking ahead to the next game). Prose, not pundit dialogue.',
    'Each paragraph should be noticeably longer and more detailed than a brief 2-3 sentence summary - aim for roughly 4-6 sentences per paragraph, grounded entirely in the real data provided (box score numbers, efficiency splits, recruiting class data, next opponent). Do not invent stats, quotes, or details not present in the data.',
    'If there is no commitment data, no next game, or no game played yet, say so plainly in that paragraph rather than inventing content.',
  ].join('\n');

  const outputContractDescription = 'Return {"recap": "...", "recruiting": "...", "outlook": "..."} - three prose paragraphs as plain strings (no markdown, no headings).';

  const { systemPrompt, userPrompt } = assembleBeatWritingPrompt({ sources, dataContext, artifactInstructions, outputContractDescription });
  const result = await generateJSON({ systemPrompt, userPrompt, responseSchema: articleResponseSchema() });

  return { recap: result.recap, recruiting: result.recruiting, outlook: result.outlook };
}
