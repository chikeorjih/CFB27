// Conference Championship Tactical Preview - a scheme-matchup breakdown for
// the week's marquee game, using each team's real current offensive/
// defensive scheme (Team.json's CurrentOffensiveScheme/CurrentDefensiveScheme
// - captured league-wide, for every team, unlike Roster.json) plus their
// overall/offense/defense ratings. Only produced during Championship Week -
// see context/scripts/seasonflow.md Phase 3.
//
// The scheme code -> display name maps are duplicated from src/snapshot.js
// rather than imported from it - snapshot.js is a one-shot CLI script (it
// calls its own main() at import time, expecting a save-file path argument),
// not a library module safe to import from build.js's process.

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

export function buildTacticalPreview({ home, away, homeRaw, awayRaw }) {
  if (!home || !away || !homeRaw || !awayRaw) return null;

  const homeOff = schemeDisplayName(homeRaw.CurrentOffensiveScheme, OFFENSIVE_SCHEME_NAMES);
  const homeDef = schemeDisplayName(homeRaw.CurrentDefensiveScheme, DEFENSIVE_SCHEME_NAMES);
  const awayOff = schemeDisplayName(awayRaw.CurrentOffensiveScheme, OFFENSIVE_SCHEME_NAMES);
  const awayDef = schemeDisplayName(awayRaw.CurrentDefensiveScheme, DEFENSIVE_SCHEME_NAMES);

  const body = [
    `${home.name.display} runs a ${homeOff ?? 'undisclosed'} offense behind a ${homeDef ?? 'undisclosed'} defense, while ${away.name.display} counters with a ${awayOff ?? 'undisclosed'} attack and a ${awayDef ?? 'undisclosed'} front.`,
  ];

  if (home.ratings.offense != null && away.ratings.defense != null) {
    const edge = home.ratings.offense - away.ratings.defense;
    if (Math.abs(edge) >= 5) {
      body.push(
        edge > 0
          ? `${home.name.display}'s offense (${home.ratings.offense}) rates well ahead of ${away.name.display}'s defense (${away.ratings.defense}) - that's the matchup to watch first.`
          : `${away.name.display}'s defense (${away.ratings.defense}) grades out well ahead of ${home.name.display}'s offense (${home.ratings.offense}) - containing that unit is the whole game plan.`
      );
    }
  }
  if (away.ratings.offense != null && home.ratings.defense != null) {
    const edge = away.ratings.offense - home.ratings.defense;
    if (Math.abs(edge) >= 5) {
      body.push(
        edge > 0
          ? `On the other side, ${away.name.display}'s offense (${away.ratings.offense}) has a real edge on ${home.name.display}'s defense (${home.ratings.defense}).`
          : `${home.name.display}'s defense (${home.ratings.defense}) should hold up well against ${away.name.display}'s offense (${away.ratings.offense}).`
      );
    }
  }

  return {
    id: `championship-tactical-preview-${home.id}-${away.id}`,
    category: 'Conference Championship Tactical Preview',
    headline: `${away.name.display} at ${home.name.display}: The Scheme Matchup to Watch`,
    teaser: 'Two systems, one trophy - here is where this game actually gets decided.',
    body,
  };
}
