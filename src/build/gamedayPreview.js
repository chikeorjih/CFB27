// Generates the Gameday Preview page's content: a short forward-looking
// panel script (what to watch for this week), crew predictions for the
// user's team's next (not yet played) game, and crew predictions for the
// single biggest matchup happening around the country that week. This is
// the one forward-looking area of the app; everything else (pundits.js,
// recapShow.js) narrates games that have already happened.

import { pick } from './pundits.js';
import { generateJSON } from './llm/index.js';
import { assembleNarrativePrompt } from './llm/promptAssembly.js';

const KIRK = { personaId: 'analyst', speaker: 'Rece Davis' };
const MARCUS = { personaId: 'trenches', speaker: 'Marcus Spears' };
const PAUL = { personaId: 'skeptic', speaker: 'Paul Finebaum' };
const JORDAN = { personaId: 'insider', speaker: 'Desmond Howard' };
const PERSONAS = [KIRK, MARCUS, PAUL, JORDAN];

function say(persona, text) {
  return { speaker: persona.speaker, personaId: persona.personaId, text };
}

function rankOf(team) {
  return team.polls.cfp.rank ?? team.polls.coaches.rank ?? team.polls.media.rank ?? null;
}

function winPct(team) {
  const { wins, losses, ties } = team.record;
  const total = wins + losses + ties;
  return total > 0 ? wins / total : 0;
}

function makePick(seedBase, persona, team, reasonVariants) {
  return {
    personaId: persona.personaId,
    speaker: persona.speaker,
    teamId: team.id,
    teamName: team.name.display,
    teamShort: team.name.short,
    colors: team.colors,
    reason: pick(`${seedBase}-${persona.personaId}`, reasonVariants),
  };
}

// The generic prediction core, shared by both the user's own game and the
// national "big game of the week" (no bias toward either side in that
// case). `homerTeamId`, when set, gives Marcus his usual bias toward the
// dynasty team he's covering, unless the talent gap is too real to ignore -
// he's still an outside analyst, never a member of that team, so the
// generated text should read as a confident pick, not a claim of
// ownership. When null he falls back to a neutral trenches read (offense-
// vs-defense edge) that doesn't favor either side.
export function buildMatchupPicks({ seedBase, teamA, teamB, isHomeA, homerTeamId }) {
  const homeTeam = isHomeA ? teamA : teamB;
  const picks = [];

  // Rece - eye test: overall team rating.
  const kirkWinner = (teamA.ratings.overall ?? 0) >= (teamB.ratings.overall ?? 0) ? teamA : teamB;
  picks.push(
    makePick(seedBase, KIRK, kirkWinner, [
      `Rosters don't lie. ${kirkWinner.name.display} grades out ahead here, and that's where I'm leaning.`,
      `The talent gap on paper favors ${kirkWinner.name.display}. I'll trust the tape until something changes my mind.`,
    ])
  );

  // Marcus - homer when one side is "his" team (biased unless the gap is
  // real), otherwise a neutral trenches read: whichever team's offense
  // rating beats the other's defense rating by more.
  let marcusWinner;
  let marcusReasonVariants;
  if (homerTeamId != null) {
    const myTeam = teamA.id === homerTeamId ? teamA : teamB;
    const otherTeam = teamA.id === homerTeamId ? teamB : teamA;
    const overallGap = (otherTeam.ratings.overall ?? 0) - (myTeam.ratings.overall ?? 0);
    marcusWinner = overallGap >= 8 ? otherTeam : myTeam;
    marcusReasonVariants =
      marcusWinner.id === myTeam.id
        ? [
            `I'm riding with ${marcusWinner.name.display} until somebody proves they can beat them in the trenches. Show me otherwise.`,
            `Not overthinking this one - ${marcusWinner.name.display} wins it if that front wins up front, and I like what I've seen from that line.`,
          ]
        : [
            `Hate to say it, but ${marcusWinner.name.display}'s front seven is the real deal right now. Can't ignore that on tape.`,
            `I usually stick with the team I'm covering, but ${marcusWinner.name.display} is just built different in the trenches this year.`,
          ];
  } else {
    const aEdge = (teamA.ratings.offense ?? 0) - (teamB.ratings.defense ?? 0);
    const bEdge = (teamB.ratings.offense ?? 0) - (teamA.ratings.defense ?? 0);
    marcusWinner = aEdge >= bEdge ? teamA : teamB;
    marcusReasonVariants = [
      `Whoever's offensive front wins the line of scrimmage wins this one, and that's ${marcusWinner.name.display} for my money.`,
      `I don't care about the name on the jersey - ${marcusWinner.name.display} is built to win in the trenches this week.`,
    ];
  }
  picks.push(makePick(seedBase, MARCUS, marcusWinner, marcusReasonVariants));

  // Paul - skeptic: respects the resume - favors whoever's ranked higher;
  // with nobody ranked, falls back to actual record, then home field.
  const rankA = rankOf(teamA);
  const rankB = rankOf(teamB);
  let paulWinner;
  let paulReasonVariants;
  if (rankA != null || rankB != null) {
    paulWinner = (rankA ?? 99) <= (rankB ?? 99) ? teamA : teamB;
    paulReasonVariants = [
      `The board says ${paulWinner.name.display}, and I'm not in the business of ignoring the board.`,
      `Ranked ahead for a reason. I'm not picking against the resume here - ${paulWinner.name.display}.`,
    ];
  } else if (winPct(teamA) !== winPct(teamB)) {
    paulWinner = winPct(teamA) > winPct(teamB) ? teamA : teamB;
    paulReasonVariants = [
      `Nobody's ranked, so I'm going with the record that's actually been earned - ${paulWinner.name.display}.`,
      `No rankings to lean on, so I trust the win column. ${paulWinner.name.display} has done more with their chances.`,
    ];
  } else {
    paulWinner = homeTeam;
    paulReasonVariants = [
      `Dead even on paper, so I'll take the home crowd - ${paulWinner.name.display}.`,
      `Nothing separates these two, so I default to home field. ${paulWinner.name.display} in a coin flip.`,
    ];
  }
  picks.push(makePick(seedBase, PAUL, paulWinner, paulReasonVariants));

  // Desmond - insider: offensive rating comparison, playmaker-focused voice.
  const jordanWinner = (teamA.ratings.offense ?? 0) >= (teamB.ratings.offense ?? 0) ? teamA : teamB;
  picks.push(
    makePick(seedBase, JORDAN, jordanWinner, [
      `Give me the offense that can hit a big play whenever it wants. That's ${jordanWinner.name.display}, easy.`,
      `${jordanWinner.name.display} has the playmakers to take this one over. Speed and swagger wins Saturdays.`,
    ])
  );

  return picks;
}

export function buildGamedayPreview({ seedBase, userTeam, opponent, isHome, week, isByeWeek }) {
  if (!opponent) return { week: null, isHome: null, userTeam, opponent: null, picks: [] };
  // Bye week: the "Up Next" info stays real (the next game may be several
  // weeks out, but it's still accurate) - only the crew's prediction for
  // it is suppressed, since there's nothing to predict about *this* week.
  if (isByeWeek) return { week, isHome, userTeam, opponent, picks: [] };
  const picks = buildMatchupPicks({ seedBase, teamA: userTeam, teamB: opponent, isHomeA: isHome, homerTeamId: userTeam.id });
  return { week, isHome, userTeam, opponent, picks };
}

// The national marquee matchup for the week - neither team is "mine", so
// Marcus's homer bias is switched off (see buildMatchupPicks). home/away
// are stored as full TeamSummary objects (not the lighter ref shape
// otherGames uses) so generate-narratives.js can regenerate picks later
// from just the already-built JSON, without needing to re-read raw
// snapshot data for ratings/record/polls.
export function buildBigGameOfTheWeek({ seedBase, home, away, week }) {
  if (!home || !away) return null;
  const picks = buildMatchupPicks({ seedBase: `${seedBase}-biggame`, teamA: home, teamB: away, isHomeA: true, homerTeamId: null });
  return { home, away, week, picks };
}

// Deterministic forward-looking script: a short panel conversation about
// what to watch for this week, not a recap of what already happened. Two
// segments - the user's own upcoming game (with a lightweight trap-game
// read: a big favorite gets a "don't look past them" line instead of a
// "should be competitive" one), and the national big-game-of-the-week if
// one exists.
export function buildPreviewScript(seedBase, { userTeam, opponent, isHome, week, bigGame, isByeWeek }) {
  if (isByeWeek) {
    const segments = [
      {
        id: 'bye-week',
        heading: "What's Next",
        lines: [
          say(
            KIRK,
            pick(`${seedBase}-preview-bye`, [
              `${userTeam.name.display} is on a bye this week, so let's turn our attention to the rest of the country.`,
              `No game for ${userTeam.name.display} this week - plenty else going on nationally to break down instead.`,
            ])
          ),
        ],
      },
    ];
    if (bigGame) {
      segments.push({
        id: 'big-game',
        heading: 'Big Game of the Week',
        lines: [
          say(
            JORDAN,
            pick(`${seedBase}-preview-biggame-bye`, [
              `While we wait on ${userTeam.name.display}, all eyes are on ${bigGame.home.name.display} versus ${bigGame.away.name.display} this week.`,
              `Good week for a bye - ${bigGame.home.name.display} and ${bigGame.away.name.display} should be appointment viewing regardless.`,
            ])
          ),
        ],
      });
    }
    return segments;
  }

  if (!opponent) {
    return [
      {
        id: 'no-game',
        heading: "What's Next",
        lines: [say(KIRK, `No games left on the schedule this season for ${userTeam.name.display} - we'll see you when the slate turns over.`)],
      },
    ];
  }

  const gap = (userTeam.ratings.overall ?? 0) - (opponent.ratings.overall ?? 0);
  const isHeavyFavorite = gap >= 12;

  const thisWeekLines = [
    say(
      KIRK,
      pick(`${seedBase}-preview-open`, [
        `Let's look ahead. ${userTeam.name.display} ${isHome ? 'hosts' : 'travels to face'} ${opponent.name.display} this week - what's the story here?`,
        `Big week coming up: ${userTeam.name.display} and ${opponent.name.display}. Let's break down what to watch.`,
      ])
    ),
    say(
      MARCUS,
      isHeavyFavorite
        ? pick(`${seedBase}-preview-trap`, [
            `On paper this should be easy, but that's exactly when teams get caught looking ahead. I want the same physicality regardless of who's across from us.`,
            `Talent gap says blowout, but focus wins these too. Don't sleep on ${opponent.name.display} just because the roster numbers favor us.`,
          ])
        : pick(`${seedBase}-preview-competitive`, [
            `This one's closer than people think. Whoever wins the line of scrimmage wins the game, simple as that.`,
            `Real test this week. I want to see how ${userTeam.name.display} responds when it's not a mismatch.`,
          ])
    ),
    say(
      PAUL,
      pick(`${seedBase}-preview-skeptic`, [
        `I'll believe it when I see it on the field. Rankings and ratings are nice, but this league's full of upsets waiting to happen.`,
        `Nobody's proven anything yet this week. Let's see the tape before we crown anybody.`,
      ])
    ),
  ];

  const segments = [{ id: 'this-week', heading: "This Week's Storylines", lines: thisWeekLines }];

  if (bigGame) {
    segments.push({
      id: 'big-game',
      heading: 'Big Game of the Week',
      lines: [
        say(
          JORDAN,
          pick(`${seedBase}-preview-biggame`, [
            `Don't sleep on the national picture either - ${bigGame.home.name.display} and ${bigGame.away.name.display} is the one everybody's tuning into this week.`,
            `Around the country, all eyes are on ${bigGame.home.name.display} versus ${bigGame.away.name.display}. That's appointment viewing.`,
          ])
        ),
      ],
    });
  }

  return segments;
}

// --- LLM-backed siblings ---
// Bundled into a single call (picks + bigGamePicks + script together)
// rather than three separate ones, to stay inside the free-tier rate limit
// - generateNarratives.js already makes one call per artifact per week,
// and gameday-preview is already one of three per week alongside pundits
// and recap-show.
function picksResponseSchema() {
  return {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        personaId: { type: 'string', enum: PERSONAS.map((p) => p.personaId) },
        teamId: { type: 'number' },
        reason: { type: 'string' },
      },
      required: ['personaId', 'teamId', 'reason'],
    },
  };
}

function segmentsResponseSchema() {
  return {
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
              personaId: { type: 'string', enum: PERSONAS.map((p) => p.personaId) },
              text: { type: 'string' },
            },
            required: ['personaId', 'text'],
          },
        },
      },
      required: ['id', 'heading', 'lines'],
    },
  };
}

function resolvePicks(generatedPicks, teamsById, label) {
  return PERSONAS.map((persona) => {
    const generated = generatedPicks.find((p) => p.personaId === persona.personaId);
    if (!generated) throw new Error(`Gemini response missing a ${label} pick for persona "${persona.personaId}".`);
    const team = teamsById.get(generated.teamId);
    if (!team) throw new Error(`Gemini picked an invalid ${label} teamId (${generated.teamId}).`);
    return {
      personaId: persona.personaId,
      speaker: persona.speaker,
      teamId: team.id,
      teamName: team.name.display,
      teamShort: team.name.short,
      colors: team.colors,
      reason: generated.reason,
    };
  });
}

function resolveSegments(generatedSegments) {
  const speakerByPersonaId = Object.fromEntries(PERSONAS.map((p) => [p.personaId, p.speaker]));
  return generatedSegments.map((segment) => ({
    id: segment.id,
    heading: segment.heading,
    lines: segment.lines.map((line) => ({ personaId: line.personaId, speaker: speakerByPersonaId[line.personaId], text: line.text })),
  }));
}

export async function generateGamedayPreviewLLM({ sources, dataContext, userTeam, opponent, isHome, week, bigGame }) {
  if (!opponent) return { week: null, isHome: null, userTeam, opponent: null, picks: [], script: [], bigGame: null };

  const teamsById = new Map([
    [userTeam.id, userTeam],
    [opponent.id, opponent],
  ]);
  const bigGameTeamsById = bigGame
    ? new Map([
        [bigGame.home.id, bigGame.home],
        [bigGame.away.id, bigGame.away],
      ])
    : null;

  const properties = {
    picks: picksResponseSchema(),
    script: segmentsResponseSchema(),
  };
  const required = ['picks', 'script'];
  if (bigGame) {
    properties.bigGamePicks = picksResponseSchema();
    required.push('bigGamePicks');
  }

  const artifactInstructions = [
    'You are writing the Gameday Preview page - the one forward-looking area of the app (everything else recaps games already played).',
    `The user's team's upcoming matchup: ${userTeam.name.display} (id ${userTeam.id}) ${isHome ? 'hosts' : 'plays at'} ${opponent.name.display} (id ${opponent.id}), week ${(week ?? 0) + 1}.`,
    bigGame
      ? `The national "big game of the week" (neither team is the user's): ${bigGame.home.name.display} (id ${bigGame.home.id}) hosts ${bigGame.away.name.display} (id ${bigGame.away.id}).`
      : 'There is no other ranked matchup to preview this week - omit bigGamePicks entirely.',
    '',
    '"script": a short forward-looking panel conversation, NOT a recap of a past game. Apply the storytelling instructions\' forward-looking micro angles where the real data supports them (trap-game/look-ahead, schematic mismatch, hostile environment). Produce exactly 2 segments: one about the user\'s team\'s upcoming game (3-4 lines, real back-and-forth between at least two personas) and, if a big game exists, one about it (1-2 lines).',
    '"picks": each of the 4 personas independently picks a winner for the user\'s team\'s game (teamId must be the real id of one of the two teams above) with 1-2 sentences of reasoning grounded in the real data. Personas are not required to pick the user\'s own team.',
    bigGame
      ? '"bigGamePicks": same as "picks" but for the national big-game matchup - teamId must be one of that game\'s two real ids. Neither team is the user\'s, so no persona should show homer bias toward either side.'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const outputContractDescription = `Return {"picks": [...], "script": [...]${bigGame ? ', "bigGamePicks": [...]' : ''}} exactly as described above.`;

  const { systemPrompt, userPrompt } = assembleNarrativePrompt({ sources, dataContext, artifactInstructions, outputContractDescription });
  const result = await generateJSON({ systemPrompt, userPrompt, responseSchema: { type: 'object', properties, required } });

  return {
    week,
    isHome,
    userTeam,
    opponent,
    picks: resolvePicks(result.picks, teamsById, 'user-game'),
    script: resolveSegments(result.script),
    bigGame: bigGame ? { home: bigGame.home, away: bigGame.away, week: bigGame.week, picks: resolvePicks(result.bigGamePicks, bigGameTeamsById, 'big-game') } : null,
  };
}
