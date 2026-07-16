import teams from "./espnTeamLogos.json";

interface EspnTeam {
  location: string | null;
  mascot: string | null;
  shortDisplayName: string | null;
  displayName: string | null;
  abbreviation: string | null;
  logo: string;
}

const byKey = new Map<string, string>();
for (const team of teams as EspnTeam[]) {
  for (const key of [team.location, team.shortDisplayName, team.displayName, team.abbreviation]) {
    if (key) byKey.set(normalize(key), team.logo);
  }
}

function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// Looks up a hotlink URL on ESPN's own CDN for a team name - the logo bytes
// are served directly from ESPN at render time (an <img src>), never
// downloaded or stored by this app. Teams with no ESPN match (EA's
// placeholder opponents like "FCS Midwest") return null and the caller
// falls back to the generated initials badge.
export function getEspnLogo(...candidateNames: (string | null | undefined)[]): string | null {
  for (const name of candidateNames) {
    if (!name) continue;
    const hit = byKey.get(normalize(name));
    if (hit) return hit;
  }
  return null;
}
