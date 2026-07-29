Seasonal Milestone Breakdown & Article Concepts

> **Implementation status:** phase/bye-week detection, all "Pages" behavior below, and the Article Concepts marked ✅ are implemented (`src/build/seasonPhase.js` + `src/build.js`). Concepts marked 🚫 are **not implemented** - the raw EA save export (`src/snapshot.js`) doesn't capture the fields they'd need (position sub-ratings, a recruiting board, league-wide player game stats, coach prestige/job-security, or multi-season/draft-decision data), and extending that capture can't be safely done without a live save file to verify field names against. Building those would mean first extending `snapshot.js`'s field allow-lists against a real save, then adding the analytic on top.



### Phase 1: Preseason (Pre-Week 1)
*   **Data Focus:** Program prestige, unit attribute averages, incoming recruit star ratings, dev traits.
*   **Article Concepts:**
    *   ✅ **National & Conference Power Rankings** (`src/build/powerRankings.js`): built from real, league-wide `Team.json` OVR/offense/defense ratings.
    *   ✅ **The Freshman Impact Class** (`src/build/freshmanImpact.js`): scoped to the user's own roster only - `Roster.json` only ever captures the franchise-controlled team's ~85 players, never other schools', so a genuine nationwide freshman ranking isn't buildable.
    *   🚫 **Positional Unit Group Rankings**: no sub-position ratings (Pass Block/Run Block/etc.) are captured at all - only a single `OverallRating` per player exists in the save export, own-roster or league-wide.
    **Pages**
    *   **Recap:** Show an empty state in the team spotlight and gameday crew sections. Indicate it is the preseason
    *   **Gameday Final:** Show an empty state. Indicate it is the preseason
    *   **Gameday Preview:** Focus on the upcoming season
    *   **One:** Focus on the upcoming season

### Phase 2: Mid-Season & Bye Weeks (Weeks 5–8)
*   **Data Focus:** Attribute delta tracking, weekly snap count shares, target distributions, recruit point allocation trends.
*   **Article Concepts:**
    *   ✅ **Mid-Season Progression Audit** (`src/build/progressionAudit.js`): compares this week's roster OVRs against the prior archived snapshot's for sub-75 gainers - own-roster only, and only OVR (no sub-attribute breakdown is captured).
    *   🚫 **Recruiting "Flip Watch" Report**: no recruiting-board/other-schools'-interest data is captured at all - only the user's own already-committed recruits.
    *   ✅ **Bye Week Self-Scout Analysis** (`src/build/selfScout.js`): real, league-wide `TeamStats.json`/`SeasonGame.json` data - yards per play, turnover margin, 3rd-down % vs. conference average.
    **Pages**
    *   **Recap:** Show an empty state in the team spotlight. Indicate it is a bye week. Have the gameday crew section focus on the other teams not in a bye week
    *   **Gameday Final:** Focus on other teams since its a bye week
    *   **Gameday Preview:** Focus on other teams and do not include a prediction for the user selected team, since its a bye week
    *   **One:** Have an empty state for the player spotlight

### Phase 3: Championship Week (Weeks 11–13)
*   **Data Focus:** Cumulative player statistics, award watch lists, head coach prestige, job security metrics.
*   **Article Concepts:**
    *   🚫 **Heisman Finalist Probability Model**: league-wide per-player game stats aren't captured - only the user's own roster's. A nationwide award model isn't buildable.
    *   ✅ **Conference Championship Tactical Previews** (`src/build/tacticalPreview.js`): real, league-wide `Team.json` scheme fields (`CurrentOffensiveScheme`/`CurrentDefensiveScheme`) plus off/def ratings, for the week's marquee/Big-Game-of-the-Week matchup.
    *   🚫 **Hot Seat & Coordinator Carousel Index**: no coach prestige/job-security field exists in the capture, and the full `Coach` table isn't even persisted to disk (only two derived tenure summaries are).
    **Pages** (all ✅, gated on `phase === 'championship'` in `src/build.js`)
    *   **Recap:** unchanged - no spec given, left at default behavior.
    *   **Gameday Final:** Shift focus to the playoffs. Include a new playoff bracket section in place of the hero image section. This should show a current bracket based on current rankings - see `src/build/playoffBracket.js`/`web/components/PlayoffBracket.tsx`. Uses a documented heuristic (highest-CFP-ranked team per conference as auto-bid, up to 5, remaining spots at-large) since real conference-champion/standings data isn't captured.
    *   **Gameday Preview:** unchanged - no spec given, left at default behavior.
    *   **One:** unchanged - no spec given, left at default behavior.

### Phase 4: Playoff Selection & Bracket Reveal
*   **Data Focus:** Win-loss records, top-25 wins, point differentials, strength of schedule ratings.
*   **Article Concepts:**
    *   ✅ **"First Four Out" Resume Audit** (`src/build/resumeAudit.js`): ranks 13-16 in the Top 25, compared on record/point differential/wins-over-ranked. Strength of schedule is approximated as opponents' average win% (no raw SOS rating is captured), not the real committee's metric.
    *   ✅ **Playoff Matchup Tale-of-the-Tape** (`src/build/matchupTaleOfTheTape.js`): offense/defense rating differentials for each first-round bracket pairing.
    **Pages** (no spec given for any of the four - left at default behavior)
    *   **Recap:**
    *   **Gameday Final:**
    *   **Gameday Preview:**
    *   **One:**

### Phase 5: National Championship & Off-Season Transition
*   **Data Focus:** Multi-year dynasty logs, player eligibility status, draft entry decisions, coaching carousel transaction logs.
*   **Article Concepts:**
    *   🚫 **Dynasty Legacy Review**: only one season of snapshots exists yet, and no per-player recruiting-class-year/eligibility data is captured across seasons.
    *   🚫 **Roster Attrition & Draft Declaration Impact**: no draft-declaration/eligibility-decision flag is captured (the closest fields, `AbsoluteGoProChance`/`AbsoluteTransferChance`, were observed unset in the one save available).
    *   🚫 **Coaching Carousel Retrospective**: no coaching hire/fire transaction log table is read by `snapshot.js`, and only one season of snapshots exists to compare across anyway.
    **Pages**
    *   **Recap:**
    *   **Gameday Final:**
    *   **Gameday Preview:**
    *   **One:**