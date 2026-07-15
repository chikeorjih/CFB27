// Generates the "Pundits Desk" roundtable for one week. Lives in the parser
// (not the web app) so takes are computed once at build time, persisted to
// pundits.json, and available to the *next* week's build as memory.
//
// Each persona picks ONE storyline from a pool of angles that actually apply
// this week (red zone, turnovers, the trenches, a head-to-head efficiency
// gap with the opponent, etc.) and builds their whole take around it -
// deterministically but differently seeded per week. This is what makes two
// wins in a row read as different stories instead of the same sentence with
// new numbers swapped in: it's not just the phrasing that varies, it's what
// the persona chooses to talk about at all.
//
// Each persona also carries a running "track record" counter forward week to
// week (in `data`) so the roundtable reads as one continuous season-long
// story on top of that - streaks, credibility, momentum.
//
// This also means the generation function's input/output shape is already
// what a future LLM-backed generator would need to fill in - see the note
// at the bottom of this file.

function pick(seed, options) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return options[hash % options.length];
}

// Picks one applicable storyline (weighted equally) using a seed, so the
// same pool of angles produces a different choice most weeks.
function pickStoryline(seed, candidates) {
  const applicable = candidates.filter((c) => c.applies);
  return pick(seed, applicable.length ? applicable : candidates);
}

function formatPct(pct) {
  if (pct == null) return '—';
  return `${Math.round(pct * 100)}%`;
}

function formatRecord(record) {
  return record.ties > 0 ? `${record.wins}-${record.losses}-${record.ties}` : `${record.wins}-${record.losses}`;
}

function formatClock(seconds) {
  if (seconds == null) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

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
    default:
      return '';
  }
}

function biggestRiser(top25) {
  return top25.teams.filter((t) => t.movement != null && t.movement > 0).sort((a, b) => (b.movement ?? 0) - (a.movement ?? 0))[0] ?? null;
}

function biggestFaller(top25) {
  return top25.teams.filter((t) => t.movement != null && t.movement < 0).sort((a, b) => (a.movement ?? 0) - (b.movement ?? 0))[0] ?? null;
}

function gradeFromEfficiency(game) {
  let score = 0;
  const eff = game.efficiency;
  if (eff.redzonePct != null) score += eff.redzonePct >= 0.6 ? 1 : eff.redzonePct <= 0.3 ? -1 : 0;
  if (eff.thirdDownPct != null) score += eff.thirdDownPct >= 0.45 ? 1 : eff.thirdDownPct <= 0.3 ? -1 : 0;
  score += eff.turnoverMargin > 0 ? 1 : eff.turnoverMargin < 0 ? -1 : 0;
  score += (eff.sacksAllowed ?? 0) >= 4 ? -1 : 0;
  if (game.result === 'L') score -= 1;
  if (score >= 3) return 'A';
  if (score >= 1) return 'B';
  if (score >= -1) return 'C';
  return 'D';
}

function findPrevious(previousPundits, id) {
  if (!previousPundits) return null;
  return previousPundits.takes.find((t) => t.id === id) ?? null;
}

function memoryLine(prev, followUp) {
  if (!prev) return null;
  return { saidLastWeek: prev.verdict, followUp };
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

// ============================== Kirk Fowler ==============================
// Numbers-first. Picks one statistical storyline per week from whichever
// angles actually apply to this game, including a head-to-head comparison
// against the opponent's own efficiency numbers.

function buildKirkFowler(seedBase, teamName, game, prev) {
  if (!game) {
    return {
      teamTake: `${teamName} hasn't had a game published yet this season - nothing to grade until the numbers exist.`,
      detailedSummary: ['Efficiency grading requires a completed, published game - come back once one exists.'],
      grade: 'incomplete',
    };
  }

  const eff = game.efficiency;
  const opp = game.opponentEfficiency;
  const grade = gradeFromEfficiency(game);
  const won = game.result === 'W';
  const lost = game.result === 'L';

  const storylines = [
    {
      id: 'redzone',
      applies: eff.redzoneAttempts >= 2,
      build: () =>
        eff.redzonePct >= 0.6
          ? {
              teamTake: `The story here is red zone execution: ${eff.redzoneTDs}/${eff.redzoneAttempts} trips ended in the end zone (${formatPct(eff.redzonePct)}). That's the difference between a comfortable outcome and a nail-biter.`,
              detail: [`Finishing drives is a skill, not luck. A ${formatPct(eff.redzonePct)} red zone rate over a full season is a top-25 number.`],
            }
          : {
              teamTake: `${teamName} left points on the field, and it's not close: ${eff.redzoneTDs}/${eff.redzoneAttempts} in the red zone (${formatPct(eff.redzonePct)}). ${won ? 'They won anyway, but that margin for error disappears against better competition.' : 'Against a good defense, that number is the ballgame.'}`,
              detail: [`Settling for field goals inside the 20 is how close games get lost. This needs to get fixed before conference play tightens up.`],
            },
    },
    {
      id: 'turnovers',
      applies: eff.turnoverMargin !== 0,
      build: () =>
        eff.turnoverMargin > 0
          ? {
              teamTake: `A plus-${eff.turnoverMargin} turnover margin did the heavy lifting here (${eff.takeaways} takeaways, ${eff.giveaways} giveaways). That's often worth more than anything else on the stat sheet.`,
              detail: [`Turnover margin correlates with winning percentage better than almost any other single stat. Keep winning that battle and the record takes care of itself.`],
            }
          : {
              teamTake: `${teamName} lost the turnover battle ${eff.turnoverMargin} (${eff.takeaways} takeaways, ${eff.giveaways} giveaways), and ${won ? "somehow survived it - that won't happen every week." : 'that more than explains the outcome.'}`,
              detail: [`Give the ball away at this rate against a team that finishes drives and this becomes a much longer afternoon.`],
            },
    },
    {
      id: 'third-down',
      applies: eff.thirdDownAttempts >= 5,
      build: () =>
        eff.thirdDownPct >= 0.45
          ? {
              teamTake: `${formatPct(eff.thirdDownPct)} on third down is the number that jumps out. Keeping the chains moving controlled tempo and kept the opposing defense on the field.`,
              detail: [`Third-down offense is a proxy for scheme discipline and execution under pressure. This was a well-called game.`],
            }
          : {
              teamTake: `${formatPct(eff.thirdDownPct)} on third down is a real problem, ${won ? 'even in a win.' : "and it's a big reason for the result."} Drives that stall repeatedly put pressure on every other phase of the team.`,
              detail: [`Third-and-manageable turning into fourth-and-punt over and over is a schematic issue as much as an execution one. Worth watching how the staff adjusts.`],
            },
    },
    {
      id: 'trenches',
      applies: true,
      build: () =>
        eff.sacksAllowed <= 1
          ? {
              teamTake: `Start in the trenches: the offensive line allowed just ${eff.sacksAllowed ?? 0} sack${eff.sacksAllowed === 1 ? '' : 's'} while the defense recorded ${eff.sacksFor ?? 0}. That's winning the line of scrimmage on both sides of the ball.`,
              detail: [`Games are won up front more often than the box score gives credit for. This was a line-of-scrimmage win start to finish.`],
            }
          : {
              teamTake: `The offensive line allowed ${eff.sacksAllowed} sacks, and that's the kind of number that shows up in the loss column eventually if it isn't addressed.`,
              detail: [`Protection breakdowns compound - it's not just the sack, it's every rep the quarterback plays looking over his shoulder afterward.`],
            },
    },
    {
      id: 'explosiveness',
      applies: eff.yardsPerPlayProxy != null,
      build: () =>
        eff.yardsPerPlayProxy >= 7
          ? {
              teamTake: `${eff.yardsPerPlayProxy} yards per play is an explosive-offense number, not a grind-it-out one. ${teamName} won this game in chunks, not increments.`,
              detail: [`Explosive-play offenses are volatile week to week, but when it's clicking like this it's the hardest style to defend.`],
            }
          : {
              teamTake: `${eff.yardsPerPlayProxy ?? 'N/A'} yards per play is a below-the-line number for this offense's talent level - ${won ? 'the win papered over it, but' : ''} this offense had to work for every yard it got.`,
              detail: [`When the per-play average dips like this, it's usually a sign the offense is one-dimensional or predictable. Worth digging into the play-calling mix.`],
            },
    },
    {
      id: 'possession',
      applies: eff.possessionSeconds != null && opp?.possessionSeconds != null,
      build: () => {
        const gap = eff.possessionSeconds - opp.possessionSeconds;
        return Math.abs(gap) >= 240
          ? {
              teamTake:
                gap > 0
                  ? `${teamName} controlled the clock, ${formatClock(eff.possessionSeconds)} to ${formatClock(opp.possessionSeconds)}. That's a defense that got real rest and an opposing offense that never found rhythm.`
                  : `${teamName} lost the time-of-possession battle badly, ${formatClock(eff.possessionSeconds)} to ${formatClock(opp.possessionSeconds)}, and the defense had to bail the offense out.`,
              detail: [`A possession-time gap that size usually means one offense dictated tempo the entire game. Worth tracking whether that's a repeatable identity or a one-week fluke.`],
            }
          : {
              teamTake: `Time of possession was close to even, ${formatClock(eff.possessionSeconds)} to ${formatClock(opp.possessionSeconds)} - this one came down to efficiency per possession, not tempo control.`,
              detail: [`When possession time is a wash, the game is decided by what each team did with its opportunities, not how many it got.`],
            };
      },
    },
    {
      id: 'head-to-head',
      applies: !!opp,
      build: () => {
        const gapYpp = Number((eff.yardsPerPlayProxy - opp.yardsPerPlayProxy).toFixed(1));
        return Math.abs(gapYpp) >= 2
          ? {
              teamTake:
                gapYpp > 0
                  ? `Line the two offenses up side by side and it's not close: ${teamName} averaged ${eff.yardsPerPlayProxy} yards per play to the opponent's ${opp.yardsPerPlayProxy}. That gap is the whole story.`
                  : `The opponent actually out-gained ${teamName} on a per-play basis, ${opp.yardsPerPlayProxy} to ${eff.yardsPerPlayProxy}. ${won ? 'Winning that game anyway is what special teams and turnovers are for.' : 'That gap is exactly why this one got away.'}`,
              detail: [
                `Red zone: ${teamName} ${formatPct(eff.redzonePct)} vs. opponent ${formatPct(opp.redzonePct)}. Third down: ${formatPct(eff.thirdDownPct)} vs. ${formatPct(opp.thirdDownPct)}.`,
              ],
            }
          : {
              teamTake: `This was an efficiency stalemate - ${eff.yardsPerPlayProxy} yards per play for ${teamName} against ${opp.yardsPerPlayProxy} for the opponent. Neither offense had a clear statistical edge.`,
              detail: [`Games this evenly matched on paper usually come down to one or two explosive plays or a turnover. Worth a second look at the game log for the actual swing moment.`],
            };
      },
    },
  ];

  const chosen = pickStoryline(`${seedBase}-analyst-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  detailedSummary.push(
    `Full box score read: ${eff.totalYards ?? 'N/A'} total yards at ${eff.yardsPerPlayProxy ?? 'N/A'} yards per play, ${formatPct(eff.redzonePct)} in the red zone (${eff.redzoneTDs ?? 0}/${eff.redzoneAttempts ?? 0}), and a turnover margin of ${eff.turnoverMargin >= 0 ? '+' : ''}${eff.turnoverMargin}.`
  );

  const prevStreak = prev?.data?.streak ?? 0;
  const good = grade === 'A' || grade === 'B';
  const streak = good ? (prevStreak > 0 ? prevStreak + 1 : 1) : prevStreak < 0 ? prevStreak - 1 : -1;

  if (prev) {
    const trend = prev.data?.grade ? (grade < prev.data.grade ? 'a step back from' : grade > prev.data.grade ? 'an improvement on' : 'in line with') : null;
    detailedSummary.push(trend ? `That's ${trend} last week's "${prev.data.grade}" grade.` : `Last week's grade was "${prev.verdict.replace('Efficiency grade: ', '')}."`);
  }

  let teamTake = chosen.teamTake;
  if (streak >= 3) {
    teamTake += ` That's ${streak} straight weeks grading B or better - this isn't a hot streak, it's a level-up.`;
  } else if (streak <= -3) {
    teamTake += ` That's ${Math.abs(streak)} straight weeks below the bar - a real pattern, not a blip.`;
  }

  return { teamTake, detailedSummary, grade, streak };
}

// =========================== Marcus "Big Mo" Odom ==========================
// Unconditionally hyped. Picks a different reason to be excited each week -
// the score, a star performance, the depth of the roster, what's coming
// next, or the program's long-term trajectory.

function buildBigMo(seedBase, teamName, game, playerSpotlight, alsoNotable, nextGame, recruiting, prev) {
  if (!game) {
    return {
      teamTake: `We're still waiting on the first game to hit the board, and I could NOT be more excited for kickoff.`,
      detailedSummary: [`Mark the calendar. This is the year.`],
    };
  }

  const margin = Math.abs(game.score.margin);
  const won = game.result === 'W';
  const lost = game.result === 'L';

  const storylines = [
    {
      id: 'score',
      applies: won,
      build: () =>
        margin >= 21
          ? {
              teamTake: `${game.score.us}-${game.score.opponent}?! That's not a win, that's a statement. ${teamName} is not here to play around this year!`,
              detail: [`I don't care who's next on the schedule. This team is playing with house money and I love it.`],
            }
          : {
              teamTake: `A win is a win and ${teamName} finds a way EVERY time. ${game.score.us}-${game.score.opponent}, book it, this team has something special brewing.`,
              detail: [`Not always pretty, but winners find a way, and this team keeps finding it.`],
            },
    },
    {
      id: 'star-player',
      applies: won && !!playerSpotlight.spotlight,
      build: () => ({
        teamTake: `Can we talk about ${playerSpotlight.spotlight.name} for a SECOND?! ${headlineStatLine(playerSpotlight.spotlight)} - that's not a good college performance, that's a preview of Sundays down the road.`,
        detail: [`Every fan base in the country wishes they had a player playing at this level right now. Don't take it for granted while it's happening.`],
      }),
    },
    {
      id: 'depth',
      applies: won && alsoNotable.length >= 2,
      build: () => ({
        teamTake: `Everybody wants to talk about one guy, but ${teamName} won this with DEPTH: ${alsoNotable.map((p) => p.name).join(', ')} all showed up. That's what a real program looks like.`,
        detail: [`Teams that win with one star are dangerous. Teams that win with five contributors are champions.`],
      }),
    },
    {
      id: 'lookahead',
      applies: !!nextGame,
      build: () => ({
        teamTake: `I'm already looking ahead to ${nextGame.opponentName}, and I like our chances. This team has the look of one that's going to keep this rolling.`,
        detail: [`Say what you want, but I've seen enough to trust this team in a big spot. Circle it.`],
      }),
    },
    {
      id: 'recruiting',
      applies: !!recruiting && recruiting.commits.length > 0,
      build: () => ({
        teamTake: `It's not just the roster right NOW - it's what's coming. ${recruiting.commits.length} commit${recruiting.commits.length === 1 ? '' : 's'} in the fold and the staff is building something that lasts.`,
        detail: [`Winning now AND recruiting well is how you turn a good year into a great program. This staff is doing both.`],
      }),
    },
    {
      id: 'streak-history',
      applies: won && (game.result === 'W'),
      build: () => ({
        teamTake: `${teamName} ${game.score.us}-${game.score.opponent}. I've watched this program for years, and this is as good as this team has looked in a long time.`,
        detail: [`Context matters. Wins like this one age well when you look back at a season in December.`],
      }),
    },
    {
      id: 'loss-faith',
      applies: lost,
      build: () => ({
        teamTake: `One rough Saturday doesn't define a season. ${teamName} is BUILDING something here, and anyone who's paying attention can see it. Trust the process.`,
        detail: [`Every great team has a game like this. It's what happens NEXT that defines the season, and I like this group's response.`],
      }),
    },
  ];

  const chosen = pickStoryline(`${seedBase}-homer-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  const weeksHyped = (prev?.data?.weeksHyped ?? 0) + 1;
  if (weeksHyped >= 3) {
    detailedSummary.push(
      lost
        ? `Week ${weeksHyped} on the hype train and I'm not getting off over one game. Not now, not ever.`
        : `Week ${weeksHyped} of me telling you this team is special. At what point do we stop calling it a hot take and start calling it a scouting report?`
    );
  }
  if (prev) detailedSummary.push(`And hey - last week I said "${prev.verdict}" I'm not backing off that one bit.`);

  return { teamTake: chosen.teamTake, detailedSummary, weeksHyped };
}

// ============================ Paul Rosenbaum ==============================
// Contrarian and cautious. Rotates through a different reason for doubt each
// week - a close scare, a specific weakness, an unsustainable turnover rate,
// the schedule, the opponent's own weakness stealing credit, or what's next.

function buildPaulRosenbaum(seedBase, teamName, game, top25, nextGame, recruiting, prev) {
  if (!game) {
    return {
      teamTake: `No games, no data, no opinion from me yet. Ask again after they've actually played someone.`,
      detailedSummary: [],
      concernThisWeek: false,
    };
  }

  const eff = game.efficiency;
  const opp = game.opponentEfficiency;
  const margin = Math.abs(game.score.margin);
  const won = game.result === 'W';
  const concerns = won ? [...game.threePointTakeaway.bad] : [];

  const storylines = [
    {
      id: 'close-call',
      applies: won && margin <= 7,
      build: () => ({
        teamTake: `${teamName} escaped with a ${game.score.us}-${game.score.opponent} win, but a game that close against this opponent should worry people more than it does.`,
        detail: [`Close calls like this are exactly how good regular seasons turn into bad ones. Fix it now or get exposed later.`],
        concern: true,
      }),
    },
    {
      id: 'specific-weakness',
      applies: won && concerns.length > 0,
      build: () => ({
        teamTake: `Fine, ${teamName} won. But ${concerns[0].toLowerCase()} That's the kind of thing that catches up with you against real competition.`,
        detail: concerns.length > 1 ? [concerns[1]] : [],
        concern: true,
      }),
    },
    {
      id: 'turnover-luck',
      applies: won && eff.turnoverMargin >= 2,
      build: () => ({
        teamTake: `A plus-${eff.turnoverMargin} turnover margin bailed this team out today. That's not a repeatable skill - turnover luck evens out, and when it does, this offense needs to be able to win without it.`,
        detail: [`Nobody wants to hear "regression to the mean" after a win, but the numbers don't care about the scoreboard. Watch what happens the week that luck runs out.`],
        concern: true,
      }),
    },
    {
      id: 'opponent-weakness',
      applies: won && !!opp && opp.yardsPerPlayProxy != null && opp.yardsPerPlayProxy <= 4.5,
      build: () => ({
        teamTake: `Let's be honest about who ${teamName} just beat: an offense averaging ${opp.yardsPerPlayProxy} yards per play. That's not a quality win, that's beating a team that couldn't move the ball on anybody.`,
        detail: [`Résumé wins matter in the committee room. This one isn't going to move the needle no matter how good the final score looks.`],
        concern: false,
      }),
    },
    {
      id: 'schedule-doubt',
      applies: won && concerns.length === 0,
      build: () => ({
        teamTake: `${teamName} took care of business, sure. Let's see it again against someone who can actually push back before we hand out any trophies.`,
        detail: [`Beating this schedule doesn't tell us much. I'll believe it when I see it against a team that's actually good.`],
        concern: false,
      }),
    },
    {
      id: 'trap-game',
      applies: won && !!nextGame,
      build: () => ({
        teamTake: `Before anybody gets too comfortable - ${nextGame.opponentName} is next, and this is exactly the kind of week a team like this lets its guard down.`,
        detail: [`Trap games are how undefeated seasons die. I'll be watching how this team prepares this week more than what happened last week.`],
        concern: false,
      }),
    },
    {
      id: 'recruiting-doubt',
      applies: won && !!recruiting && recruiting.commits.length === 0,
      build: () => ({
        teamTake: `They can win now, sure - but zero commitments on the trail this cycle is the kind of thing that catches up with a program in two or three years.`,
        detail: [`Winning with the current roster papers over long-term problems. I'd want to see the recruiting picture improve before I fully buy in on this program's direction.`],
        concern: false,
      }),
    },
    {
      id: 'loss',
      applies: !won && game.result === 'L',
      build: () => ({
        teamTake: `I'm not going to pretend I'm surprised. ${teamName} dropped this one ${game.score.opponent}-${game.score.us}, and the warning signs were already there.`,
        detail: [`This is exactly what I flagged before it happened. The question now is whether the coaching staff actually adjusts.`],
        concern: true,
      }),
    },
  ];

  const chosen = pickStoryline(`${seedBase}-skeptic-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  const prevRight = prev?.data?.rightCount ?? 0;
  const prevTotal = prev?.data?.totalCount ?? 0;
  const rightCount = prevRight + (chosen.concern ? 1 : 0);
  const totalCount = prevTotal + 1;

  if (totalCount >= 3) {
    detailedSummary.push(`Scoreboard on my doubts this season: ${rightCount}-for-${totalCount}. I'm not just being difficult - I'm usually onto something.`);
  }
  if (prev) detailedSummary.push(`I raised concerns last week too ("${prev.verdict}") - some things don't change until someone forces the issue.`);

  return { teamTake: chosen.teamTake, detailedSummary, rightCount, totalCount };
}

// ============================== Jordan Blake ===============================
// National-picture, forward-looking. Rotates between the CFP/poll race, the
// recruiting trail, next week's scouting report, and program trajectory.

function buildJordanBlake(seedBase, teamName, teamSpotlight, game, playerSpotlight, top25, recruiting, nextGame, riser, prev) {
  const record = teamSpotlight.team.record;
  const streak = teamSpotlight.team.winLossStreak;
  const trendingUp = record.wins >= record.losses;
  const bowlLine = record.wins >= 6 ? `already bowl eligible at ${formatRecord(record)}` : `sitting at ${formatRecord(record)}`;
  const streakLine = streak ? (streak > 0 ? ` on a ${streak}-game win streak` : ` looking to snap a ${Math.abs(streak)}-game skid`) : '';

  const storylines = [
    {
      id: 'cfp-picture',
      applies: !!riser,
      build: () => ({
        teamTake: `Keep an eye on the CFP picture - ${riser.team.name.display} jumped ${riser.movement} spots this week, and movement like that is exactly what shapes the committee's thinking come November.${
          trendingUp ? ` ${teamName} needs to keep pace.` : ''
        }`,
        detail: [`${teamName} is ${bowlLine}${streakLine}. The bigger picture matters more than any single week this time of year.`],
      }),
    },
    {
      id: 'recruiting-trail',
      applies: !!recruiting,
      build: () => ({
        teamTake:
          recruiting.commits.length > 0
            ? `While everyone's focused on Saturdays, the more important story might be on the trail: the 2027 class sits at No. ${recruiting.nationalClassRank ?? '—'} nationally with ${recruiting.commits.length} commit${recruiting.commits.length === 1 ? '' : 's'} already in the fold.`
            : `Zero commitments doesn't mean zero progress - the class is still projected at No. ${recruiting.nationalClassRank ?? '—'} nationally, and the real work happens after the season.`,
        detail: [`Programs that win on Saturday and recruit well on Wednesday are the ones that sustain success instead of peaking for one year.`],
      }),
    },
    {
      id: 'next-game',
      applies: !!nextGame,
      build: () => {
        const rankedOpp = top25.teams.find((t) => t.team.id === nextGame.opponentId);
        return {
          teamTake: rankedOpp
            ? `The scouting report for next week matters more than this week's box score: a ranked opponent (No. ${rankedOpp.rank} ${nextGame.opponentName}) is exactly the measuring-stick game that defines how this season gets remembered.`
            : `Next up is ${nextGame.opponentName} - not a marquee matchup, but exactly the kind of game good teams are supposed to handle on the way to something bigger.`,
          detail: [`${teamName} is ${bowlLine}${streakLine}. Every rep this week is preparation for what's actually at stake down the schedule.`],
        };
      },
    },
    {
      id: 'player-spotlight',
      applies: !!playerSpotlight.spotlight,
      build: () => ({
        teamTake: `Don't lose sight of the individual storyline here: ${playerSpotlight.spotlight.name} put up ${headlineStatLine(playerSpotlight.spotlight)} - the kind of week that gets circled in postseason awards conversations if it keeps up.`,
        detail: [`${teamName} is ${bowlLine}${streakLine}. Individual excellence and team success are tracking together right now, which is exactly what you want to see.`],
      }),
    },
    {
      id: 'trajectory',
      applies: true,
      build: () => ({
        teamTake: `Zoom out for a second: ${teamName} is ${bowlLine}${streakLine}. Not every fan base gets to say that at this point in the season, and it's worth appreciating in the moment.`,
        detail: [`The bigger picture matters more than any single week this time of year - programs are built over months, not Saturdays.`],
      }),
    },
  ];

  const chosen = pickStoryline(`${seedBase}-insider-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  const prevTrajectory = prev?.data?.trajectoryStreak ?? 0;
  const trajectoryStreak = trendingUp ? (prevTrajectory > 0 ? prevTrajectory + 1 : 1) : prevTrajectory < 0 ? prevTrajectory - 1 : -1;

  let teamTake = chosen.teamTake;
  if (trajectoryStreak >= 3) {
    teamTake += ` This is the ${ordinal(trajectoryStreak)} straight week trending in the right direction - exactly the kind of sustained run committees start to notice.`;
  } else if (trajectoryStreak <= -3) {
    detailedSummary.push(`${Math.abs(trajectoryStreak)} straight weeks trending the wrong way is no longer a rough patch - it's the story of the season unless something changes.`);
  }
  if (prev) {
    detailedSummary.push(`Following up on last week: "${prev.verdict}" ${trendingUp ? 'That trajectory is holding.' : "That's worth revisiting given this week's result."}`);
  }

  return { teamTake, detailedSummary, trajectoryStreak, trendingUp };
}

export function buildPunditTakes({ top25, teamSpotlight, playerSpotlight, recruiting, nextGame }, previousPundits) {
  const seedBase = teamSpotlight.snapshotId;
  const teamName = teamSpotlight.team.name.display;
  const riser = biggestRiser(top25);
  const faller = biggestFaller(top25);
  const noNCTitle = top25.teams[0] ?? null;
  const game = teamSpotlight.game;

  const takes = [];

  // --- Kirk Fowler ---
  {
    const prev = findPrevious(previousPundits, 'analyst');
    const weekRecapOptions = noNCTitle
      ? [
          `${noNCTitle.team.name.display} still sits atop the board at ${formatRecord(noNCTitle.team.record)}, and the efficiency numbers back it up.`,
          `Nothing subjective about it - ${noNCTitle.team.name.display} is No. 1 and the tape supports the ranking.`,
          `Strip away the vibes and ${noNCTitle.team.name.display} still grades out as the most complete team in the country.`,
        ]
      : ['No poll data to work with yet this week - too early to draw conclusions from rankings alone.'];
    const weekRecap = pick(`${seedBase}-analyst-recap`, weekRecapOptions);

    const result = buildKirkFowler(seedBase, teamName, game, prev);
    takes.push({
      id: 'analyst',
      name: 'Kirk Fowler',
      role: "Numbers Don't Lie",
      colors: { primary: '#2b6cb0', secondary: '#e8f1fb' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: game ? `Efficiency grade: ${result.grade}` : 'Grade: incomplete',
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, prev ? 'see above for how this week compares' : null),
      data: { grade: result.grade, streak: result.streak ?? prev?.data?.streak ?? 0 },
    });
  }

  // --- Marcus "Big Mo" Odom ---
  {
    const prev = findPrevious(previousPundits, 'homer');
    const weekRecapOptions = [
      `Rankings are cute, but every fanbase in the country is watching what ${teamName} is building.`,
      `Forget the polls for a second - ${teamName} is the most fun team to watch right now, full stop.`,
      `I don't do "wait and see." I do "I called it," and I called this.`,
    ];
    const weekRecap = pick(`${seedBase}-homer-recap`, weekRecapOptions);

    const result = buildBigMo(seedBase, teamName, game, playerSpotlight, playerSpotlight.alsoNotable ?? [], nextGame, recruiting, prev);
    takes.push({
      id: 'homer',
      name: 'Marcus "Big Mo" Odom',
      role: 'Believe The Hype',
      colors: { primary: '#c05621', secondary: '#fdf1e7' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: game?.result === 'L' ? 'Still riding with this team - no notes.' : 'This team is for real. Circle it.',
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, null),
      data: { weeksHyped: result.weeksHyped ?? prev?.data?.weeksHyped ?? 0 },
    });
  }

  // --- Paul Rosenbaum ---
  {
    const prev = findPrevious(previousPundits, 'skeptic');
    const weekRecapOptions = faller
      ? [
          `${faller.team.name.display} fell ${Math.abs(faller.movement ?? 0)} spots this week - I said all along that ranking was too generous.`,
          `Rankings this early are mostly vibes. Case in point: ${faller.team.name.display} sliding after one bad week.`,
        ]
      : [`It's early. Nobody's proven anything yet, and I'm not ready to crown anybody off two or three games.`];
    const weekRecap = pick(`${seedBase}-skeptic-recap`, weekRecapOptions);

    const result = buildPaulRosenbaum(seedBase, teamName, game, top25, nextGame, recruiting, prev);
    takes.push({
      id: 'skeptic',
      name: 'Paul Rosenbaum',
      role: 'Prove It',
      colors: { primary: '#742a2a', secondary: '#fbeaea' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: 'I need to see more before I buy in.',
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, null),
      data: { rightCount: result.rightCount ?? prev?.data?.rightCount ?? 0, totalCount: result.totalCount ?? prev?.data?.totalCount ?? 0 },
    });
  }

  // --- Jordan Blake ---
  {
    const prev = findPrevious(previousPundits, 'insider');
    const weekRecapOptions = riser
      ? [
          `Keep an eye on the CFP picture - ${riser.team.name.display} jumped ${riser.movement} spots and is squarely in the conversation now.`,
          `The committee's eyes are on movement like ${riser.team.name.display}'s ${riser.movement}-spot climb this week.`,
        ]
      : [`Too early for CFP math, but the contenders are starting to separate from the pack.`];
    const weekRecap = pick(`${seedBase}-insider-recap`, weekRecapOptions);

    const result = buildJordanBlake(seedBase, teamName, teamSpotlight, game, playerSpotlight, top25, recruiting, nextGame, riser, prev);
    takes.push({
      id: 'insider',
      name: 'Jordan Blake',
      role: 'The Big Picture',
      colors: { primary: '#2f855a', secondary: '#e9f7ef' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: `Program trajectory: ${result.trendingUp ? 'trending up' : 'one to watch'}.`,
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, null),
      data: { trajectoryStreak: result.trajectoryStreak },
    });
  }

  return takes;
}

// --- Future extension point ---
// When a user-supplied LLM API key is available, a `generatePunditTakesLLM`
// function can replace this one: same inputs (top25/teamSpotlight/
// playerSpotlight/recruiting/nextGame/previousPundits), same output shape
// (id/name/role/colors stay fixed personas; weekRecap/teamTake/verdict/
// detailedSummary/memory become model-generated text, and `data` keeps
// carrying the running streak/track-record counters forward). The storyline
// pools in this file (which angle applies + which one got picked) would
// make a strong prompt scaffold even then - "pick one of these applicable
// angles and write it up" is a better-constrained prompt than "say
// something." Because generation already happens here at build time and is
// persisted to pundits.json, the LLM version only needs to run once per
// week (not per page view), and the web app doesn't need to change at all -
// it just reads whichever pundits.json got written.
