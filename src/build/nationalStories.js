// Generates the "On10" page's 3 national story cards - short standalone
// articles (headline + teaser + body), not pundit dialogue. Grounded in the
// one genuinely league-wide data this tool has: this week's Top 25 board
// (rank, week-over-week movement, record, polls, prestige, ratings) for
// every ranked team, not just the user's own.

import { pick } from './pundits.js';
import { generateJSON } from './llm/index.js';
import { assembleBeatWritingPrompt } from './llm/promptAssembly.js';

function formatRecord(record) {
  return record.ties ? `${record.wins}-${record.losses}-${record.ties}` : `${record.wins}-${record.losses}`;
}

// Picks six distinct ranked teams to build stories around - a riser, a
// faller, an unbeaten team, a top offense, a top defense, and a blue-blood
// by prestige - each falling back to a sensible alternate if this week's
// board doesn't have one (e.g. week 1 has no movement data yet), and never
// reusing a team already claimed by an earlier angle.
function pickStoryTeams(top25) {
  const used = new Set();
  function take(candidates) {
    const found = candidates.find((e) => e && !used.has(e.team.id));
    if (found) used.add(found.team.id);
    return found ?? null;
  }

  const byRank = [...top25.teams].sort((a, b) => a.rank - b.rank);
  const risers = [...top25.teams].filter((e) => e.movement != null && e.movement > 0).sort((a, b) => b.movement - a.movement);
  const fallers = [...top25.teams].filter((e) => e.movement != null && e.movement < 0).sort((a, b) => a.movement - b.movement);
  const unbeaten = byRank.filter((e) => e.team.record.losses === 0 && e.team.record.wins > 0);
  const byOffense = [...top25.teams].filter((e) => e.team.ratings.offense != null).sort((a, b) => b.team.ratings.offense - a.team.ratings.offense);
  const byDefense = [...top25.teams].filter((e) => e.team.ratings.defense != null).sort((a, b) => b.team.ratings.defense - a.team.ratings.defense);
  const byPrestige = [...top25.teams].filter((e) => e.team.prestige.rank != null).sort((a, b) => a.team.prestige.rank - b.team.prestige.rank);

  const riser = take(risers) ?? take(byRank);
  const faller = take(fallers) ?? take([...byRank].reverse());
  const unbeatenPick = take(unbeaten) ?? take(byRank);
  const offensePick = take(byOffense) ?? take(byRank);
  const defensePick = take(byDefense) ?? take(byRank);
  const prestigePick = take(byPrestige) ?? take(byRank);

  return { riser, faller, unbeatenPick, offensePick, defensePick, prestigePick };
}

export function buildNationalStories({ seedBase, top25 }) {
  const { riser, faller, unbeatenPick, offensePick, defensePick, prestigePick } = pickStoryTeams(top25);
  const stories = [];

  if (riser) {
    const t = riser.team;
    const moved = riser.movement;
    stories.push({
      id: `riser-${t.id}`,
      category: 'In-Season Performance',
      headline: `${t.name.display} Climbing: Now No. ${riser.rank} in the Country`,
      teaser: pick(`${seedBase}-riser-teaser`, [
        `The résumé is building fast for ${t.name.short}.`,
        `Nobody moved up the board faster this week than ${t.name.short}.`,
      ]),
      body: [
        moved != null && moved > 0
          ? `${t.name.display} climbed ${moved} spot${moved === 1 ? '' : 's'} to No. ${riser.rank} this week, improving to ${formatRecord(t.record)} on the season.`
          : `${t.name.display} holds at No. ${riser.rank} this week, sitting at ${formatRecord(t.record)} on the season.`,
        pick(`${seedBase}-riser-body`, [
          'Poll voters are taking notice of a program stacking quality results week after week.',
          "The committee's eye test and the box scores are finally lining up for this group.",
        ]),
        t.prestige.display
          ? `Built on a ${t.prestige.display} prestige rating, the infrastructure is there to sustain this run if the results keep coming.`
          : null,
      ].filter(Boolean),
    });
  }

  if (faller) {
    const t = faller.team;
    const moved = faller.movement;
    stories.push({
      id: `faller-${t.id}`,
      category: 'Carousel Risk Assessment',
      headline: `Cracks Showing for No. ${faller.rank} ${t.name.display}?`,
      teaser: pick(`${seedBase}-faller-teaser`, [
        `The pressure is mounting in a hurry.`,
        `A rough stretch has the questions piling up.`,
      ]),
      body: [
        moved != null && moved < 0
          ? `${t.name.display} slid ${Math.abs(moved)} spot${Math.abs(moved) === 1 ? '' : 's'} to No. ${faller.rank} this week, now ${formatRecord(t.record)} on the season.`
          : `${t.name.display} sits at No. ${faller.rank}, ${formatRecord(t.record)} on the season, with the margin for error shrinking.`,
        pick(`${seedBase}-faller-body`, [
          'A program with this much invested in the roster is expected to hold serve against this level of competition - anything less draws scrutiny.',
          'Prestige buys patience, but not unlimited patience. The next few weeks matter.',
        ]),
      ],
    });
  }

  if (unbeatenPick) {
    const t = unbeatenPick.team;
    stories.push({
      id: `unbeaten-${t.id}`,
      category: 'In-Season Performance',
      headline: `${t.name.display} Still Perfect at ${formatRecord(t.record)}`,
      teaser: pick(`${seedBase}-unbeaten-teaser`, [
        `The zeroes are still on the board.`,
        `Nobody has an answer for them yet.`,
      ]),
      body: [
        `${t.name.display} is one of the last teams standing without a loss, currently No. ${unbeatenPick.rank} in the country at ${formatRecord(t.record)}.`,
        pick(`${seedBase}-unbeaten-body`, [
          "Every unbeaten team eventually gets the toughest matchup on its schedule - the résumé only gets tested from here.",
          'Staying perfect is one thing; the committee wants to see who did it against.',
        ]),
      ],
    });
  }

  if (offensePick) {
    const t = offensePick.team;
    stories.push({
      id: `offense-${t.id}`,
      category: 'Efficiency vs. Usage Analysis',
      headline: `${t.name.display} Is Impossible to Slow Down`,
      teaser: pick(`${seedBase}-offense-teaser`, [
        `No unit in the country is putting up bigger numbers.`,
        `Defenses simply don't have an answer right now.`,
      ]),
      body: [
        `${t.name.display} carries the top offensive rating among this week's ranked teams, a big reason they're No. ${offensePick.rank} at ${formatRecord(t.record)}.`,
        pick(`${seedBase}-offense-body`, [
          'A unit this explosive changes the math for every defensive coordinator on the schedule.',
          "It's the kind of firepower that keeps a team in games even on an off night defensively.",
        ]),
      ],
    });
  }

  if (defensePick) {
    const t = defensePick.team;
    stories.push({
      id: `defense-${t.id}`,
      category: 'Predictive Matchup Previews',
      headline: `${t.name.display}'s Defense Is the Best in the Country`,
      teaser: pick(`${seedBase}-defense-teaser`, [
        `Good luck finding room to operate against this front.`,
        `Nobody is moving the ball on this group.`,
      ]),
      body: [
        `${t.name.display} carries the top defensive rating among this week's ranked teams, backing up a No. ${defensePick.rank} ranking at ${formatRecord(t.record)}.`,
        pick(`${seedBase}-defense-body`, [
          'Championship runs are built on fronts like this one - opposing offenses are earning every single yard.',
          "That kind of defensive floor is exactly what keeps a team alive when the offense has an off day.",
        ]),
      ],
    });
  }

  if (prestigePick) {
    const t = prestigePick.team;
    stories.push({
      id: `prestige-${t.id}`,
      category: 'Carousel Risk Assessment',
      headline: `${t.name.display} Still Carries the Sport's Biggest Name`,
      teaser: pick(`${seedBase}-prestige-teaser`, [
        `The expectations never get smaller at a place like this.`,
        `Blue-blood standards don't come with an off year built in.`,
      ]),
      body: [
        `${t.name.display} enters the week No. ${prestigePick.rank} in the country at ${formatRecord(t.record)}, carrying one of the sport's highest prestige ratings.`,
        pick(`${seedBase}-prestige-body`, [
          'That kind of standing buys goodwill, but it also means anything short of contending gets scrutinized fast.',
          "Programs at this level are measured against championships, not just a good record."
        ]),
      ],
    });
  }

  return stories;
}

// --- LLM-backed sibling ---
function storiesResponseSchema() {
  return {
    type: 'object',
    properties: {
      stories: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            category: { type: 'string' },
            headline: { type: 'string' },
            teaser: { type: 'string' },
            body: { type: 'array', items: { type: 'string' } },
          },
          required: ['category', 'headline', 'teaser', 'body'],
        },
      },
    },
    required: ['stories'],
  };
}

export async function generateNationalStoriesLLM({ sources, dataContext }) {
  const artifactInstructions = [
    'Write exactly 6 short national college football stories for the "On10" page - each a standalone article (headline, one-sentence teaser, and a 2-4 short-paragraph body), NOT pundit dialogue and not addressed to a reader by name.',
    'Prefer angles this data actually supports: Top 25 ranking movement (risers/fallers), an unbeaten-team spotlight, a top-offense or top-defense spotlight (team ratings), blue-blood/program-prestige framing, or the user\'s own team\'s real recruiting class if it\'s genuinely notable. Do not force an angle - like a specific recruit, player attribute, or coaching-tree detail - the data does not contain.',
    'Vary all 6 stories - do not write two versions of the same angle, and do not write about the same team twice.',
  ].join('\n');

  const outputContractDescription = 'Return {"stories": [...]} - an array of exactly 6 objects: {"category": "...", "headline": "...", "teaser": "...", "body": ["paragraph 1", "paragraph 2", ...]}.';

  const { systemPrompt, userPrompt } = assembleBeatWritingPrompt({ sources, dataContext, artifactInstructions, outputContractDescription });
  const result = await generateJSON({ systemPrompt, userPrompt, responseSchema: storiesResponseSchema() });

  return result.stories.map((s, i) => ({
    id: `story-${i}`,
    category: s.category,
    headline: s.headline,
    teaser: s.teaser,
    body: s.body,
  }));
}
