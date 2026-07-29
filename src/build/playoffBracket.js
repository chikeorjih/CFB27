// 12-team CFP-style playoff bracket, seeded off the current Top 25 poll -
// only produced during Championship Week (see context/scripts/seasonflow.md
// Phase 3, which replaces the Gameday Final hero section with this bracket).
//
// Real conference-champion determination would need full conference
// standings + tiebreaker data this pipeline doesn't capture, so this uses an
// explicit, documented heuristic instead of the real committee's process:
// the highest-CFP-ranked team from each conference represented in the Top 25
// fills an "auto-bid" slot (up to 5, one per conference), and the remaining
// highest-ranked teams fill out the rest of the 12-team field as at-large
// bids. Seeds 1-4 get a first-round bye, same as the real format; seeds
// 5-12 pair up in the first round (5v12, 6v11, 7v10, 8v9). This is an
// approximation - there's no standings data available to do better.

export function buildPlayoffBracket(top25) {
  const ranked = [...top25.teams].sort((a, b) => a.rank - b.rank);

  const autoBids = [];
  const seenConferences = new Set();
  for (const entry of ranked) {
    const conf = entry.team.conference;
    if (!conf || seenConferences.has(conf)) continue;
    seenConferences.add(conf);
    autoBids.push(entry);
    if (autoBids.length === 5) break;
  }

  const autoBidTeamIds = new Set(autoBids.map((e) => e.team.id));
  const atLarge = ranked.filter((e) => !autoBidTeamIds.has(e.team.id));
  const field = [...autoBids, ...atLarge].sort((a, b) => a.rank - b.rank).slice(0, 12);

  if (field.length < 12) {
    return { seeds: [], byes: [], firstRound: [], method: 'Not enough ranked teams yet to seed a 12-team field.' };
  }

  const seeds = field.map((entry, i) => ({ seed: i + 1, rank: entry.rank, autoBid: autoBidTeamIds.has(entry.team.id), team: entry.team }));
  const byes = seeds.slice(0, 4);
  const firstRound = [
    { higher: seeds[4], lower: seeds[11] },
    { higher: seeds[5], lower: seeds[10] },
    { higher: seeds[6], lower: seeds[9] },
    { higher: seeds[7], lower: seeds[8] },
  ];

  return {
    seeds,
    byes,
    firstRound,
    method:
      'Seeded from the current CFP poll: the highest-ranked team in each conference fills up to 5 auto-bid slots, remaining spots go to the next-highest-ranked teams at-large. Seeds 1-4 get a first-round bye. Approximate - real conference-champion/tiebreaker data isn\'t captured by this tool.',
  };
}
