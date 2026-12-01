import type { PlayerStatLine, TeamSpotlightGame } from './types';

// A small templated headline generator - not AI prose, just enough editorial
// framing (from the score/margin) to read like a real recap headline rather
// than a raw box score.
export function generateHeadline(teamName: string, game: TeamSpotlightGame): string {
  const margin = Math.abs(game.score.margin);
  const oppName = game.opponent.name ?? 'Opponent';
  const scoreLine =
    game.result === 'L' ? `${game.score.opponent}-${game.score.us}` : `${game.score.us}-${game.score.opponent}`;

  if (game.result === 'T') return `${teamName} and ${oppName} Battle to a ${scoreLine} Tie`;
  if (game.result === 'L') {
    return margin <= 7
      ? `${teamName} Falls Just Short Against ${oppName}, ${scoreLine}`
      : `${teamName} Drops One to ${oppName}, ${scoreLine}`;
  }
  if (margin >= 28) return `${teamName} Steamrolls ${oppName}, ${scoreLine}`;
  if (margin >= 14) return `${teamName} Rolls Past ${oppName}, ${scoreLine}`;
  if (margin <= 3) return `${teamName} Survives ${oppName} in a Nail-Biter, ${scoreLine}`;
  return `${teamName} Takes Down ${oppName}, ${scoreLine}`;
}

export function formatPossession(seconds: number | null): string {
  if (seconds == null) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatPct(pct: number | null): string {
  if (pct == null) return '—';
  return `${Math.round(pct * 100)}%`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

export function formatRecord(record: { wins: number; losses: number; ties: number }): string {
  return record.ties > 0 ? `${record.wins}-${record.losses}-${record.ties}` : `${record.wins}-${record.losses}`;
}

// OnE Recruiting's Program Points ("Dynasty Points") economy - NIL offers,
// scholarship bonuses, and the recruiting/facilities/staff/NIL budget
// categories are all denominated in this same points currency (confirmed
// against a real save - Team.NILProgramPointsSpent is literally named
// "Program Points Spent"). Shown everywhere as "Npts" - previously also
// appended a "($Xk)" real-dollar equivalent, dropped per request.
// Does NOT apply to recruiting influence/interest scores (a separate,
// unrelated 0-1000ish scale with no dollar meaning) - never call this on
// influenceTotal/influenceDelta/interestGap/roiPerHour.
export function formatProgramPoints(points: number | null): string {
  if (points == null) return '—';
  return `${points}pts`;
}

// A player's raw stat bag is generic across positions/statTypes - this picks
// the handful of numbers that actually read as a "headline" line for that
// stat type, rather than dumping all ~25 counting stats.
export function headlineStatLine(player: PlayerStatLine): string {
  const s = player.stats;
  switch (player.statType) {
    case 'GameOffensiveStats': {
      const parts: string[] = [];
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
      const parts: string[] = [];
      if (s.KICKFGATTEMPTS) parts.push(`${s.KICKFGMADE}/${s.KICKFGATTEMPTS} FG`);
      if (s.PUNTATTEMPTS) parts.push(`${s.PUNTATTEMPTS} punts, ${s.PUNTNETYARDS} net yds`);
      return parts.join(' · ') || 'No stats recorded';
    }
    default:
      return '';
  }
}

export const POSITION_LABEL: Record<string, string> = {
  QB: 'Quarterback',
  HB: 'Running Back',
  FB: 'Fullback',
  WR: 'Wide Receiver',
  TE: 'Tight End',
  LT: 'Left Tackle',
  LG: 'Left Guard',
  C: 'Center',
  RG: 'Right Guard',
  RT: 'Right Tackle',
  LE: 'Left End',
  RE: 'Right End',
  DT: 'Defensive Tackle',
  LOLB: 'Outside Linebacker',
  MLB: 'Middle Linebacker',
  ROLB: 'Outside Linebacker',
  CB: 'Cornerback',
  FS: 'Free Safety',
  SS: 'Strong Safety',
  K: 'Kicker',
  P: 'Punter',
};
