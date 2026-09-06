// Generates the "OnE" page's two postgame articles - a graded "Report Card"
// and a numbered "Things We Learned" rewatch - per
// context/scripts/postgame-article-style-guide.md. Same deterministic-first-
// then-optional-LLM-upgrade pattern as every other narrative artifact (see
// teamReportArticle.js), grounded entirely in the whole-game team/player
// totals this app actually captures - there is no play-by-play or drive-
// level data (see the DATA HONESTY note in promptAssembly.js), so "outlier-
// adjusted" stats use the real longest-play figures already in the box
// score, "half-by-half" splits use quarterFlow's real per-quarter points
// (not yardage), and the numbered rewatch is built from real stat lines and
// score movement rather than invented snaps.

import { generateJSON } from './llm/index.js';
import { assemblePostgameArticlePrompt } from './llm/promptAssembly.js';

function formatRecord(record) {
  return record.ties > 0 ? `${record.wins}-${record.losses}-${record.ties}` : `${record.wins}-${record.losses}`;
}

function ratio(numerator, denominator, decimals = 1) {
  return denominator > 0 ? Number((numerator / denominator).toFixed(decimals)) : null;
}

function pctRound(pct) {
  return pct == null ? null : Math.round(pct * 100);
}

// Continuous score (roughly -3..+3) mapped onto the standard 12-tier letter
// ladder, evenly spaced - simpler than a hand-tuned threshold table per
// grade and just as legible in the output.
const GRADE_LADDER = ['F', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+'];
function letterGrade(score) {
  const clamped = Math.max(-3, Math.min(3, score));
  const idx = Math.round(((clamped + 3) / 6) * (GRADE_LADDER.length - 1));
  return GRADE_LADDER[idx];
}

// A small hash so the same (seed, gradeTier) pair always picks the same
// pool entry - keeps a given week's output stable across rebuilds - while
// different seeds (different units, different weeks' real numbers) land on
// different phrasing. Not every section closing on "So, a [grade]" was the
// original complaint this exists to fix (see the style guide's Voice & Tone
// section for the LLM-facing version of the same instruction).
function hashPick(seed, poolLength) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % poolLength;
}

const CLOSING_LINE_POOLS = {
  A: (grade) => [`So, an ${grade}? Yes - that's really how good it was.`, `An ${grade}. No real argument against it.`, `${grade} is earned here, not inflated.`],
  B: (grade) => [`So, a ${grade}. Solid, not spotless.`, `A ${grade} - good, with a couple of rough edges.`, `Call it a ${grade}. More right than wrong.`],
  C: (grade) => [`So, a ${grade}. Right down the middle.`, `A ${grade} feels fair - nothing more, nothing less.`, `${grade}. Not much of a story either way.`],
  D: (grade) => [`So, a ${grade}. A rough one.`, `A ${grade} - the tape wasn't kind here.`, `${grade}. There's real work to do.`],
  F: () => [`So, an F. All of it.`, `An F, and it's not particularly close.`, `F. No qualifiers needed.`],
};

function closingLine(grade, seed) {
  const tier = grade[0];
  const pool = (CLOSING_LINE_POOLS[tier] ?? CLOSING_LINE_POOLS.C)(grade);
  return pool[seed ? hashPick(seed, pool.length) : 0];
}

// --- Per-unit grading, each returning {score, ...the numbers the prose needs} ---

function gradeRushOffense(eff) {
  const ypc = ratio(eff.rushingYards, eff.rushAttempts, 2);
  if (ypc == null) return { score: 0, ypc: null };
  let score;
  if (ypc >= 6) score = 3;
  else if (ypc >= 5) score = 2;
  else if (ypc >= 4.3) score = 1;
  else if (ypc >= 3.5) score = 0;
  else if (ypc >= 2.8) score = -1;
  else score = -2.5;
  return { score, ypc };
}

function gradePassOffense(eff, topPasser) {
  const ypa = ratio(eff.passingYards, eff.passAttempts, 2);
  if (ypa == null) return { score: 0, ypa: null };
  let score;
  if (ypa >= 9) score = 3;
  else if (ypa >= 7.5) score = 2;
  else if (ypa >= 6.5) score = 1;
  else if (ypa >= 5.5) score = 0;
  else if (ypa >= 4.5) score = -1;
  else score = -2.5;
  if ((eff.sacksAllowed ?? 0) >= 4) score -= 1;
  if (topPasser && topPasser.ints >= 2) score -= 1;
  return { score, ypa };
}

function gradeRushDefense(oppEff) {
  const ypc = ratio(oppEff.rushingYards, oppEff.rushAttempts, 2);
  if (ypc == null) return { score: 0, ypc: null };
  let score;
  if (ypc <= 2.8) score = 3;
  else if (ypc <= 3.5) score = 2;
  else if (ypc <= 4.3) score = 1;
  else if (ypc <= 5) score = 0;
  else if (ypc <= 6) score = -1;
  else score = -2.5;
  return { score, ypc };
}

function gradePassDefense(oppEff, eff) {
  const ypa = ratio(oppEff.passingYards, oppEff.passAttempts, 2);
  if (ypa == null) return { score: 0, ypa: null };
  let score;
  if (ypa <= 5.5) score = 3;
  else if (ypa <= 6.5) score = 2;
  else if (ypa <= 7.5) score = 1;
  else if (ypa <= 8.5) score = 0;
  else if (ypa <= 9.5) score = -1;
  else score = -2.5;
  if ((eff.sacksFor ?? 0) >= 4) score += 1;
  else if ((eff.sacksFor ?? 0) >= 2) score += 0.5;
  return { score, ypa };
}

function gradeSpecialTeams(specialTeams) {
  const lines = specialTeams ?? [];
  const fgMade = lines.reduce((s, l) => s + l.fgMade, 0);
  const fgAttempts = lines.reduce((s, l) => s + l.fgAttempts, 0);
  const puntAttempts = lines.reduce((s, l) => s + l.puntAttempts, 0);
  const puntNetYards = lines.reduce((s, l) => s + l.puntNetYards, 0);
  const fgPct = ratio(fgMade, fgAttempts, 2);
  const puntAvg = ratio(puntNetYards, puntAttempts, 1);
  if (fgPct == null && puntAvg == null) return { score: 0, hasData: false };
  let score = 0;
  if (fgPct != null) {
    if (fgPct >= 0.85) score += 1.5;
    else if (fgPct >= 0.65) score += 0.5;
    else score -= 1.5;
  }
  if (puntAvg != null) {
    if (puntAvg >= 42) score += 0.5;
    else if (puntAvg <= 33) score -= 0.5;
  }
  return { score, hasData: true, fgMade, fgAttempts, fgPct, puntAvg, puntAttempts };
}

function gradeOverall(unitScores, eff, result) {
  const values = Object.values(unitScores).map((u) => u.score);
  let score = values.reduce((a, b) => a + b, 0) / values.length;
  score += eff.turnoverMargin > 0 ? 0.5 : eff.turnoverMargin < 0 ? -0.5 : 0;
  if (result === 'L') score -= 0.5;
  else if (result === 'W') score += 0.25;
  return score;
}

// The unit whose grade deviated furthest from a "C" (score 0) - named in the
// OVERALL section's closing paragraph as the actual difference-maker, per
// the style guide's "weight it toward whichever unit determined the game's
// outcome" instruction.
function differenceMaker(unitScores) {
  const entries = Object.entries(unitScores);
  entries.sort((a, b) => Math.abs(b[1].score) - Math.abs(a[1].score));
  return entries[0];
}

// --- Half split, from real per-quarter points (quarterFlow has no yardage) ---

function halfSplit(quarterFlow) {
  const firstHalf = quarterFlow.filter((q) => q.quarter === 'Q1' || q.quarter === 'Q2');
  const secondHalf = quarterFlow.filter((q) => q.quarter !== 'Q1' && q.quarter !== 'Q2');
  const sum = (points, key) => points.reduce((s, q) => s + q[key], 0);
  return {
    usFirst: sum(firstHalf, 'usPoints'),
    oppFirst: sum(firstHalf, 'oppPoints'),
    usSecond: sum(secondHalf, 'usPoints'),
    oppSecond: sum(secondHalf, 'oppPoints'),
  };
}

// --- Report Card prose, one builder per fixed section ---

function rushOffenseBody(teamName, oppName, eff, grading, rushing) {
  const { ypc } = grading;
  const top = rushing[0];
  const headline = eff.rushAttempts ? `${teamName} ran for ${eff.rushingYards} yards on ${eff.rushAttempts} carries against ${oppName}.` : `${teamName} didn't get much of a ground game going against ${oppName}.`;
  const hook = ypc != null ? `That's ${ypc} yards a carry. Good number, right? Let's break it down.` : '';
  let adjusted = '';
  if (top && top.longest >= 15 && eff.rushAttempts > 1) {
    const strippedYards = eff.rushingYards - top.longest;
    const strippedAttempts = eff.rushAttempts - 1;
    const strippedYpc = ratio(strippedYards, strippedAttempts, 2);
    adjusted = ` Take out ${top.name}'s ${top.longest}-yard longest run and the rest of the carries produced ${strippedYards} yards on ${strippedAttempts} attempts - ${strippedYpc != null ? `${strippedYpc} yards a pop` : 'a much quieter clip'}.`;
  }
  const callouts = rushing
    .slice(0, 3)
    .map((r) => `${r.name} carried it ${r.carries} times for ${r.yards} yards${r.tds ? `, ${r.tds} TD` : ''}`)
    .join('; ');
  const calloutSentence = callouts ? ` On the ground: ${callouts}.` : '';
  return `${headline}${hook ? ` ${hook}` : ''}${adjusted}${calloutSentence} ${closingLine(letterGrade(grading.score), `${teamName}-rush-off-${eff.rushingYards}-${eff.rushAttempts}`)}`;
}

function passOffenseBody(teamName, oppName, eff, grading, passing) {
  const { ypa } = grading;
  const top = passing[0];
  const compPct = top ? pctRound(ratio(top.comp, top.att, 3)) : null;
  const headline = top
    ? `${top.name} finished ${top.comp}-of-${top.att} for ${top.yards} yards${top.tds ? `, ${top.tds} TD${top.tds === 1 ? '' : 's'}` : ''}${top.ints ? `, ${top.ints} INT${top.ints === 1 ? '' : 's'}` : ''}.${compPct != null ? ` That's a ${compPct}% completion rate.` : ''}`
    : `${teamName} didn't throw much against ${oppName}.`;
  const hook = ypa != null ? `${ypa} yards an attempt as a team - so what does that actually say about the passing game? Let's look closer.` : '';
  let adjusted = '';
  if (top && top.longest >= 25 && top.att > 1) {
    const strippedYards = top.yards - top.longest;
    const strippedAtt = top.att - 1;
    adjusted = ` Strip out ${top.name}'s ${top.longest}-yard longest completion and the rest of the night was ${strippedYards} yards on ${strippedAtt} attempts.`;
  }
  const sacksNote = eff.sacksAllowed >= 3 ? ` The line let ${eff.sacksAllowed} sacks through, which is on the offense too, not just the box score line.` : '';
  return `${headline}${hook ? ` ${hook}` : ''}${adjusted}${sacksNote} ${closingLine(letterGrade(grading.score), `${teamName}-pass-off-${eff.passingYards}-${eff.passAttempts}`)}`;
}

function rushDefenseBody(teamName, oppName, oppEff, grading) {
  const { ypc } = grading;
  const headline = oppEff.rushAttempts
    ? `${oppName} ran for ${oppEff.rushingYards} yards on ${oppEff.rushAttempts} carries against ${teamName}'s front.`
    : `${oppName} barely tried to run against ${teamName}.`;
  const hook = ypc != null ? `${ypc} yards allowed per carry - is that a problem? Depends on how you look at it.` : '';
  const benchmark = ypc != null ? (ypc <= 3.5 ? ' Anything under 3.5 a carry is a genuinely stout day up front.' : ypc >= 5.5 ? ' Anything over 5.5 a carry means the front seven lost the line of scrimmage more often than not.' : ' That sits right around the average defense allows on a given Saturday.') : '';
  return `${headline}${hook ? ` ${hook}` : ''}${benchmark} ${closingLine(letterGrade(grading.score), `${teamName}-rush-def-${oppEff.rushingYards}-${oppEff.rushAttempts}`)}`;
}

function passDefenseBody(teamName, oppName, oppEff, eff, grading) {
  const { ypa } = grading;
  const headline = oppEff.passAttempts
    ? `${oppName} threw for ${oppEff.passingYards} yards on ${oppEff.passAttempts} attempts against ${teamName}'s secondary.`
    : `${oppName} didn't need to throw much against ${teamName}.`;
  const hook = ypa != null ? `${ypa} yards allowed per attempt - so, good or bad? Let's put it in context.` : '';
  const benchmark = ypa != null ? (ypa <= 6.5 ? ' Under 6.5 a throw is a genuinely tight coverage day.' : ypa >= 9 ? ' Over 9 a throw means the secondary got exposed downfield more than once.' : ' That lands right around what an average pass defense gives up.') : '';
  const pressureNote = eff.sacksFor >= 2 ? ` The pass rush pitched in ${eff.sacksFor} sack${eff.sacksFor === 1 ? '' : 's'}, which is exactly the kind of pressure that keeps a secondary's job manageable.` : '';
  return `${headline}${hook ? ` ${hook}` : ''}${benchmark}${pressureNote} ${closingLine(letterGrade(grading.score), `${teamName}-pass-def-${oppEff.passingYards}-${oppEff.passAttempts}`)}`;
}

function specialTeamsBody(teamName, grading) {
  if (!grading.hasData) {
    return `${teamName}'s kicking and punting units barely factored into this one - no real field goal or punting workload to grade. Call it an incomplete rather than a real grade. ${closingLine('C', `${teamName}-st-incomplete`)}`;
  }
  const parts = [];
  if (grading.fgAttempts > 0) {
    parts.push(`went ${grading.fgMade}-of-${grading.fgAttempts} on field goals (${pctRound(grading.fgPct)}%)`);
  }
  if (grading.puntAttempts > 0) {
    parts.push(`averaged ${grading.puntAvg} net yards on ${grading.puntAttempts} punt${grading.puntAttempts === 1 ? '' : 's'}`);
  }
  const headline = `${teamName}'s special teams ${parts.join(' and ')}.`;
  const hook = 'So how much did that actually swing field position and points? A little, but it adds up over four quarters.';
  return `${headline} ${hook} ${closingLine(letterGrade(grading.score), `${teamName}-st-${grading.fgAttempts ?? 0}-${grading.puntAttempts ?? 0}`)}`;
}

function overallBody(teamName, oppName, result, score, margin, unitScores, split, eff) {
  const [diffUnit, diffGrading] = differenceMaker(unitScores);
  const resultClause = result === 'W' ? `beat ${oppName} ${score.us}-${score.opponent}` : result === 'L' ? `fell to ${oppName} ${score.opponent}-${score.us}` : `tied ${oppName} ${score.us}-${score.opponent}`;
  const halfClause = ` By half: ${split.usFirst}-${split.oppFirst} in the first, ${split.usSecond}-${split.oppSecond} in the second.`;
  const diffClause = ` The real story was ${diffUnit.toLowerCase()} - that unit's grade was the outlier, and it's what actually decided this one, not the other four.`;
  const turnoverClause =
    eff.turnoverMargin > 0
      ? ` Turnover margin finished +${eff.turnoverMargin}, which never hurts.`
      : eff.turnoverMargin < 0
        ? ` Turnover margin finished ${eff.turnoverMargin}, and that kind of margin costs teams games.`
        : '';
  const grade = letterGrade(gradeOverall(unitScores, eff, result));
  return `${teamName} ${resultClause}.${halfClause}${diffClause}${turnoverClause} ${closingLine(grade, `${teamName}-overall-${score.us}-${score.opponent}`)}`;
}

function upNextBody(teamName, nextGame, top25) {
  if (!nextGame) return `No game is currently on the docket for ${teamName} - check back once the schedule advances.`;
  const rankedEntry = top25?.teams?.find((t) => t.team.id === nextGame.opponentId);
  const opponentDesc = rankedEntry ? `No. ${rankedEntry.rank} ${nextGame.opponentName}` : (nextGame.opponentName ?? 'their next opponent');
  const locationLine = nextGame.isHome ? 'at home' : 'on the road';
  return `Up next: a Week ${nextGame.week + 1} matchup ${locationLine} against ${opponentDesc}.`;
}

export function buildPostgameArticles({ teamSpotlight, playerSpotlight, nextGame, top25, isByeWeek }) {
  const teamName = teamSpotlight.team.name.display;
  const game = teamSpotlight.game;
  const generatedNote = isByeWeek
    ? `${teamName} is on a bye this week - no game to grade or rewatch. Check back after the next kickoff.`
    : !game
      ? `${teamName} hasn't played a game yet this season - nothing to grade or rewatch until the opener.`
      : undefined;

  if (!game) {
    return { reportCard: null, rewatch: null, note: generatedNote };
  }

  const oppName = game.opponent.name ?? 'their opponent';
  const eff = game.efficiency;
  const oppEff = game.opponentEfficiency;
  const boxScore = playerSpotlight.boxScore ?? { passing: [], rushing: [], receiving: [], turnovers: [], defense: [], trenches: [], specialTeams: [] };

  const unitScores = {
    'RUSHING OFFENSE': gradeRushOffense(eff),
    'PASSING OFFENSE': gradePassOffense(eff, boxScore.passing[0]),
    'RUSHING DEFENSE': gradeRushDefense(oppEff),
    'PASSING DEFENSE': gradePassDefense(oppEff, eff),
    'SPECIAL TEAMS': gradeSpecialTeams(boxScore.specialTeams),
  };
  const split = halfSplit(game.quarterFlow);

  const sections = [
    { unit: 'RUSHING OFFENSE', grade: letterGrade(unitScores['RUSHING OFFENSE'].score), body: rushOffenseBody(teamName, oppName, eff, unitScores['RUSHING OFFENSE'], boxScore.rushing) },
    { unit: 'PASSING OFFENSE', grade: letterGrade(unitScores['PASSING OFFENSE'].score), body: passOffenseBody(teamName, oppName, eff, unitScores['PASSING OFFENSE'], boxScore.passing) },
    { unit: 'RUSHING DEFENSE', grade: letterGrade(unitScores['RUSHING DEFENSE'].score), body: rushDefenseBody(teamName, oppName, oppEff, unitScores['RUSHING DEFENSE']) },
    { unit: 'PASSING DEFENSE', grade: letterGrade(unitScores['PASSING DEFENSE'].score), body: passDefenseBody(teamName, oppName, oppEff, eff, unitScores['PASSING DEFENSE']) },
    { unit: 'SPECIAL TEAMS', grade: letterGrade(unitScores['SPECIAL TEAMS'].score), body: specialTeamsBody(teamName, unitScores['SPECIAL TEAMS']) },
    {
      unit: 'OVERALL',
      grade: letterGrade(gradeOverall(unitScores, eff, game.result)),
      body: overallBody(teamName, oppName, game.result, game.score, game.score.margin, unitScores, split, eff),
    },
  ];

  const reportCard = {
    title: `Report Card: ${teamName}'s ${game.score.us}-${game.score.opponent} ${game.result === 'W' ? 'win over' : game.result === 'L' ? 'loss to' : 'tie with'} ${oppName}`,
    sections,
    upNext: upNextBody(teamName, nextGame, top25),
  };

  const rewatch = buildRewatch({ teamName, oppName, game, boxScore, split, eff });

  return { reportCard, rewatch };
}

function buildRewatch({ teamName, oppName, game, boxScore, split, eff }) {
  const items = [];
  items.push(
    `${teamName} ${game.result === 'W' ? 'beat' : game.result === 'L' ? 'lost to' : 'tied'} ${oppName} ${game.score.us}-${game.score.opponent}${game.isHome ? ' at home' : ' on the road'}. Let's rewatch how it actually happened.`
  );

  for (const q of game.quarterFlow) {
    if (q.usPoints === 0 && q.oppPoints === 0) continue;
    items.push(`${q.quarter}: ${teamName} scored ${q.usPoints}, ${oppName} scored ${q.oppPoints}. Score after: ${q.usCumulative}-${q.oppCumulative}.`);
  }

  items.push(`By half, it was ${split.usFirst}-${split.oppFirst} before the break and ${split.usSecond}-${split.oppSecond} after it.`);

  const topRusher = boxScore.rushing[0];
  if (topRusher) {
    items.push(`${topRusher.name} led the ground game with ${topRusher.carries} carries for ${topRusher.yards} yards${topRusher.longest ? ` (long of ${topRusher.longest})` : ''}${topRusher.tds ? `, ${topRusher.tds} TD` : ''}.`);
  }
  const topPasser = boxScore.passing[0];
  if (topPasser) {
    items.push(`${topPasser.name} went ${topPasser.comp}-of-${topPasser.att} for ${topPasser.yards} yards${topPasser.tds ? `, ${topPasser.tds} TD` : ''}${topPasser.ints ? `, ${topPasser.ints} INT` : ''}.`);
  }
  const topReceiver = boxScore.receiving[0];
  if (topReceiver) {
    items.push(`${topReceiver.name} was the top target: ${topReceiver.catches} catches for ${topReceiver.yards} yards${topReceiver.longest ? `, long of ${topReceiver.longest}` : ''}.`);
  }
  const topDefender = boxScore.defense[0];
  if (topDefender) {
    items.push(`${topDefender.name} paced the defense with ${topDefender.tackles} tackles${topDefender.tfl ? `, ${topDefender.tfl} for loss` : ''}${topDefender.sacks ? `, ${topDefender.sacks} sack${topDefender.sacks === 1 ? '' : 's'}` : ''}.`);
  }
  if (boxScore.turnovers.length > 0) {
    const to = boxScore.turnovers[0];
    items.push(
      `${to.name} came up with a turnover - ${to.ints ? `${to.ints} interception${to.ints === 1 ? '' : 's'}` : ''}${to.ints && to.fumbleRec ? ' and ' : ''}${to.fumbleRec ? `${to.fumbleRec} fumble recover${to.fumbleRec === 1 ? 'y' : 'ies'}` : ''}.`
    );
  }
  if (eff.thirdDownAttempts >= 5) {
    items.push(`Third downs: ${pctRound(eff.thirdDownPct)}% conversion rate on ${eff.thirdDownAttempts} attempts - ${eff.thirdDownPct >= 0.45 ? 'a real strength' : eff.thirdDownPct <= 0.3 ? 'a genuine problem' : 'nothing to write home about'}.`);
  }
  if (eff.redzoneAttempts >= 1) {
    items.push(`Red zone trips: ${eff.redzoneTDs}-of-${eff.redzoneAttempts} for touchdowns.`);
  }
  if (boxScore.specialTeams.length > 0) {
    const st = boxScore.specialTeams[0];
    if (st.fgAttempts > 0) items.push(`${st.name} was ${st.fgMade}-of-${st.fgAttempts} on field goals, long of ${st.fgLongest}.`);
    else if (st.puntAttempts > 0) items.push(`${st.name} punted ${st.puntAttempts} time${st.puntAttempts === 1 ? '' : 's'} for a net average of ${ratio(st.puntNetYards, st.puntAttempts, 1)} yards.`);
  }

  const closingThought =
    game.result === 'W'
      ? `Enough went right to win - the box score backs that up even where the process wasn't perfect.`
      : game.result === 'L'
        ? `The numbers point to exactly where this one got away - worth watching for whether it's a one-week problem or a pattern.`
        : `A game that could have broken either way, and on this data, it did neither.`;

  return {
    title: `Things we learned rewatching ${teamName}'s ${game.score.us}-${game.score.opponent} ${game.result === 'W' ? 'win over' : game.result === 'L' ? 'loss to' : 'tie with'} ${oppName}`,
    items,
    closingThought,
  };
}

// --- LLM-backed sibling ---

function postgameArticleResponseSchema() {
  return {
    type: 'object',
    properties: {
      reportCard: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                unit: { type: 'string', enum: ['RUSHING OFFENSE', 'PASSING OFFENSE', 'RUSHING DEFENSE', 'PASSING DEFENSE', 'SPECIAL TEAMS', 'OVERALL'] },
                grade: { type: 'string' },
                body: { type: 'string' },
              },
              required: ['unit', 'grade', 'body'],
            },
          },
          upNext: { type: 'string' },
        },
        required: ['title', 'sections', 'upNext'],
      },
      rewatch: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          items: { type: 'array', items: { type: 'string' } },
          closingThought: { type: 'string' },
        },
        required: ['title', 'items', 'closingThought'],
      },
    },
    required: ['reportCard', 'rewatch'],
  };
}

export async function generatePostgameArticlesLLM({ sources, dataContext }) {
  const artifactInstructions = [
    'Write BOTH postgame article formats defined in the style guide above, for the user\'s own team\'s game this week: the "Report Card" (six fixed sections in the exact order RUSHING OFFENSE, PASSING OFFENSE, RUSHING DEFENSE, PASSING DEFENSE, SPECIAL TEAMS, OVERALL, each with a letter grade like "B+" and a 150-350 word justification, plus an UP NEXT closer) and the "Numbered Rewatch" (a numbered list of real, data-grounded beats walking through the game roughly in order, ending with a short closing-thought paragraph - not a forced conclusion).',
    'Grades should follow the guide\'s heuristic (A = clearly won the matchup, F = lost it badly / turnovers or breakdown cost points) and should be internally consistent with the real numbers in the DATA section - do not assign a grade the data contradicts.',
    'The OVERALL section is not a mechanical average of the other five - weight it toward whichever unit actually determined the outcome and say so explicitly, per the style guide.',
    'The Numbered Rewatch should be as long as the real data actually supports - typically 10-16 items grounded in real quarter-by-quarter score movement and real player stat lines. Do not pad it with invented plays to hit a higher count.',
    'If this is a bye week or no game has been played yet, do not attempt either format - that case is handled outside this call.',
    'dataContext.nextGame.displayWeek (if present) is already the correct week number to print in the UP NEXT section - use that exact number as-is, do not use dataContext.nextGame.week (an internal index) and do not add or subtract anything yourself.',
    'VARIETY IS REQUIRED, NOT OPTIONAL: the self-interrupting "So, a [grade]? Yes." rhetorical device from the style guide\'s Voice & Tone section must not appear as the closing line of every one of the six Report Card sections - use it in at most one or two sections total, and use a genuinely different closing device (see the style guide\'s list of alternatives) for the rest. The same instruction applies to the grade-justification hook that opens each section\'s reasoning - do not open all six sections with the same rhetorical shape. Sections should read like six different paragraphs from a real writer, not one template applied six times.',
  ].join('\n');

  const outputContractDescription =
    'Return {"reportCard": {"title": "...", "sections": [{"unit": "RUSHING OFFENSE", "grade": "B+", "body": "..."}, ...all six in fixed order...], "upNext": "..."}, "rewatch": {"title": "...", "items": ["...", ...], "closingThought": "..."}}.';

  // The model has proven unreliable at the "add 1 to this index" arithmetic
  // a plain textual instruction asks for (confirmed: every generated UP NEXT
  // week number came out exactly one low) - so the display-ready number is
  // computed here in code and handed over pre-solved instead, alongside
  // (not replacing) the raw field other prompts/instructions may still rely on.
  const patchedDataContext = dataContext.nextGame
    ? { ...dataContext, nextGame: { ...dataContext.nextGame, displayWeek: dataContext.nextGame.week + 1 } }
    : dataContext;

  const { systemPrompt, userPrompt } = assemblePostgameArticlePrompt({ sources, dataContext: patchedDataContext, artifactInstructions, outputContractDescription });
  const result = await generateJSON({ systemPrompt, userPrompt, responseSchema: postgameArticleResponseSchema() });

  return { reportCard: result.reportCard, rewatch: result.rewatch };
}
