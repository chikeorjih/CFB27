import type { PlayerSpotlightData, TeamReportData, Top25Data, TeamSpotlightData } from "./types";
import { formatPct, formatRecord, headlineStatLine } from "./format";

export interface TeamReportProse {
  recap: string;
  recruiting: string;
  outlook: string;
}

function avgStars(commits: TeamReportData["recruiting"]["commits"]): number | null {
  const withStars = commits.filter((c) => c.stars != null) as { stars: number }[];
  if (withStars.length === 0) return null;
  return Number((withStars.reduce((sum, c) => sum + c.stars, 0) / withStars.length).toFixed(1));
}

function buildRecap(teamName: string, spotlight: TeamSpotlightData, playerSpotlight: PlayerSpotlightData): string {
  const { game, team } = spotlight;
  const recordLine = `${formatRecord(team.record)} on the season`;

  if (!game) {
    return `${teamName} hasn't taken the field yet this season - the schedule opens soon, and the roster enters the year at ${recordLine}.`;
  }

  const locationLine = game.isHome ? `at home` : `on the road`;
  const oppName = game.opponent.name ?? "their opponent";
  const eff = game.efficiency;

  const resultClause =
    game.result === "W"
      ? `improved to ${recordLine} with a ${game.score.us}-${game.score.opponent} win over ${oppName} ${locationLine}`
      : game.result === "L"
        ? `fell to ${recordLine} after a ${game.score.opponent}-${game.score.us} defeat to ${oppName} ${locationLine}`
        : `played to a ${game.score.us}-${game.score.opponent} tie with ${oppName}, now ${recordLine}`;

  const starClause = playerSpotlight.spotlight
    ? ` ${playerSpotlight.spotlight.name} led the way, posting ${headlineStatLine(playerSpotlight.spotlight)}.`
    : "";

  const notes: string[] = [];
  if (eff.redzonePct != null && eff.redzoneAttempts && eff.redzoneAttempts > 0) {
    if (eff.redzonePct <= 0.4) notes.push(`red-zone execution was a problem, with just ${eff.redzoneTDs ?? 0} touchdowns on ${eff.redzoneAttempts} trips`);
    else if (eff.redzonePct >= 0.75) notes.push(`the offense was nearly automatic in the red zone at ${formatPct(eff.redzonePct)}`);
  }
  if (eff.turnoverMargin <= -2) notes.push(`turnovers were the story, giving the ball away ${eff.giveaways} times`);
  else if (eff.turnoverMargin >= 2) notes.push(`the defense won the turnover battle decisively`);
  if (eff.possessionSeconds != null && eff.possessionSeconds >= 1900) notes.push(`the offense controlled the clock for most of the afternoon`);

  const noteClause = notes.length > 0 ? ` Beyond the score, ${notes[0]}.` : "";

  return `${teamName} ${resultClause}.${starClause}${noteClause}`;
}

function buildRecruiting(teamName: string, report: TeamReportData, conferenceName: string | null): string {
  const { nationalClassRank, conferenceClassRank, commits } = report.recruiting;
  const rankClause =
    nationalClassRank != null
      ? ` Early class rankings have ${teamName}'s 2027 haul projected at No. ${nationalClassRank} nationally${
          conferenceClassRank != null && conferenceName ? ` and No. ${conferenceClassRank} in the ${conferenceName}` : ""
        }.`
      : "";

  if (commits.length === 0) {
    return `On the trail, ${teamName} doesn't have a commitment on the board yet this cycle - the staff is still building relationships before the class starts to take shape.${rankClause}`;
  }

  const stars = avgStars(commits);
  const starLine = stars != null ? ` averaging ${stars} stars per commit` : "";
  const namedCommits = commits.slice(0, 3);
  const names = namedCommits
    .map((c) => `${c.name} (${c.position}${c.homeState ? `, ${c.homeState}` : ""})`)
    .join(namedCommits.length > 1 ? ", " : "");
  const moreClause = commits.length > namedCommits.length ? ` and ${commits.length - namedCommits.length} more` : "";

  return `${teamName} has ${commits.length} commitment${commits.length === 1 ? "" : "s"} in the fold${starLine} - most recently ${names}${moreClause}.${rankClause}`;
}

function buildOutlook(teamName: string, spotlight: TeamSpotlightData, report: TeamReportData, top25: Top25Data): string {
  const { team } = spotlight;
  const { nextGame } = report;

  if (!nextGame) {
    return `No game is currently on the docket for ${teamName} - check back once the schedule advances for a look ahead.`;
  }

  const rankedEntry = top25.teams.find((t) => t.team.id === nextGame.opponentId);
  const opponentDesc = rankedEntry ? `No. ${rankedEntry.rank} ${nextGame.opponentName}` : nextGame.opponentName ?? "their next opponent";
  const locationLine = nextGame.isHome ? "at home" : "on the road";

  const streak = team.winLossStreak;
  const streakClause = streak
    ? streak > 0
      ? ` riding a ${streak}-game win streak into the matchup`
      : ` looking to snap a ${Math.abs(streak)}-game slide`
    : "";

  const difficultySentence = rankedEntry
    ? `A ranked opponent makes this the toughest test of the season so far, and the margin for error shrinks considerably.`
    : team.record.wins > team.record.losses
      ? `The roster should enter as the more complete team on paper, though this format has produced its share of upsets.`
      : `Every game from here plays a role in how the rest of the season is remembered.`;

  return `Up next is a Week ${nextGame.week + 1} trip ${locationLine} against ${opponentDesc},${streakClause}. ${difficultySentence} All eyes will be on whether ${teamName} can carry this week's momentum forward.`;
}

export function generateTeamReport(
  spotlight: TeamSpotlightData,
  report: TeamReportData,
  playerSpotlight: PlayerSpotlightData,
  top25: Top25Data
): TeamReportProse {
  const teamName = spotlight.team.name.display;
  return {
    recap: buildRecap(teamName, spotlight, playerSpotlight),
    recruiting: buildRecruiting(teamName, report, spotlight.team.conference),
    outlook: buildOutlook(teamName, spotlight, report, top25),
  };
}
