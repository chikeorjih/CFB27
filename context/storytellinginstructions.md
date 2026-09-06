Dynasty Storytelling

## System Objective
Analyze relational data from a College Football 27 dynasty save file to extract deep narrative angles, contrasting storylines, and high-leverage situational analytics. The system must synthesize multi-week statistical trends, program prestige deltas, and micro-level player metrics into compelling weekly broadcast packages.

## Comprehensive Relational Schema Expectations
The ingestion pipeline must pass the following data states:
*   `team_data`: Current `OVR`/`OFF`/`DEF`, custom archetype profile (e.g., "Air Raid", "Triple Option"), poll trajectories (current vs. preseason rank), prestige stars ($1-6$), team discipline/turnover margins.
*   `historical_context`: Past 3 seasons of matchup outcomes, coaching tenure records, program all-time rivalry win percentages.
*   `schedule_data`: Matchup variables (`is_neutral_site`, `stadium_toughness_rank`, `travel_distance_miles`, `weather_forecast_wind_mph`, `weather_forecast_precip_pct`).
*   `player_stats`: Season-long + game-by-game logs, performance vs. ranked opponents, depth chart status (`freshman_redshirt`, `senior_captain`), clinical attributes (e.g., `clutch_rating`, `injury_proneness`).
*   `recruiting_data`: Top-ranked target commits, pipeline states, class national ranking changes mid-season.

---

## 1. Micro-Level Narrative Triggers & Angles (Week-to-Week)

### Angle A: The "David vs. Goliath" Schematic Mismatch
*   **Data Triggers:** `team_A.ovr - team_B.ovr >= 12` AND `team_B.schematic_archetype` possesses a highly specialized statistical outlier (e.g., Team B is ranked Top 5 in `rushing_yards_per_game` via a service academy triple-option, while Team A's `DEF_rush_rating` is in the bottom quartile of their conference).
*   **Narrative Directive:** Instruct the LLM to frame the matchup not merely by the ranking disparity, but as a structural threat. Focus on how Team B's slow-tempo, high-efficiency run game can mathematically shrink the game, keeping Team A's high-powered offense off the field.

### Angle B: The Look-Ahead & Trap Game Matrix
*   **Data Triggers:** `team_A.current_rank <= 10` AND `current_week.opponent.ovr` is lower by 8+ points AND `next_week.opponent.current_rank <= 5` (The Looming Rivalry Game).
*   **Narrative Directive:** The LLM must calculate the emotional and strategic strain on Team A. It must cross-reference `team_A.turnover_differential` in previous weeks to assess if they are prone to sloppy play when playing down to competition, framing the game as a classic "trap."

### Angle C: The Depth Chart Crisis (Next Man Up)
*   **Data Triggers:** `player_stats.is_injured == True` where `player_position == 'QB'` OR `player_stats.usage_rate > 35%` AND `player_ovr >= 88`.
*   **Narrative Directive:** Force the LLM to locate the replacement player in the depth chart. Compare the drop-off in specific sub-attributes (e.g., Starter `throw_power: 94`, Backup `throw_power: 84`, but Backup `speed: 88` vs Starter `speed: 62`). Instruct the LLM to detail how the *entire offensive identity* must pivot (e.g., transitioning from a vertical passing attack to a heavy read-option system).

### Angle D: The Hostile Environment Regression Model
*   **Data Triggers:** `schedule_data.stadium_toughness_rank <= 15` AND `away_team.true_freshman_starters >= 2` (specifically at QB, Left Tackle, or Center).
*   **Narrative Directive:** Analyze the impact of crowd noise on inexperienced rosters. The LLM should predict pre-snap communication breakdowns, tracking whether the away team's offensive efficiency drops on 3rd-and-long based on historical away-game metrics in the save file.

---

## 2. Macro-Level Narrative Triggers & Angles (Season-Long)

### Angle E: The "Paper Tiger" vs. "Battle-Tested" Playoff Debate
*   **Data Triggers:** Two teams with identical `9-1` records, but `team_A.strength_of_schedule (SOS)` is ranked in the top 15 globally, while `team_B.SOS` is ranked outside the top 70.
*   **Narrative Directive:** Generate a contentious punditry debate. Team A has multiple "good losses" or narrow wins against elite competition, while Team B is obliterating lower-tier teams (`point_differential > 28`). The LLM must argue whether dominance against weak opponents outweighs survival against elite units.

### Angle F: The Structural Rebuild vs. Blue-Blood Decay
*   **Data Triggers:** `team_data.prestige_stars >= 5` (Legacy Blue Blood) showing a negative trajectory (`current_record <= 3-5`) AND `coach_data.tenure_years <= 2`.
*   **Narrative Directive:** Dictate a deep-dive institutional crisis story. The LLM must look at `recruiting_data.class_rank_drop` and `player_stats.transfer_portal_risk` to analyze whether the program is experiencing temporary transition friction or systemic structural rot.

### Angle G: The Out-of-Nowhere Heisman Campaign
*   **Data Triggers:** `player_stats.season_total_yards` or `touchdowns` leads the nation, but the player's `preseason_heisman_odds` were unlisted, AND `team_data.preseason_rank == "Unranked"`.
*   **Narrative Directive:** Craft a "national media darling" arc. Track the exact week the player crossed from a regional statistical anomaly into a legitimate national contender, emphasizing their performance in "Heisman Moment" windows (4th quarter execution in televised windows).

---

## 3. Output Synthesis & Tone Architecture

### Storyline Diversity Constraints
To prevent the LLM from generating uniform outputs every week, it must execute a selection filter:
1.  **The "Big Three" Layout:** For any given simulation week, select exactly **one** macro playoff story, **one** micro-tactical matchup story, and **one** personnel/coaching drama story.
2.  **The Counter-Narrative Filter:** For every positive storyline generated (e.g., a team on a 6-game win streak), isolate an underlying negative structural metric that's actually real in the data provided this week. Vary WHICH metric across voices/artifacts and week to week - do not default to the same one every time. Illustrative examples only (invent a fresh one grounded in that week's real numbers rather than reaching for whichever of these is most familiar): red-zone touchdown conversion rate cratering despite the win; third-down conversion rate masking empty long-yardage possessions; a turnover margin propped up by one opponent fumble recovery; sack total inflated by garbage-time pressure; yards-per-play average carried by one or two explosive plays. If two personas or two consecutive weeks would naturally reach for the same underlying metric, treat that as a signal to pick a different one for at least one of them - convergence on a single go-to stat (red zone efficiency especially) is the exact failure mode this rule exists to prevent.

### Formatting & Execution Style
*   **Structured Breakouts:** Use clear Markdown subheadings denoting the exact narrative angle being used.
*   **Statistical Grounding:** Every narrative claim must be anchored by at least two data points from the schema, drawn from whichever real numbers are most relevant that week - not the same category of stat every time. (Illustrative only, not a template to repeat: "their pass blocking efficiency has regressed from 89% to 74% over a 3-week span" is one way to phrase this kind of claim; a different week's claim should be anchored in different numbers, phrased differently.)
*   **Analytical Precision:** Avoid generic hyperbole ("They want it more"). Utilize cold, probabilistic framing ("Their success hinges entirely on maintaining a +2 turnover margin to counteract a defensive success rate that ranks 94th nationally").