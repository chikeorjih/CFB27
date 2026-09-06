// Generates a weekly "GameDay Final" panel-show script for the Gameday
// page - a multi-persona conversation (not a single take each, like the
// Pundits Desk) that recaps the week the way a real studio show would:
// game of the week, a conference-strength debate, a survive-and-advance
// segment, a dark-horse/playoff-picture segment, and a sign-off.
//
// This is deliberately built the same way pundits.js is: a pool of
// candidate segments, each gated by whether the data actually supports it
// this week (no faller in the Top 25? skip the survive-and-advance beat),
// with seeded phrase variety so the show doesn't read identically when the
// same situation recurs. See the extension point at the bottom of this file
// for how a future LLM-backed version of this same function would work.

import { pick, headlineStatLine } from './pundits.js';
import { generateJSON } from './llm/index.js';
import { assembleNarrativePrompt } from './llm/promptAssembly.js';

function formatPct(pct) {
  if (pct == null) return '—';
  return `${Math.round(pct * 100)}%`;
}

function biggestRiser(top25) {
  return top25.teams.filter((t) => t.movement != null && t.movement > 0).sort((a, b) => (b.movement ?? 0) - (a.movement ?? 0))[0] ?? null;
}

function biggestFaller(top25) {
  return top25.teams.filter((t) => t.movement != null && t.movement < 0).sort((a, b) => (a.movement ?? 0) - (b.movement ?? 0))[0] ?? null;
}

const KIRK = { personaId: 'analyst', speaker: 'Rece Davis' };
const MARCUS = { personaId: 'trenches', speaker: 'Marcus Spears' };
const PAUL = { personaId: 'skeptic', speaker: 'Paul Finebaum' };
const JORDAN = { personaId: 'insider', speaker: 'Desmond Howard' };

function say(persona, text) {
  return { speaker: persona.speaker, personaId: persona.personaId, text };
}

// ------------------------------ Segment: Game of the Week ------------------

function buildGameRecapSegment(seedBase, teamName, team, game, playerSpotlight) {
  if (!game) {
    return {
      id: 'game-recap',
      heading: 'The Game of the Week',
      lines: [say(KIRK, `Welcome back to GameDay Final. ${teamName} hasn't taken the field yet this season, so we'll pick this up once there's actually a game to break down.`)],
    };
  }

  const eff = game.efficiency;
  const opp = game.opponentEfficiency;
  const won = game.result === 'W';
  const margin = Math.abs(game.score.margin);
  const isSEC = team.conference === 'SEC';

  const opener = pick(`${seedBase}-show-open`, [
    `Welcome back to GameDay Final, everyone. Let's dive right into the game everyone around ${teamName} is talking about: ${teamName} against ${game.opponent.name}. Final, ${game.score.us}-${game.score.opponent}.`,
    `We've got a loaded show, but let's start where everybody's asking questions - ${teamName} and ${game.opponent.name}. ${won ? teamName : game.opponent.name} walks away with it, ${game.score.us}-${game.score.opponent}.`,
    `Big Saturday to unpack. Top of the show: ${teamName} taking on ${game.opponent.name}, and it ${margin <= 7 ? 'came right down to the wire' : "wasn't as close as some people expected"}.`,
  ]);

  const trenchLine = (eff.sacksFor ?? 0) >= 3
    ? pick(`${seedBase}-show-trench-dline`, [
        `Rece, it was the trenches, plain and simple. ${eff.sacksFor} sacks - ${teamName}'s front was setting the edge and living in the backfield all night. That's not a stat, that's a whooping.`,
        `Start up front, Rece. ${eff.sacksFor} sacks means that front seven flat out won the game before the box score even mattered.`,
      ])
    : (eff.sacksAllowed ?? 0) >= 3
      ? pick(`${seedBase}-show-trench-oline`, [
          `Gotta keep it a hundred, Rece - ${eff.sacksAllowed} sacks allowed means the O-line got bullied out there tonight. Hard conversation in that room this week.`,
          `I'll say it plain - ${eff.sacksAllowed} sacks allowed is on the offensive line, full stop. Can't protect the quarterback like that and expect to win consistently.`,
        ])
      : pick(`${seedBase}-show-trench-general`, [
          `Rece, it was about who wanted it more up front. ${won ? teamName : game.opponent.name} controlled the line of scrimmage, and you could see the fatigue setting in on the other sideline by the fourth quarter.`,
          `For me it always starts in the trenches, and ${won ? teamName : game.opponent.name} won that battle Saturday. Everything else on the stat sheet flows from there.`,
          `Rece, gap integrity was the story nobody's talking about. ${won ? teamName : game.opponent.name} controlled the line all four quarters, and that's grown man football.`,
        ]);

  const skepticLine = !won && isSEC
    ? pick(`${seedBase}-show-skeptic-secloss`, [
        `I'm not going to sugarcoat it - this is an unmitigated disaster for an SEC program. ${teamName} lost ${game.score.opponent}-${game.score.us}, and the SEC doesn't grade on a curve.`,
        `No spin on this one, Rece. ${teamName} lost ${game.score.opponent}-${game.score.us}, and for a program that's supposed to represent the SEC, that's an embarrassment.`,
      ])
    : !won
      ? pick(`${seedBase}-show-skeptic-loss`, [
          `Right on schedule, honestly. ${teamName} losing ${game.score.opponent}-${game.score.us} is exactly the kind of result I've been flagging.`,
          `I called this one coming, Rece. ${teamName} dropping this ${game.score.opponent}-${game.score.us} isn't a shock if you were watching closely.`,
        ])
      : margin <= 10
        ? pick(`${seedBase}-show-skeptic-close`, [
            `Fine, ${teamName} won. But needing until the final whistle to shake ${game.opponent.name} isn't something to celebrate - that's a warning sign.`,
            `A win's a win, but let's not pretend that margin against ${game.opponent.name} is anything to hang your hat on. That gets you beat down the road.`,
          ])
        : pick(`${seedBase}-show-skeptic-blowout`, [
            `${teamName} took care of business, sure, but let's not pretend beating ${game.opponent.name} tells us much of anything. I want to see it against somebody real.`,
            `Nobody's handing out style points for that one. ${teamName} beat a team it was supposed to beat. Ask me again after a real test.`,
          ]);

  const jordanLine = playerSpotlight.spotlight
    ? pick(`${seedBase}-show-jordan-player`, [
        `Can we talk about ${playerSpotlight.spotlight.name} for a second? ${headlineStatLine(playerSpotlight.spotlight)} - that man is a straight-up playmaker, and performances like that are exactly why I love this sport.`,
        `The name I'm walking away with is ${playerSpotlight.spotlight.name}. ${headlineStatLine(playerSpotlight.spotlight)} - that's speed and swagger on tape, hahaha!`,
      ])
    : pick(`${seedBase}-show-jordan-discipline`, [
        `What stood out to me was the discipline. ${formatPct(eff.thirdDownPct)} on third down${opp ? ` against ${formatPct(opp.thirdDownPct)} for the other side` : ''} - that's the kind of execution that shows up on tape all season.`,
        `Nobody's talking about it, but ${formatPct(eff.thirdDownPct)} on third down is a quietly great number. That's the sign of a team that's got its identity figured out.`,
      ]);

  return {
    id: 'game-recap',
    heading: 'The Game of the Week',
    lines: [
      say(KIRK, opener),
      say(MARCUS, trenchLine),
      say(KIRK, pick(`${seedBase}-show-kirk-handoff-paul`, [
        `Paul, you watched the tape too. What's the headline for you?`,
        `Paul, what jumped out at you on film?`,
      ])),
      say(PAUL, skepticLine),
      say(JORDAN, jordanLine),
    ],
  };
}

// On the user's own bye week there's no game of theirs to recap - the show
// opens instead on a notable result from around the country that week (see
// the weeklyGamesWeek comment in build.js for which week that data comes
// from on a bye), read through each persona's own established lens (same
// idea as the main buildGameRecapSegment below, and buildByeWeekPunditTakes
// in pundits.js): Marcus takes the trenches angle on the notable game, Paul
// takes the current Top 25 board itself (independent of any one game - true
// to his conference-supremacy fixation), Desmond takes the scoring/playmaker
// angle. A separate segment builder rather than a branch inside
// buildGameRecapSegment, so the normal (non-bye) game-recap path is
// completely untouched by this existing at all.
function buildByeWeekRecapSegment(seedBase, teamName, weeklyGames, top25) {
  const notableGame = weeklyGames.length > 0 ? [...weeklyGames].sort((a, b) => (b.winnerEfficiency.totalYards ?? 0) - (a.winnerEfficiency.totalYards ?? 0))[0] : null;
  const secCount = top25.teams.filter((t) => t.team.conference === 'SEC').length;

  const opener = pick(`${seedBase}-bye-show-open`, [
    `Welcome back to GameDay Final. ${teamName} is on a bye this week, so let's turn to what happened everywhere else.`,
    `${teamName} gets the week off, which means the rest of the country takes center stage on tonight's show.`,
  ]);

  const paulLine = pick(`${seedBase}-bye-show-paul`, [
    `A bye week doesn't change the board, Rece - ${secCount} SEC teams in this week's Top 25, same as it's been all year.`,
    `While ${teamName}'s off, the only story that matters to me is ${secCount} SEC teams still ranked. That doesn't take a week off.`,
  ]);

  if (!notableGame) {
    return {
      id: 'game-recap',
      heading: 'Around the Country',
      lines: [
        say(KIRK, opener),
        say(PAUL, paulLine),
        say(JORDAN, pick(`${seedBase}-bye-show-jordan-quiet`, [
          `Quiet week out there, but that just means somebody's due for a big one once the slate turns back over, hahaha!`,
          `Nothing jumping off the board for me this week - but I'll take the week off from looking for the next star too.`,
        ])),
      ],
    };
  }

  const trenchLine = pick(`${seedBase}-bye-show-trench`, [
    `${notableGame.winner.name.display} controlled the line of scrimmage all night against ${notableGame.loser.name.display} - that's the game I'd point people to this week.`,
    `Keep an eye on ${notableGame.winner.name.display} - handling ${notableGame.loser.name.display} ${notableGame.winnerScore}-${notableGame.loserScore} was the most complete performance around the country this week.`,
  ]);

  return {
    id: 'game-recap',
    heading: 'Around the Country',
    lines: [
      say(KIRK, opener),
      say(MARCUS, trenchLine),
      say(KIRK, pick(`${seedBase}-bye-show-kirk-handoff`, [
        `Paul, anything change your mind with a week like this?`,
        `Paul, does a week like this move the needle for you at all?`,
      ])),
      say(PAUL, paulLine),
      say(JORDAN, pick(`${seedBase}-bye-show-jordan`, [
        `${notableGame.winnerScore} points for ${notableGame.winner.name.display} - that's the kind of performance that gets people talking on a bye week, hahaha!`,
        `Nothing wrong with ${notableGame.winner.name.display} putting on a show while we wait on ${teamName} to get back at it.`,
      ])),
    ],
  };
}

// ------------------------- Segment: Conference Debate -----------------------

function buildConferenceDebateSegment(seedBase, top25) {
  const secCount = top25.teams.filter((t) => t.team.conference === 'SEC').length;
  const michigan = top25.teams.find((t) => t.team.name.display === 'Michigan');

  return {
    id: 'conference-debate',
    heading: 'Conference Power Rankings',
    lines: [
      say(KIRK, pick(`${seedBase}-show-kirk-conf-open`, [
        `Let's zoom out. Paul, looking at the board this week, who's playing the toughest football in the country?`,
        `Let's talk bigger picture. Paul, who's got the toughest road in the country right now?`,
      ])),
      say(PAUL, pick(`${seedBase}-show-sec`, [
        `It has to be the SEC, Rece. ${secCount} teams in this week's Top 25 - that's not bias, that's just where the depth is. Everyone else is auditioning for second place.`,
        `Come on. ${secCount} SEC teams ranked this week and somehow this is still a debate? The eye test and the board agree for once.`,
      ])),
      say(MARCUS, pick(`${seedBase}-show-marcus-conf`, [
        `I'll give Paul the depth argument, but for me it's simple - whoever's winning in the trenches on a given Saturday is the tougher conference that week. Doesn't matter what's on the jersey.`,
        `Depth's one thing, but show me the fronts. Whoever's got the nastiest offensive and defensive lines top to bottom, that's my measuring stick, conference logo or not.`,
      ])),
      say(JORDAN, michigan
        ? pick(`${seedBase}-show-jordan-conf`, [
            `And don't sleep on the Big Ten - Michigan's sitting at No. ${michigan.rank} right now, and that conference has been battle-tested all year. Cold-weather football in November is a different animal.`,
            `I'll throw the Big Ten in the mix too - Michigan at No. ${michigan.rank}, playing physical football in bad weather. That's exactly the resume that holds up in the playoff.`,
          ])
        : pick(`${seedBase}-show-jordan-conf-generic`, [
            `Whatever conference it ends up being, it's going to come down to who's still standing healthy in November. That's the real test, not September rankings.`,
            `Rankings this early are a snapshot, not the whole picture. Ask me again once everybody's played in the cold with bodies banged up.`,
          ])),
    ],
  };
}

// ---------------------- Segment: Survive and Advance ------------------------

function buildSurviveAdvanceSegment(seedBase, faller) {
  if (!faller) return null;
  return {
    id: 'survive-advance',
    heading: 'Survive and Advance',
    lines: [
      say(KIRK, `${faller.team.name.display} dropped ${Math.abs(faller.movement ?? 0)} spot${Math.abs(faller.movement ?? 0) === 1 ? '' : 's'} this week. Desmond, did they get exposed, or was this just a rough Saturday?`),
      say(JORDAN, pick(`${seedBase}-show-jordan-faller`, [
        `A little of both, honestly. You saw some real cracks, but good teams find a way to win ugly on their bad days - and if they clean up the tape, this is a blip, not a trend.`,
        `I think it's a wake-up call more than a crisis. Nobody plays a perfect season. The question is how they respond to seeing that on film this week.`,
      ])),
      say(PAUL, pick(`${seedBase}-show-paul-faller`, [
        `I'll be blunter than Desmond - this is exactly the kind of week that exposes a resume that was thinner than the ranking suggested. The board doesn't lie for long.`,
        `Chalk it up to a trap-game spot if you want, but the committee is watching every result right now. One more week like that and the conversation changes fast.`,
      ])),
    ],
  };
}

// -------------------------- Segment: Dark Horse Watch ------------------------

function buildDarkHorseSegment(seedBase, riser) {
  if (!riser) return null;
  return {
    id: 'dark-horse',
    heading: 'Dark Horse Watch',
    lines: [
      say(KIRK, pick(`${seedBase}-show-kirk-darkhorse-open`, [
        `Marcus, who's the team making a move that people should be paying more attention to?`,
        `Marcus, give me your under-the-radar team right now - who's rising and nobody's noticed yet?`,
      ])),
      say(MARCUS, pick(`${seedBase}-show-marcus-riser`, [
        `Keep an eye on ${riser.team.name.display}. Jumped ${riser.movement} spots this week, and it's not a fluke - that's a team playing physical, complementary football right now.`,
        `${riser.team.name.display}, no question. ${riser.movement}-spot climb, and it's earned - they're winning up front and it shows.`,
      ])),
      say(PAUL, pick(`${seedBase}-show-paul-riser`, [
        `The resume still needs work before I'm fully bought in on ${riser.team.name.display}, but purely on the eye test, nobody wants to see them on the schedule right now.`,
        `I'm not crowning ${riser.team.name.display} off one good week, but I'll say this - I wouldn't want to be their next opponent.`,
      ])),
      say(JORDAN, pick(`${seedBase}-show-jordan-riser`, [
        `And that's exactly the kind of team that plays spoiler in November. Speed, physicality, playing with a chip on their shoulder - that combination travels.`,
        `That's the team nobody wants on their side of the bracket. Playing angry, playing fast - that's a dangerous combination this time of year.`,
      ])),
    ],
  };
}

// ------------------------------ Segment: Sign-off ---------------------------

function buildSignOffSegment(seedBase, teamName, nextGame) {
  const helmetSticker = pick(`${seedBase}-show-sticker`, [
    `Before we go - stick around, because we're handing out this week's Helmet Stickers next, and it's a good crop from around the country.`,
    `Last thing before we go - the Helmet Stickers are coming up next, and the crew did not agree on all four this week.`,
  ]);

  const lookahead = nextGame
    ? pick(`${seedBase}-show-lookahead`, [
        `Up next for ${teamName}: ${nextGame.opponentName}${nextGame.isHome ? ' at home' : ' on the road'}. We'll have the full scouting report right here next week.`,
        `${teamName} turns the page to ${nextGame.opponentName}${nextGame.isHome ? ' at home' : ' on the road'} next. Don't miss the breakdown right here.`,
      ])
    : `We'll see what's next for ${teamName} once the schedule updates. Until then, that's GameDay Final.`;

  return {
    id: 'sign-off',
    heading: "Helmet Stickers & What's Next",
    lines: [say(KIRK, helmetSticker), say(KIRK, lookahead)],
  };
}

// ------------------------------ Helmet Stickers -----------------------------
// Each persona hands out their own weekly standout TEAM - not the user's
// franchise team specifically, but pulled from every published game across
// the whole league that week (buildWeeklyGameResults in src/build.js reads
// Team/SeasonGame/TeamStats league-wide, since that data already exists in
// the snapshot; individual player box scores are only ever resolved for the
// user's own roster - see buildPlayerSpotlight - so player-level picks for
// *other* teams aren't possible without extending the parser to pull every
// FBS roster's game logs, which isn't worth the build-time cost for this).
// Each persona's metric is different so the four picks naturally land on
// different teams most weeks; a dedup pass guarantees no repeats outright.
function bestUnused(games, usedIds, scoreFn) {
  let best = null;
  let bestScore = -Infinity;
  for (const g of games) {
    if (usedIds.has(g.winner.id)) continue;
    const score = scoreFn(g);
    if (score > bestScore) {
      best = g;
      bestScore = score;
    }
  }
  return best ?? games[0] ?? null; // pool exhausted (very sparse week) - reuse rather than drop a persona
}

function buildHelmetStickers(seedBase, weeklyGames) {
  if (!weeklyGames.length) return [];

  const usedIds = new Set();
  const stickers = [];

  function crown(persona, candidate, statLine, reasonVariants) {
    if (!candidate) return;
    usedIds.add(candidate.winner.id);
    stickers.push({
      personaId: persona.personaId,
      speaker: persona.speaker,
      teamName: candidate.winner.name.display,
      teamShort: candidate.winner.name.short,
      colors: candidate.winner.colors,
      statLine,
      reason: pick(`${seedBase}-sticker-${persona.personaId}`, reasonVariants),
    });
  }

  // Rece - eye test: the most complete winning performance, total yards.
  const kirkPick = bestUnused(weeklyGames, usedIds, (g) => g.winnerEfficiency.totalYards ?? 0);
  if (kirkPick) {
    crown(KIRK, kirkPick, `${kirkPick.winnerEfficiency.totalYards ?? '—'} total yds, won by ${kirkPick.margin}`, [
      `Complete team win - offense, defense, no phase left behind. That's the standard I grade against.`,
      `Efficient from snap one. That's what a fully in-sync football team looks like on tape.`,
    ]);
  }

  // Marcus - trenches: most rushing yards from a winning team that week.
  const marcusPick = bestUnused(weeklyGames, usedIds, (g) => g.winnerEfficiency.rushingYards ?? 0);
  if (marcusPick) {
    crown(MARCUS, marcusPick, `${marcusPick.winnerEfficiency.rushingYards ?? '—'} rushing yds`, [
      `Line of scrimmage, every single snap. That's grown man football, and that's how you win games.`,
      `Ground and pound, wore the defense down all four quarters. Respect the trenches.`,
    ]);
  }

  // Paul - skeptical: only impressed by a real upset (a lower-or-unranked
  // team beating a higher-ranked one); otherwise the least-sloppy ranked win.
  const upsets = weeklyGames.filter((g) => {
    const wRank = g.winner.polls.cfp.rank ?? g.winner.polls.coaches.rank;
    const lRank = g.loser.polls.cfp.rank ?? g.loser.polls.coaches.rank;
    return lRank != null && (wRank == null || wRank > lRank);
  });
  const rankedWins = weeklyGames.filter((g) => (g.winner.polls.cfp.rank ?? g.winner.polls.coaches.rank) != null);
  const paulPool = upsets.length ? upsets : rankedWins.length ? rankedWins : weeklyGames;
  const paulPick = bestUnused(paulPool, usedIds, (g) => {
    if (upsets.length) return 99 - (g.loser.polls.cfp.rank ?? g.loser.polls.coaches.rank ?? 99);
    return -g.margin;
  });
  if (paulPick) {
    crown(PAUL, paulPick, `${paulPick.winnerScore}-${paulPick.loserScore} over ${paulPick.loser.name.display}`, [
      `Beating a team like that on a given Saturday is beating a team like that. I'll give credit where it's earned.`,
      `Say what you want about the rest of the slate, that's a real result against real competition.`,
    ]);
  }

  // Desmond - explosive offense: most points scored by a winning team.
  const jordanPick = bestUnused(weeklyGames, usedIds, (g) => g.winnerScore);
  if (jordanPick) {
    crown(JORDAN, jordanPick, `${jordanPick.winnerScore} points`, [
      `That's pure speed and swagger. Fun to watch, impossible to game-plan for, hahaha!`,
      `Score like that, you're not just winning - you're putting on a show. Give me that offense every week.`,
    ]);
  }

  return stickers;
}

export function buildRecapShow({ top25, teamSpotlight, playerSpotlight, recruiting, nextGame, weeklyGames, isByeWeek }) {
  const seedBase = teamSpotlight.snapshotId;
  const teamName = teamSpotlight.team.name.display;
  const team = teamSpotlight.team;
  const game = teamSpotlight.game;
  const faller = biggestFaller(top25);
  const riser = biggestRiser(top25);

  const segments = [
    isByeWeek ? buildByeWeekRecapSegment(seedBase, teamName, weeklyGames ?? [], top25) : buildGameRecapSegment(seedBase, teamName, team, game, playerSpotlight),
    buildConferenceDebateSegment(seedBase, top25),
    buildSurviveAdvanceSegment(seedBase, faller),
    buildDarkHorseSegment(seedBase, riser),
    buildSignOffSegment(seedBase, teamName, nextGame),
  ].filter(Boolean);

  const helmetStickers = buildHelmetStickers(seedBase, weeklyGames ?? []);

  return { title: 'GameDay Final', segments, helmetStickers };
}

// --- LLM-backed sibling ---
// Same output shape as buildRecapShow above (`{ title, segments,
// helmetStickers }` - top25Ticker is added separately by build.js/
// generateNarratives.js either way, it's pure formatting of already-real
// data, not narrative). This is where the storytelling instructions' "Big
// Three" selection (one macro + one micro + one personnel/coaching angle,
// each its own segment) and counter-narrative filter actually get invoked -
// recap-show is the one artifact structured enough to hold a full angle
// catalog as distinct, headed segments.
// `speaker` is deliberately NOT part of what the model returns for lines/
// helmetStickers below - only personaId (a fixed enum) is. A JSON schema
// can constrain personaId to one of 4 values, but it can't cross-validate
// that whichever speaker name the model also writes actually matches that
// personaId, and in testing it didn't always: one real response tagged a
// Desmond Howard line with personaId "trenches" (Marcus's id), which would have
// rendered with the wrong headshot/color in the UI. Deriving speaker from
// personaId programmatically after the fact removes that failure mode
// entirely instead of just hoping the model keeps them in sync.
const PERSONA_SPEAKER_BY_ID = { analyst: KIRK.speaker, trenches: MARCUS.speaker, skeptic: PAUL.speaker, insider: JORDAN.speaker };

const RECAP_SHOW_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    segments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          heading: { type: 'string' },
          lines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                personaId: { type: 'string', enum: ['analyst', 'trenches', 'skeptic', 'insider'] },
                text: { type: 'string' },
              },
              required: ['personaId', 'text'],
            },
          },
        },
        required: ['id', 'heading', 'lines'],
      },
    },
    helmetStickers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          personaId: { type: 'string', enum: ['analyst', 'trenches', 'skeptic', 'insider'] },
          teamName: { type: 'string' },
          teamShort: { type: 'string' },
          colors: {
            type: 'object',
            properties: { primary: { type: 'string' }, secondary: { type: 'string' } },
            required: ['primary', 'secondary'],
          },
          statLine: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['personaId', 'teamName', 'teamShort', 'colors', 'statLine', 'reason'],
      },
    },
  },
  required: ['title', 'segments', 'helmetStickers'],
};

export async function generateRecapShowLLM({ sources, dataContext }) {
  const artifactInstructions = [
    'You are writing the "GameDay Final" panel show script - a multi-persona conversation among the four personas (not one take each like the Pundits Desk), the way a real studio show would break down the week.',
    'A loose structural/tone example is below - vary it, do not follow it strictly, and use only the real data provided, never anything from the example itself:',
    '',
    sources.recapTemplate,
    '',
    'Apply the storytelling instructions\' "Big Three" rule: produce exactly one macro-level segment (a "Paper Tiger vs. Battle-Tested" playoff debate, a "Structural Rebuild vs. Blue-Blood Decay" angle, or an "Out-of-Nowhere Heisman Campaign" angle - whichever the real data actually supports this week), exactly one micro-level segment (a schematic mismatch, a trap-game/look-ahead angle, or a hostile-environment angle - again, whichever the data supports), and exactly one personnel/coaching segment (a depth-chart "next man up" angle grounded in the real injuries/roster data, or a coaching-tenure angle if no injury applies). Skip an angle entirely rather than force one the data does not support.',
    'Each of those three segments needs its own heading naming the angle and 3-6 lines of real back-and-forth between at least two different personas - not a monologue.',
    'Also include a natural opening "game of the week" segment recapping the spotlighted game, and a short sign-off segment teasing what is next.',
    'Apply the counter-narrative filter throughout: every positive storyline needs a paired real negative metric from the data.',
    'helmetStickers: each of the 4 personas independently picks ONE standout TEAM from anywhere in the real data provided (the spotlighted team, a Top 25 team, or a team from otherNotableResultsThisWeek) - not necessarily the same team as each other, and not necessarily the spotlighted team. Use that team\'s real name/short/colors from the data. statLine is a short real stat line justifying the pick (e.g. "41-21, 512 total yds"). reason is 1-2 sentences in that persona\'s voice.',
    dataContext.isByeWeek
      ? 'This is a BYE WEEK for the spotlighted team - dataContext.game is null and MUST stay that way; do not invent a game for them. Replace the opening "game of the week" segment with one about the bye itself: acknowledge the team is off, then have each of the four personas react through their own established lens to something else real in the data (otherNotableResultsThisWeek, top25, or nextGame) - not the same point restated four times. The Big Three macro/micro/personnel segments should draw on national storylines (Top 25 movement, other real results) rather than the spotlighted team\'s own game, since there is none this week.'
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const outputContractDescription =
    'Return {"title": "GameDay Final", "segments": [...], "helmetStickers": [...]} exactly as described above. Each line/pick only needs personaId, not a speaker name field - that is added programmatically from personaId. Do not include a top25Ticker field - that is added separately.';

  const { systemPrompt, userPrompt } = assembleNarrativePrompt({ sources, dataContext, artifactInstructions, outputContractDescription });
  const result = await generateJSON({ systemPrompt, userPrompt, responseSchema: RECAP_SHOW_RESPONSE_SCHEMA });

  return {
    title: result.title,
    segments: result.segments.map((segment) => ({
      id: segment.id,
      heading: segment.heading,
      lines: segment.lines.map((line) => ({ personaId: line.personaId, speaker: PERSONA_SPEAKER_BY_ID[line.personaId], text: line.text })),
    })),
    helmetStickers: result.helmetStickers.map((sticker) => ({
      personaId: sticker.personaId,
      speaker: PERSONA_SPEAKER_BY_ID[sticker.personaId],
      teamName: sticker.teamName,
      teamShort: sticker.teamShort,
      colors: sticker.colors,
      statLine: sticker.statLine,
      reason: sticker.reason,
    })),
  };
}
