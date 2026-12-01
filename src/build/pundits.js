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

export function pick(seed, options) {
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

export function headlineStatLine(player) {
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

// ============================== Rece Davis ==============================
// The Authoritative Storyteller / The Analytical Authority - blends
// cinematic, prime-time scene-setting with rigorous X's-and-O's breakdown.
// Leads with the eye test (what the tape shows), not the stat sheet, though
// he still cites precise numbers to back up what he saw. No regional bias;
// sharply critical of poor discipline or lack of physicality, delivered
// with professional disappointment rather than anger. Willing to admit a
// prior read was wrong and pivot to what actually changed on film.

function buildReceDavis(seedBase, teamName, game, prev) {
  if (!game) {
    return {
      teamTake: `The lights aren't on yet for ${teamName} this season - no tape, no verdict. Prime time will have to wait.`,
      detailedSummary: [`Film grading requires a completed, published game - the story starts once the whistle blows.`],
      grade: 'incomplete',
    };
  }

  const eff = game.efficiency;
  const opp = game.opponentEfficiency;
  const grade = gradeFromEfficiency(game);
  const won = game.result === 'W';

  const storylines = [
    {
      id: 'trenches',
      applies: true,
      build: () =>
        (eff.sacksAllowed ?? 0) <= 1
          ? {
              teamTake: `Every broadcast starts the same way here: it's won or lost in the trenches. The offensive line surrendered just ${eff.sacksAllowed ?? 0} sack${eff.sacksAllowed === 1 ? '' : 's'} while the front seven collected ${eff.sacksFor ?? 0} of its own - that's A-gap discipline and processing speed on full display.`,
              detail: [`Pageantry aside, the line of scrimmage is where prime-time games are actually decided. This one was won up front, start to finish.`],
            }
          : {
              teamTake: `The tape doesn't lie: ${eff.sacksAllowed} sacks allowed is a protection issue, not a fluke. That's the kind of breakdown that turns a well-called game into a scramble.`,
              detail: [`Professional disappointment, not panic - but a line that can't hold its gap integrity under the lights will get exposed against better fronts.`],
            },
    },
    {
      id: 'redzone',
      applies: eff.redzoneAttempts >= 2,
      build: () =>
        eff.redzonePct >= 0.6
          ? {
              teamTake: `Watch the tape inside the 20 and it's clean football: ${eff.redzoneTDs}/${eff.redzoneAttempts} red zone trips finished in the end zone (${formatPct(eff.redzonePct)}). That's a coordinator who trusts his personnel in a phone booth.`,
              detail: [`Finishing drives under duress, with the field compressed, is where processing speed and execution separate contenders from pretenders.`],
            }
          : {
              teamTake: `${teamName} drove the field but the red zone told a different story: just ${eff.redzoneTDs}/${eff.redzoneAttempts} (${formatPct(eff.redzonePct)}). ${won ? 'The final score covers for it tonight, but' : ''} settling for field goals compressed the margin for error.`,
              detail: [`When the field shrinks, so does room for error - this offense needs a sharper plan once it crosses the 20.`],
            },
    },
    {
      id: 'turnovers',
      applies: eff.turnoverMargin !== 0,
      build: () =>
        eff.turnoverMargin > 0
          ? {
              teamTake: `The turnover margin - plus-${eff.turnoverMargin} on the night - was the crescendo moment of this one. ${eff.takeaways} takeaways changed the complexion of the game before the fourth quarter even started.`,
              detail: [`Takeaways compound: extra possessions, shortened fields, tired legs on the opposing sideline. That's winning the margins.`],
            }
          : {
              teamTake: `${teamName} finished ${eff.turnoverMargin} in the turnover column, and ${won ? 'survived it - a result the tape says was closer than it needed to be.' : 'that swing was the difference in this one.'}`,
              detail: [`Ball security is processing speed under pressure. This shows up on tape as much as in the box score.`],
            },
    },
    {
      id: 'third-down',
      applies: eff.thirdDownAttempts >= 5,
      build: () =>
        eff.thirdDownPct >= 0.45
          ? {
              teamTake: `${formatPct(eff.thirdDownPct)} on third down kept the sticks moving and the opposing sideline on its heels. That's scheme discipline holding up snap after snap.`,
              detail: [`Third down is the truest test of execution under pressure this sport offers. This was a well-coached performance.`],
            }
          : {
              teamTake: `${formatPct(eff.thirdDownPct)} on third down is a discipline issue as much as a talent one, ${won ? 'even in a win.' : 'and it shows up in the final margin.'} Drives that stall repeatedly put every other phase under stress.`,
              detail: [`This is the kind of thing that gets corrected on the practice field, not the sideline. Worth watching the next film session.`],
            },
    },
    {
      id: 'explosiveness',
      applies: eff.yardsPerPlayProxy != null,
      build: () =>
        eff.yardsPerPlayProxy >= 7
          ? {
              teamTake: `${eff.yardsPerPlayProxy} yards per play - this offense won in chunks, not increments, and chunk plays are what turn a broadcast into theatre.`,
              detail: [`Explosive-play offenses live and die by the week, but when the RPO game is clicking like this, it's the hardest style to defend on short notice.`],
            }
          : {
              teamTake: `${eff.yardsPerPlayProxy ?? 'N/A'} yards per play is below the standard this roster's talent should produce. ${won ? 'The final score dresses it up, but' : ''} this offense had to earn every yard the hard way tonight.`,
              detail: [`When the per-play average sags like this, the tape usually shows an offense that telegraphed its intentions. Worth a second look at the play mix.`],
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
                  ? `${teamName} dictated the pace of this broadcast, ${formatClock(eff.possessionSeconds)} to ${formatClock(opp.possessionSeconds)} in time of possession. That's a defense that got real rest and an offense that controlled the story.`
                  : `${teamName} lost the possession battle by a wide margin, ${formatClock(eff.possessionSeconds)} to ${formatClock(opp.possessionSeconds)}, and the defense carried more of the load than the script called for.`,
              detail: [`A possession gap that size is rarely an accident on tape - it's usually one offense imposing its will on tempo.`],
            }
          : {
              teamTake: `Time of possession was near even, ${formatClock(eff.possessionSeconds)} to ${formatClock(opp.possessionSeconds)} - this one was decided in the margins, not the clock.`,
              detail: [`When possession time is a wash, the story shifts to what each offense did with the opportunities it actually got.`],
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
                  ? `Line the two offenses up side by side on tape and it isn't close: ${teamName} averaged ${eff.yardsPerPlayProxy} yards per play to the opponent's ${opp.yardsPerPlayProxy}. That gap is the whole broadcast.`
                  : `Credit where it's due - the opponent actually out-gained ${teamName} on a per-play basis, ${opp.yardsPerPlayProxy} to ${eff.yardsPerPlayProxy}. ${won ? 'Winning that game anyway is what situational football is for.' : "That gap is exactly why this one got away, and I'll say so plainly."}`,
              detail: [
                `Red zone: ${teamName} ${formatPct(eff.redzonePct)} vs. opponent ${formatPct(opp.redzonePct)}. Third down: ${formatPct(eff.thirdDownPct)} vs. ${formatPct(opp.thirdDownPct)}.`,
              ],
            }
          : {
              teamTake: `This was an efficiency standoff on tape - ${eff.yardsPerPlayProxy} yards per play for ${teamName} against ${opp.yardsPerPlayProxy} for the opponent. Neither sideline held a clear edge.`,
              detail: [`Games this evenly matched come down to one or two explosive plays. Worth a second look at the film for the actual swing moment.`],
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
    const prevGrade = prev.data?.grade;
    if (prevGrade && grade > prevGrade) {
      detailedSummary.push(`Fair to admit last week's "${prevGrade}" read undersold this group - the tape this week says they were further along than I gave them credit for.`);
    } else if (prevGrade && grade < prevGrade) {
      detailedSummary.push(`A step back from last week's "${prevGrade}" grade. The film will show exactly where it came undone.`);
    } else if (prevGrade) {
      detailedSummary.push(`In line with last week's "${prevGrade}" grade - the eye test and the tape agree on the identity of this team.`);
    }
  }

  let teamTake = chosen.teamTake;
  if (streak >= 3) {
    teamTake += ` That's ${streak} straight weeks of sound, disciplined football - this isn't a hot streak, it's an identity.`;
  } else if (streak <= -3) {
    teamTake += ` That's ${Math.abs(streak)} straight weeks below the standard - the tape shows a pattern now, not a rough patch.`;
  }

  return { teamTake, detailedSummary, grade, streak };
}

// =========================== Marcus Spears ==========================
// The Trench Warrior / The Barbershop Analyst - a former LSU/Saban
// defensive end out of Baton Rouge who judges every game through the line
// of scrimmage. Physicality over finesse, always. Big, booming, southern-
// charm energy with his own catchphrases; readily "eats crow" with good
// humor when a team he doubted proves physical, but will mercilessly needle
// a group that can't tackle or protect the quarterback.

function buildBigMo(seedBase, teamName, game, playerSpotlight, alsoNotable, nextGame, recruiting, prev) {
  if (!game) {
    return {
      teamTake: `Ain't seen a snap yet and I'm already talking about the trenches - that's just how I'm built (laughs). Let's see who's really 'bout that life this year.`,
      detailedSummary: [`Can't grade gap integrity off a schedule release. Give me pads and a whistle first.`],
    };
  }

  const eff = game.efficiency;
  const won = game.result === 'W';
  const lost = game.result === 'L';

  const storylines = [
    {
      id: 'defense-bullied',
      applies: (eff.sacksFor ?? 0) >= 3,
      build: () => ({
        teamTake: `${eff.sacksFor} sacks?! That's not a stat line, that's a whooping. ${teamName}'s front was setting the edge and getting after the quarterback all night - that's grown man football right there.`,
        detail: [`You don't stumble into ${eff.sacksFor} sacks. That's gap integrity, that's a d-line eating, and I love to see it.`],
      }),
    },
    {
      id: 'offense-bullied',
      applies: (eff.sacksAllowed ?? 0) >= 3,
      build: () => ({
        teamTake: `Now I gotta keep it a hundred - ${eff.sacksAllowed} sacks allowed means ${teamName}'s front got bullied tonight. That's a hard conversation in the O-line room this week.`,
        detail: [`I'll say it how it is: can't win consistently getting your quarterback hit like that. Fix the trenches, fix the team.`],
      }),
    },
    {
      id: 'rushing-dominance',
      applies: (eff.rushingYards ?? 0) >= 180,
      build: () => ({
        teamTake: `${eff.rushingYards} yards on the ground - that's a front five moving grown men off the football play after play. You don't run for that many yards by accident, that's physical dominance.`,
        detail: [`Everybody wants to talk skill players, but that rushing total starts with five guys nobody puts on a poster. Respect the trenches.`],
      }),
    },
    {
      id: 'star-player-trenches',
      applies: won && !!playerSpotlight.spotlight,
      build: () => ({
        teamTake: `Everybody's gonna talk about ${playerSpotlight.spotlight.name} - ${headlineStatLine(playerSpotlight.spotlight)} - and that's earned, but that man doesn't get those numbers without somebody setting the edge and winning their gap up front first.`,
        detail: [`Skill players get the highlights, the trenches get the win. Both things can be true, and this week they were.`],
      }),
    },
    {
      id: 'lookahead-trenches',
      applies: !!nextGame,
      build: () => ({
        teamTake: `${nextGame.opponentName} is up next, and I already wanna know one thing: who's winning the line of scrimmage? That's the only matchup that tells me who really wins this one.`,
        detail: [`Everything else is window dressing until somebody proves they can win in the trenches. That's the whole ballgame to me.`],
      }),
    },
    {
      id: 'recruiting-trenches',
      applies: !!recruiting && recruiting.commits.length > 0,
      build: () => ({
        teamTake: `${recruiting.commits.length} commit${recruiting.commits.length === 1 ? '' : 's'} in the class, and I hope some of 'em are hogs up front, 'cause championships get built in the trenches, not on a highlight reel.`,
        detail: [`Skill guys fill up a timeline. Linemen fill up a trophy case. I want to see both on this recruiting board.`],
      }),
    },
    {
      id: 'loss-crow',
      applies: lost,
      build: () => ({
        teamTake: `Gotta eat some crow tonight - I liked what I saw from this group up front coming in, and the tape said different. That's football, I'll own it.`,
        detail: [`I'll always tell you the truth, even when it's on me. Get back in the weight room and let's see the response.`],
      }),
    },
  ];

  const chosen = pickStoryline(`${seedBase}-homer-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  const weeksHyped = (prev?.data?.weeksHyped ?? 0) + 1;
  if (weeksHyped >= 3) {
    detailedSummary.push(
      lost
        ? `Week ${weeksHyped} of me talking trenches and I'm not switching up over one bad night up front. Grown man football takes time.`
        : `Week ${weeksHyped} straight of this front winning its matchup. At some point that's not a hot streak, that's an identity (laughs).`
    );
  }
  if (prev) detailedSummary.push(`And hey - last week I said "${prev.verdict}" I'm sticking with that.`);

  return { teamTake: chosen.teamTake, detailedSummary, weeksHyped };
}

// ============================ Paul Finebaum ==============================
// The Elitist Gatekeeper / The Provocateur - "The Voice of the SEC." Judges
// every result through a strict conference-supremacy lens: his own team's
// SEC wins and the SEC's ranked teams generally get reverence (even through
// a bad week), non-SEC ranked teams are presumed frauds until they beat
// somebody real, and anything outside the Top 25 barely registers as worth
// discussing. Smug, rarely concedes a point, and holds a running grudge
// against whichever program he's most recently called a fraud.

function buildPaulFinebaum(seedBase, teamName, team, game, top25, prev) {
  const isSEC = team.conference === 'SEC';

  if (!game) {
    return {
      teamTake: `No games, no data, no opinion on ${teamName} specifically yet - though I can already tell you which conference's teams are being overrated in the preseason polls.`,
      detailedSummary: [],
      verdict: 'Ask me after they play someone.',
      grudgeTeam: prev?.data?.grudgeTeam ?? null,
    };
  }

  const margin = Math.abs(game.score.margin);
  const won = game.result === 'W';
  const oppEntry = top25.teams.find((t) => t.team.id === game.opponent.id) ?? null;
  const oppRanked = !!oppEntry;
  const oppSEC = oppEntry?.team.conference === 'SEC';
  const secCount = top25.teams.filter((t) => t.team.conference === 'SEC').length;

  // Each branch below is gated by a category of result (won vs. an unranked
  // team, a fraud non-SEC ranked win, a loss, etc.) and those categories are
  // mutually exclusive - the same category recurs constantly over a season
  // (most weeks are a win over an unranked team), so a single fixed template
  // per branch reads as repetitive fast. `pick()` rotates the phrasing
  // within whichever branch fires, using a sub-seed so it still varies
  // deterministically week to week even when the category doesn't change.
  const storylines = [
    {
      id: 'cupcake-close',
      applies: won && !oppRanked && margin <= 10,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-cupcake-close`, [
          `A ${margin}-point win over an unranked ${game.opponent.name ?? 'opponent'} isn't something to celebrate - it's a warning sign. Programs with real, dynasty-level aspirations put these games away by halftime.`,
          `${margin} points is not the margin I'd expect against an unranked ${game.opponent.name ?? 'opponent'}. That kind of thing gets you beat the week it actually matters.`,
          `Let the record show ${teamName} needed until the final whistle to shake an unranked opponent. That's not a badge of toughness, it's a red flag.`,
        ]),
        detail: [`Struggling to pull away from unranked competition is exactly the kind of thing that gets exposed the moment the schedule turns real.`],
        verdict: 'Too close for comfort against nobody.',
      }),
    },
    {
      id: 'cupcake-blowout',
      applies: won && !oppRanked && margin > 10,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-cupcake-blowout`, [
          `${teamName} took care of an opponent that had no business being competitive. That's what's supposed to happen - I'm not handing out credit for beating a team that was never going to win. Functionally irrelevant to anything that matters.`,
          `A ${margin}-point win over an unranked opponent is the bare minimum, not a statement. Nobody's résumé gets built in games like this.`,
          `${game.opponent.name ?? 'That opponent'} was never going to beat ${teamName}, so let's not pretend this told us anything we didn't already know.`,
        ]),
        detail: [`Beating teams you're supposed to beat isn't a résumé, it's a bare minimum. Check back when the schedule turns real.`],
        verdict: 'Irrelevant. Ask me again after a real opponent.',
      }),
    },
    {
      id: 'fraud-exposed',
      applies: won && oppRanked && !oppSEC,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-fraud`, [
          `${teamName} just proved what I've been saying about ${game.opponent.name} all along - that ranking was fraudulent, and now everyone else gets to see it too.`,
          `Another non-SEC ranking exposed. ${game.opponent.name} looked the part right up until they played somebody real.`,
          `File ${game.opponent.name} under "frauds confirmed." That ranking was never going to survive contact with the SEC.`,
        ]),
        detail: [`Rankings built outside the SEC inflate fast and deflate faster the moment they play someone that hits back. This is exactly that.`],
        verdict: 'Exposed for what they always were: a fraud.',
        grudge: game.opponent.name,
      }),
    },
    {
      id: 'sec-on-sec',
      applies: won && oppRanked && oppSEC,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-sec-on-sec`, [
          `A ranked SEC-on-SEC win says more than anything else on the schedule this year. This is what the conference is built on - beating good teams, not padding a résumé against nobody.`,
          `That's a real win against a real conference opponent. This is the difference between the SEC and everyone pretending to be the SEC.`,
          `Beating a ranked SEC team is worth ten of whatever the rest of the country is calling a quality win this week.`,
        ]),
        detail: [`This is the difference between the SEC and everyone else: there's no easy week, and ${teamName} just proved it can handle one.`],
        verdict: 'This is what the SEC is supposed to look like.',
      }),
    },
    {
      id: 'sec-loss',
      applies: !won && isSEC,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-sec-loss`, [
          `This is an unmitigated disaster. ${teamName} represents the SEC, and losing ${game.score.opponent}-${game.score.us} like that is an embarrassment the program doesn't get to explain away.`,
          `No spin on this one. ${teamName} lost ${game.score.opponent}-${game.score.us}, and a result like that is an embarrassment for a program that's supposed to be held to a higher standard.`,
          `${teamName} ${game.score.opponent}-${game.score.us}. Say what you want about the circumstances - the SEC doesn't grade on a curve, and neither do I.`,
        ]),
        detail: [`I don't care what the excuse is. Programs with dynasty aspirations don't have weeks like this - and if they do, it says everything about where they actually are right now.`],
        verdict: 'Unmitigated disaster. No excuses.',
      }),
    },
    {
      id: 'non-sec-loss',
      applies: !won && !isSEC,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-non-sec-loss`, [
          `Right on schedule. ${teamName} losing ${game.score.opponent}-${game.score.us} is exactly the ceiling I've been talking about outside the SEC - I'm not surprised, and neither should you be.`,
          `${teamName} ${game.score.opponent}-${game.score.us}. This is what happens outside the SEC eventually. It's not complicated.`,
        ]),
        detail: [`This is what happens when a program without the infrastructure of a real conference runs into real competition. Some things don't change.`],
        verdict: 'Right on schedule.',
      }),
    },
    {
      id: 'national-picture',
      applies: true,
      build: () => ({
        teamTake: pick(`${seedBase}-skeptic-national`, [
          `Zoom out for a second: ${secCount} SEC teams in this week's Top 25. That's not conference bias talking, that's just where the depth actually is.`,
          `While everyone argues about eye tests, the board keeps saying the same thing every week: ${secCount} SEC teams ranked, and it's not close.`,
          `People love to call it SEC bias. I call it ${secCount} teams that would beat most of the rest of this Top 25 on a neutral field.`,
        ]),
        detail: [`The eye test and the actual results rarely disagree for long. This is one of those times.`],
        verdict: `The board doesn't lie: ${secCount} SEC teams and counting.`,
      }),
    },
  ];

  const chosen = pickStoryline(`${seedBase}-skeptic-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  const prevGrudge = prev?.data?.grudgeTeam ?? null;
  const grudgeTeam = chosen.grudge ?? prevGrudge ?? null;
  if (prevGrudge && chosen.grudge !== prevGrudge) {
    detailedSummary.push(`As I've been saying about ${prevGrudge} for weeks now - some things don't change until someone forces the issue.`);
  }
  if (prev) detailedSummary.push(`I said last week: "${prev.verdict}" I'm not walking that back.`);

  return { teamTake: chosen.teamTake, detailedSummary, verdict: chosen.verdict, grudgeTeam };
}

// ============================== Desmond Howard ===============================
// The Enthusiastic Homer / The Player's Voice - a former Heisman winner who
// brings the perspective of an elite athlete. Fiercely loyal to Michigan
// and the Big Ten (handled at the weekly-recap level, since our franchise
// team isn't Michigan), skeptical of Ohio State and Notre Dame, and
// otherwise just loves a playmaker: skill players, speed, return men. Big,
// booming laugh; loses good-naturedly and moves right on to the next thing.

function buildDesmondHoward(seedBase, teamName, game, playerSpotlight, alsoNotable, nextGame, recruiting, prev) {
  if (!game) {
    return {
      teamTake: `Season hasn't even kicked off and I'm already looking for this team's next big-play guy (laughs). Somebody's about to have a moment.`,
      detailedSummary: [`Can't talk speed and swagger off a schedule release - give me a Saturday first.`],
      trendingUp: true,
    };
  }

  const eff = game.efficiency;
  const won = game.result === 'W';

  const storylines = [
    {
      id: 'star-player',
      applies: !!playerSpotlight.spotlight,
      build: () => ({
        teamTake: `Can we talk about ${playerSpotlight.spotlight.name} for a second?! ${headlineStatLine(playerSpotlight.spotlight)} - that man is a straight-up PLAYMAKER, and I love watching guys who can change a game in one snap.`,
        detail: [`That's the kind of speed and juice that gets a coordinator up at night trying to figure out how to stop it. Hahaha!`],
      }),
    },
    {
      id: 'explosiveness',
      applies: eff.yardsPerPlayProxy != null && eff.yardsPerPlayProxy >= 7,
      build: () => ({
        teamTake: `${eff.yardsPerPlayProxy} yards a pop?! That's not an offense, that's track practice with a football (laughs). Speed kills, every single time.`,
        detail: [`When an offense is hitting chunk plays like that, it's because somebody on the field is simply faster than everybody else. Gotta respect it.`],
      }),
    },
    {
      id: 'depth-playmakers',
      applies: won && alsoNotable.length >= 2,
      build: () => ({
        teamTake: `It wasn't just one guy - ${alsoNotable.map((p) => p.name).join(', ')} all flashed this week too. That's not a team with a playmaker, that's a team FULL of them. Swagger for days.`,
        detail: [`I love a team with more than one guy who can take it the distance. Makes the offense impossible to key on.`],
      }),
    },
    {
      id: 'lookahead',
      applies: !!nextGame,
      build: () => ({
        teamTake: `${nextGame.opponentName} is next, and I already can't wait to see who steps up and makes the play everybody's gonna be talking about Monday morning.`,
        detail: [`Every week is a new chance for a guy nobody's heard of to become a household name. That's why I love this sport.`],
      }),
    },
    {
      id: 'recruiting-speed',
      applies: !!recruiting && recruiting.commits.length > 0,
      build: () => ({
        teamTake: `${recruiting.commits.length} commit${recruiting.commits.length === 1 ? '' : 's'} in the class - I hope at least one of 'em can fly, 'cause you can't ever have enough speed on a roster. Speed changes GAMES.`,
        detail: [`Give me a track guy who can catch a football over just about anything else on a recruiting board. Hahaha, I'm serious!`],
      }),
    },
    {
      id: 'loss-laugh',
      applies: !won,
      build: () => ({
        teamTake: `Rough one, not gonna sugarcoat it (laughs) - but I promise you there's a playmaker on this roster who's gonna have a big response game. I can feel it.`,
        detail: [`One game doesn't erase the talent on this roster. Give it a week, the speed shows back up.`],
      }),
    },
  ];

  const chosen = pickStoryline(`${seedBase}-insider-storyline`, storylines).build();
  const detailedSummary = [...chosen.detail];

  const trendingUp = won;
  const prevTrajectory = prev?.data?.trajectoryStreak ?? 0;
  const trajectoryStreak = trendingUp ? (prevTrajectory > 0 ? prevTrajectory + 1 : 1) : prevTrajectory < 0 ? prevTrajectory - 1 : -1;

  if (trajectoryStreak >= 3) {
    detailedSummary.push(`That's ${trajectoryStreak} straight weeks of pure swagger. This team is FUN right now, hahaha!`);
  } else if (trajectoryStreak <= -3) {
    detailedSummary.push(`Rough stretch, ${Math.abs(trajectoryStreak)} weeks now, but I'm not betting against this much talent for long (laughs).`);
  }
  if (prev) detailedSummary.push(`Last week I said "${prev.verdict}" - still feeling good about that one.`);

  return { teamTake: chosen.teamTake, detailedSummary, trajectoryStreak };
}

// The fixed 4-persona roster, duplicated here (rather than importing from
// buildPunditTakes' per-persona builders) since this bye-week path is a
// completely separate construction from the normal per-storyline one below -
// it doesn't touch any of buildReceDavis/buildBigMo/etc., so the normal
// (non-bye) path is unaffected by this branch existing at all.
const BYE_WEEK_PERSONAS = [
  { id: 'analyst', name: 'Rece Davis', role: 'The Eye Test', colors: { primary: '#2b6cb0', secondary: '#e8f1fb' } },
  { id: 'trenches', name: 'Marcus Spears', role: 'Grown Man Football', colors: { primary: '#c05621', secondary: '#fdf1e7' } },
  { id: 'skeptic', name: 'Paul Finebaum', role: 'The Voice of the SEC', colors: { primary: '#742a2a', secondary: '#fbeaea' } },
  { id: 'insider', name: 'Desmond Howard', role: 'Speed & Swagger', colors: { primary: '#2f855a', secondary: '#e9f7ef' } },
];

// On the user's own bye week there's no game of theirs to grade - each
// persona instead comments through their own established lens (same data-
// source-per-persona idea as buildReceDavis/buildBigMo/buildPaulFinebaum/
// buildDesmondHoward above, just applied to bye-week material): Rece and
// Marcus both read the notable result from around the country
// (weeklyGames - see the weeklyGamesWeek comment in build.js for how that's
// chosen on a bye), but through different lenses (overall efficiency vs.
// the trenches); Paul reads the current Top 25 board itself (independent of
// any single game, true to his conference-supremacy fixation); Desmond reads
// whichever of the two data sources actually has a playmaker-friendly angle
// (a big scoring number, or a Big Ten team in the poll). This is what keeps
// the four takes from reading as the same sentence four times, same as the
// non-bye path already ensures. Each persona's running `data` (streak/
// grudgeTeam/etc.) is carried forward untouched so next week's real takes
// pick back up exactly where they left off, rather than resetting on the bye.
function buildByeWeekPunditTakes(seedBase, teamName, weeklyGames, top25, nextGame, previousPundits) {
  const notableGame = weeklyGames.length > 0 ? [...weeklyGames].sort((a, b) => (b.winnerEfficiency.totalYards ?? 0) - (a.winnerEfficiency.totalYards ?? 0))[0] : null;
  const secCount = top25.teams.filter((t) => t.team.conference === 'SEC').length;
  const topTeam = top25.teams[0] ?? null;
  const michigan = top25.teams.find((t) => t.team.name.display === 'Michigan');
  const lookaheadClause = nextGame ? ` before ${teamName} is back at it against ${nextGame.opponentName}` : '';

  function take(persona, opts) {
    const prev = findPrevious(previousPundits, persona.id);
    return {
      id: persona.id,
      name: persona.name,
      role: persona.role,
      colors: persona.colors,
      weekRecap: opts.weekRecap,
      teamTake: opts.teamTake,
      verdict: opts.verdict,
      detailedSummary: opts.detailedSummary,
      memory: memoryLine(prev, null),
      data: prev?.data ?? {},
    };
  }

  const kirk = notableGame
    ? {
        weekRecap: pick(`${seedBase}-bye-kirk-recap`, [
          `Quiet week for ${teamName}, so let's break down tape from elsewhere.`,
          `No game to grade for ${teamName} this week - plenty of film from around the country to dig into instead.`,
        ]),
        teamTake: `${notableGame.winner.name.display}'s ${notableGame.winnerScore}-${notableGame.loserScore} win over ${notableGame.loser.name.display} is the cleanest performance on the board this week - that's a team playing complete, disciplined football.`,
        verdict: 'Nothing to grade for us this week.',
        detailedSummary: [`With no tape on ${teamName} to break down${lookaheadClause}, the eye test turns elsewhere for the week.`],
      }
    : {
        weekRecap: `${teamName} is off this week - not much to grade anywhere on the board.`,
        teamTake: `A quiet week across the board gives the coaching staff a real chance to self-scout without game-week pressure.`,
        verdict: 'Nothing to grade for us this week.',
        detailedSummary: [`Bye weeks are for fixing what tape already showed${lookaheadClause}.`],
      };

  const marcus = notableGame
    ? {
        weekRecap: pick(`${seedBase}-bye-marcus-recap`, [
          `${teamName}'s off, so I'm watching trenches everywhere else this week (laughs).`,
          `No game for ${teamName} this week, so let's talk about who was winning up front around the country.`,
        ]),
        teamTake: `${notableGame.winner.name.display} put up ${notableGame.winnerEfficiency.rushingYards ?? notableGame.winnerScore} on the ground against ${notableGame.loser.name.display} - that's a front five moving grown men off the football, bye week or not.`,
        verdict: 'Respect the trenches, even on a bye.',
        detailedSummary: [`Every week there's a line of scrimmage worth talking about somewhere - this week it just wasn't ${teamName}'s.`],
      }
    : {
        weekRecap: `${teamName}'s on a bye - good week for that front to get healthy (laughs).`,
        teamTake: `Bye week's a blessing for the O-line room - bumps and bruises heal, technique gets cleaned up.`,
        verdict: 'Rest week for the trenches.',
        detailedSummary: [`Can't grade gap integrity off a bye${lookaheadClause} - but the extra practice reps never hurt.`],
      };

  const paul = topTeam
    ? {
        weekRecap: pick(`${seedBase}-bye-paul-recap`, [
          `${teamName} being off doesn't change the only thing that matters - ${secCount} SEC teams in this week's Top 25.`,
          `While ${teamName}'s idle, let's talk about the board: ${secCount} SEC teams ranked, same as every week.`,
        ]),
        teamTake: `${topTeam.team.name.display} sitting at No. 1${topTeam.team.conference === 'SEC' ? ' is exactly what happens when the SEC runs the sport' : ' outside the SEC is cute - ask me again after they play someone real'}.`,
        verdict: `The board doesn't take a bye week.`,
        detailedSummary: [`A bye week is a good time to remember the board doesn't care whether ${teamName} played or not - the SEC's case makes itself every single week.`],
      }
    : {
        weekRecap: `${teamName} on a bye doesn't move my opinion of anyone else one inch.`,
        teamTake: `Nobody's proven anything new this week - least of all a team that didn't even play.`,
        verdict: 'No games, no change of heart.',
        detailedSummary: [`I'll have plenty to say once ${teamName} is back on the field${lookaheadClause}.`],
      };

  const jordan = notableGame
    ? {
        weekRecap: michigan
          ? pick(`${seedBase}-bye-jordan-recap`, [
              `${teamName}'s on a bye, but Michigan's still sitting pretty at No. ${michigan.rank} - I see you (laughs).`,
              `Bye week for us, but the Big Ten's still doing Big Ten things - Michigan at No. ${michigan.rank}.`,
            ])
          : `${teamName}'s off this week, so I went looking for a playmaker somewhere else to get excited about.`,
        teamTake: `${notableGame.winner.name.display} hanging ${notableGame.winnerScore} on somebody is exactly the kind of showcase I love watching, even when it's not our guys.`,
        verdict: 'Still found some swagger this week.',
        detailedSummary: [`There's always a playmaker somewhere worth talking about${lookaheadClause} - this week it just wasn't in ${teamName}'s box score.`],
      }
    : {
        weekRecap: `${teamName}'s off, so I'm just out here missing football for a week (laughs).`,
        teamTake: `Bye weeks are rough when you love the game this much - but it makes the return that much sweeter.`,
        verdict: 'Missing the speed and swagger already.',
        detailedSummary: [`Give it a week${lookaheadClause} - somebody on this roster is due for a moment.`],
      };

  return [
    take(BYE_WEEK_PERSONAS[0], kirk),
    take(BYE_WEEK_PERSONAS[1], marcus),
    take(BYE_WEEK_PERSONAS[2], paul),
    take(BYE_WEEK_PERSONAS[3], jordan),
  ];
}

export function buildPunditTakes({ top25, teamSpotlight, playerSpotlight, recruiting, nextGame, weeklyGames, isByeWeek }, previousPundits) {
  const seedBase = teamSpotlight.snapshotId;
  const teamName = teamSpotlight.team.name.display;

  if (isByeWeek) return buildByeWeekPunditTakes(seedBase, teamName, weeklyGames ?? [], top25, nextGame, previousPundits);

  const faller = biggestFaller(top25);
  const noNCTitle = top25.teams[0] ?? null;
  const game = teamSpotlight.game;

  const takes = [];

  // --- Rece Davis ---
  {
    const prev = findPrevious(previousPundits, 'analyst');
    const weekRecapOptions = noNCTitle
      ? [
          `${noNCTitle.team.name.display} still sits atop the board at ${formatRecord(noNCTitle.team.record)}, and the tape backs up the ranking - no illusions, just execution.`,
          `Strip away the pageantry and ${noNCTitle.team.name.display} still grades out as the most complete team in the country on film.`,
          `No regional lens needed here: ${noNCTitle.team.name.display} at No. 1 is exactly what the eye test says it should be.`,
        ]
      : ['No poll data to work with yet this week - too early to let rankings do the talking before the tape does.'];
    const weekRecap = pick(`${seedBase}-analyst-recap`, weekRecapOptions);

    const result = buildReceDavis(seedBase, teamName, game, prev);
    takes.push({
      id: 'analyst',
      name: 'Rece Davis',
      role: 'The Eye Test',
      colors: { primary: '#2b6cb0', secondary: '#e8f1fb' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: game ? `Film grade: ${result.grade}` : 'Film grade: incomplete',
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, prev ? 'see above for how this week compares' : null),
      data: { grade: result.grade, streak: result.streak ?? prev?.data?.streak ?? 0 },
    });
  }

  // --- Marcus Spears ---
  {
    const prev = findPrevious(previousPundits, 'trenches');
    const weekRecapOptions = [
      `I don't care what the polls say, I care who's winning up front - that's the only ranking that matters to me.`,
      `Rankings are for people who don't watch the trenches. I watch the trenches.`,
      `Forget the eye candy - tell me who's setting the edge and I'll tell you who's really good this year.`,
    ];
    const weekRecap = pick(`${seedBase}-homer-recap`, weekRecapOptions);

    const result = buildBigMo(seedBase, teamName, game, playerSpotlight, playerSpotlight.alsoNotable ?? [], nextGame, recruiting, prev);
    takes.push({
      id: 'trenches',
      name: 'Marcus Spears',
      role: 'Grown Man Football',
      colors: { primary: '#c05621', secondary: '#fdf1e7' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: game?.result === 'L' ? "Eating crow, but I'm not off this team." : 'Won it in the trenches. That\'s real.',
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, null),
      data: { weeksHyped: result.weeksHyped ?? prev?.data?.weeksHyped ?? 0 },
    });
  }

  // --- Paul Finebaum ---
  {
    const prev = findPrevious(previousPundits, 'skeptic');
    const fallerIsSEC = faller?.team.conference === 'SEC';
    const topIsSEC = noNCTitle?.team.conference === 'SEC';
    const weekRecapOptions = faller
      ? fallerIsSEC
        ? [
            `Don't read too much into ${faller.team.name.display} dropping ${Math.abs(faller.movement ?? 0)} spots - the SEC doesn't need to explain itself over one week.`,
            `Even the SEC's worst week beats most conferences' best. ${faller.team.name.display} slipping a few spots means nothing.`,
          ]
        : [
            `${faller.team.name.display} falling ${Math.abs(faller.movement ?? 0)} spots is exactly what happens when a non-SEC "contender" finally plays somebody.`,
            `Rankings this early are mostly vibes outside the SEC. Case in point: ${faller.team.name.display} sliding after one bad week.`,
          ]
      : noNCTitle
        ? topIsSEC
          ? [
              `${noNCTitle.team.name.display} sitting at No. 1 is the natural order of things. The SEC runs through teams like this - everyone else is auditioning for second place.`,
              `Nothing subjective about it - ${noNCTitle.team.name.display} at the top is the standard, not an upset waiting to happen.`,
            ]
          : [
              `${noNCTitle.team.name.display} at No. 1 outside the SEC? Cute. Let's revisit that ranking after they actually play somebody.`,
              `Enjoy it while it lasts, ${noNCTitle.team.name.display} - non-SEC No. 1s have a shelf life, and it's usually short.`,
            ]
        : [`It's early. Most of these rankings will look embarrassing by November, especially outside the SEC.`];
    const weekRecap = pick(`${seedBase}-skeptic-recap`, weekRecapOptions);

    const result = buildPaulFinebaum(seedBase, teamName, teamSpotlight.team, game, top25, prev);
    takes.push({
      id: 'skeptic',
      name: 'Paul Finebaum',
      role: 'The Voice of the SEC',
      colors: { primary: '#742a2a', secondary: '#fbeaea' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: result.verdict,
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, null),
      data: { grudgeTeam: result.grudgeTeam ?? prev?.data?.grudgeTeam ?? null },
    });
  }

  // --- Desmond Howard ---
  {
    const prev = findPrevious(previousPundits, 'insider');
    const michigan = top25.teams.find((t) => t.team.name.display === 'Michigan');
    const rival = top25.teams.find((t) => t.team.name.display === 'Ohio State' || t.team.name.display === 'Notre Dame');
    const weekRecapOptions = michigan
      ? [
          `Michigan sitting at No. ${michigan.rank} and I'm not even a little surprised (laughs). Told y'all about this team.`,
          `The maize and blue are right there at No. ${michigan.rank}. Big Ten swagger, baby!`,
        ]
      : rival && (rival.movement ?? 0) < 0
        ? [
            `${rival.team.name.display} slipping this week? Shocking. Absolutely shocking (laughs). Called it.`,
            `I don't want to say I told you so about ${rival.team.name.display}... actually, I do want to say that. I told you so!`,
          ]
        : [
            `Forget the polls for a second - somewhere out there is a playmaker nobody's talking about yet, and I can't wait to find him.`,
            `Give me speed, give me swagger, give me a guy who can take it to the house - that's what I'm watching for every single week.`,
          ];
    const weekRecap = pick(`${seedBase}-insider-recap`, weekRecapOptions);

    const result = buildDesmondHoward(seedBase, teamName, game, playerSpotlight, playerSpotlight.alsoNotable ?? [], nextGame, recruiting, prev);
    takes.push({
      id: 'insider',
      name: 'Desmond Howard',
      role: 'Speed & Swagger',
      colors: { primary: '#2f855a', secondary: '#e9f7ef' },
      weekRecap,
      teamTake: result.teamTake,
      verdict: game?.result === 'W' ? 'Certified playmaker performance. Circle it.' : 'Give it a week - the speed shows back up.',
      detailedSummary: result.detailedSummary,
      memory: memoryLine(prev, null),
      data: { trajectoryStreak: result.trajectoryStreak },
    });
  }

  return takes;
}

// --- LLM-backed sibling ---
// Same fixed 4-persona roster, same PunditTake output shape as
// buildPunditTakes above - only the prose fields (weekRecap/teamTake/
// verdict/detailedSummary) are model-generated; id/name/role/colors stay
// fixed so the UI never sees an unexpected persona, and `memory` is
// resolved here from previousPundits the same way memoryLine() does above,
// not left to the model. Called from generateNarratives.js, which already
// loaded `sources` (storytelling instructions + personas text, shared
// across all three narrative artifacts) and built `dataContext` (real
// per-week data, see src/build/llm/promptContext.js) once per week.
import { generateJSON } from './llm/index.js';
import { assembleNarrativePrompt } from './llm/promptAssembly.js';

const PUNDITS_LLM_PERSONAS = [
  { id: 'analyst', name: 'Rece Davis', role: 'The Eye Test', colors: { primary: '#2b6cb0', secondary: '#e8f1fb' } },
  { id: 'trenches', name: 'Marcus Spears', role: 'Grown Man Football', colors: { primary: '#c05621', secondary: '#fdf1e7' } },
  { id: 'skeptic', name: 'Paul Finebaum', role: 'The Voice of the SEC', colors: { primary: '#742a2a', secondary: '#fbeaea' } },
  { id: 'insider', name: 'Desmond Howard', role: 'Speed & Swagger', colors: { primary: '#2f855a', secondary: '#e9f7ef' } },
];

const PUNDITS_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    takes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          personaId: { type: 'string', enum: PUNDITS_LLM_PERSONAS.map((p) => p.id) },
          weekRecap: { type: 'string' },
          teamTake: { type: 'string' },
          verdict: { type: 'string' },
          detailedSummary: { type: 'array', items: { type: 'string' } },
        },
        required: ['personaId', 'weekRecap', 'teamTake', 'verdict', 'detailedSummary'],
      },
    },
  },
  required: ['takes'],
};

export async function generatePunditTakesLLM({ sources, dataContext }, previousPundits) {
  const artifactInstructions = [
    'You are writing the "Pundits Desk" - four short weekly takes, one per persona, reacting to the spotlighted team\'s place in the sport, not filing a box-score recap.',
    'THEMATIC CENTER OF GRAVITY: this is national-scale program talk, not a stat sheet. Box-score numbers are supporting evidence, never the point of the take - the point is always one of these bigger questions:',
    '  - Contender or pretender? Where does this team actually sit nationally/in-conference right now - are they a real threat at the level their record/ranking suggests, or is there a gap between the perception and the substance?',
    '  - Was there something special (or alarming) about this specific game - a signature win, a bad loss, a performance that changes how the team should be talked about?',
    '  - Are they consistent, or wildly variable week to week? Is this a program building real momentum/an identity, or one that flashes and disappears?',
    '  - How do they compare to the rest of the landscape this week - ranked rivals, conference peers, teams they\'ll be measured against (draw on top25, otherNotableResultsThisWeek, poll movement, prestige, ratings)?',
    '  - Is there a real transfer-portal or roster-continuity storyline worth raising? Only if the data actually supports one (e.g. a notable name in recruiting.commits, a portal note in the context data) - if there\'s no such signal this week, do not invent one; use a different angle from this list instead.',
    'Box-score numbers (yardage, completion rate, red-zone conversion, etc.) may appear as a supporting detail inside a take, but a take should never be structured as "here is a stat, here is what it means" - it should be structured as "here is my read on this program, and here is the evidence for it."',
    'For EVERY positive claim any persona makes, pair it with a real underlying complication from the data (the counter-narrative filter from the storytelling instructions) - do not write pure hype with nothing to weigh against it. The complication can be a stat, but it can just as easily be schedule strength, an ugly quarter, a shaky performance against a bad team, or where they\'d actually rank against the teams they\'re being compared to.',
    'CROSS-PERSONA VARIETY IS REQUIRED, ENFORCE IT MECHANICALLY: each of the four personas must anchor their teamTake on a DIFFERENT one of the big questions above (or a genuinely different specific angle within the same question) - no two personas should be answering the same question this week. Before finalizing, check what question each teamTake is actually answering; if two overlap, rewrite one. The same rule applies one level down: no single stat (red-zone efficiency especially) may be the primary evidence for more than one persona\'s teamTake.',
    'SENTENCE-SHAPE VARIETY IS REQUIRED, NOT JUST CONTENT VARIETY, ENFORCED AT THE GRAMMAR LEVEL: check the literal first word of every one of the four teamTake strings before finalizing - NONE of them may end in "-ing" (Evaluating, Examining, Assessing, Opening, Surviving, Putting, Facing, or any other "-ing" word - this has been tried repeatedly and keeps failing because a new "-ing" word gets swapped in for a banned one, so the rule is: no "-ing" opener at all, not a shrinking blocklist). Instead use a different one of these opener CATEGORIES per persona and per week - a number/the score first, the opponent\'s name first, a blunt verdict with no setup, a player\'s name first, a direct question - and write fresh wording for whichever category you pick each time; these are categories to invent language for, not phrases to reuse. In particular, the phrase "the real story was" is now banned outright (it was tried as an example once and got adopted as a template) - if that phrase, or any other specific wording that has appeared in a previous week\'s take for this team, shows up again, that\'s the same failure mode and needs to be rewritten. The construction "[Team] through the [lens/framework] of national contender standards/status reveals..." stays banned outright too, in any tense or word order. Before finalizing, also compare each persona\'s teamTake this week against their own take from last week (shown below, when available) - if the opening words or overall sentence shape are the same pattern with only the specifics swapped, rewrite it.',
    'VOICE: every field, including detailedSummary, is that persona speaking in first person about their own opinion - "I think," "I\'m not buying it," "give me pads and a whistle first." Never write a persona\'s own name in third person as the subject of a sentence in their own take (e.g. NOT "Marcus Spears watches these games knowing..." or "Paul Finebaum sees no legitimate threat here" - that is a broadcast-bio register, not this persona talking). This has happened before across multiple personas in the same week and reads as a distinct malfunction - check every sentence of every detailedSummary entry for the persona\'s own name before finalizing and rewrite in first person if found.',
    'Each persona writes independently in their own established voice:',
    '- weekRecap: 1-2 sentences, their broader hot take on the sport/rankings this week (not necessarily about the spotlighted team specifically) - this is where national-landscape color belongs even more than in teamTake.',
    '- teamTake: their specific read on the spotlighted team this week, built around ONE of the big questions above, grounded in whatever real data supports it (stats, poll standing, streak, opponent quality - not necessarily a box-score number).',
    '- verdict: a short punchy 3-8 word tagline capturing their take.',
    '- detailedSummary: 2-4 short paragraphs expanding on teamTake - still real-data-grounded (per the storytelling instructions\' statistical-grounding rule), but in service of the program-level argument, not a rehash of the box score for its own sake.',
    dataContext.isByeWeek
      ? 'This is a BYE WEEK for the spotlighted team - dataContext.game is null and MUST stay that way in every persona\'s take. Do not describe them playing, winning, or losing. Instead, each persona should comment through their own established lens on something else real in the data - otherNotableResultsThisWeek (a specific other game), top25 (the poll board itself - a natural angle for Paul\'s conference-supremacy voice), or nextGame (their real upcoming opponent, for a forward-looking angle). Critically, the four takes must be genuinely different from each other - different angle, different data point, different phrasing - not four restatements of "we\'re on a bye."'
      : null,
    previousPundits
      ? `Last week, each persona said (for continuity - reference/build on this where natural, e.g. "last week I said X, this week..."): ${JSON.stringify(
          previousPundits.takes.map((t) => ({ personaId: t.id, verdict: t.verdict, teamTake: t.teamTake }))
        )}. WEEK-TO-WEEK VARIETY, ENFORCE IT MECHANICALLY: before writing each persona's teamTake this week, check which big question and which stat that same persona anchored on last week (shown above) and pick a DIFFERENT one this week, unless the data genuinely demands revisiting the same story (e.g. a real ongoing trend worth tracking). Don't let any one persona become "the red-zone guy" or always the "are they a contender" guy every single week - their identity should come from their voice and lens, not from a recurring go-to question or number.`
      : 'This is the first week of coverage - no prior takes exist to reference.',
  ]
    .filter(Boolean)
    .join('\n');

  const outputContractDescription =
    'Return {"takes": [...]} with exactly 4 entries, one per personaId ("analyst", "trenches", "skeptic", "insider"), each with weekRecap/teamTake/verdict/detailedSummary as described above. Do not include id/name/role/colors - those are added programmatically.';

  const { systemPrompt, userPrompt } = assembleNarrativePrompt({ sources, dataContext, artifactInstructions, outputContractDescription });
  const result = await generateJSON({ systemPrompt, userPrompt, responseSchema: PUNDITS_RESPONSE_SCHEMA });

  const generatedByPersonaId = new Map(result.takes.map((t) => [t.personaId, t]));
  return PUNDITS_LLM_PERSONAS.map((persona) => {
    const generated = generatedByPersonaId.get(persona.id);
    if (!generated) throw new Error(`Gemini response missing a take for persona "${persona.id}".`);
    const prev = previousPundits?.takes.find((t) => t.id === persona.id) ?? null;
    return {
      id: persona.id,
      name: persona.name,
      role: persona.role,
      colors: persona.colors,
      weekRecap: generated.weekRecap,
      teamTake: generated.teamTake,
      verdict: generated.verdict,
      detailedSummary: generated.detailedSummary,
      memory: memoryLine(prev, prev ? 'see above for how this week compares' : null),
    };
  });
}
