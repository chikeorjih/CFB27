# CFB 27 Dynasty Save Data: Editorial Content Strategy

This framework outlines the content architecture for a data-driven sports media site (modeled after On3 and 247Sports) utilizing extracted database tables from a College Football 27 dynasty save file.

---

## 1. Recruiting & Pipeline Analytics
*Focuses on talent acquisition tables, interest tracking, regional pipeline variables, and scouting statuses.*

### The "Gem" Yield Index
*   **Data Dependencies:** `Recruit_Star_Rating`, `Scouting_Status`, `Career_Stats_Table`, `Final_OVR`
*   **Angle:** A longitudinal study tracking the development velocity and eventual All-American selection rates of 3-star recruits with the "Gem" designation compared to baseline 4-star recruits.
*   **Key Metric:** Career OVR Growth vs. Star Rating Baseline.

### Pipeline Dominance Report
*   **Data Dependencies:** `Program_Pipeline_Tiers` (Bronze/Silver/Gold), `Recruit_Hometown_State`, `Commitment_Table`
*   **Angle:** Regional mapping of recruiting footprints to isolate which programs are successfully executing "state lockdown" strategies versus those relying on high-variance national pipelines.
*   **Key Metric:** In-state Blue-Chip Retention Rate.

### Decommitment / Flip Watch Tracker
*   **Data Dependencies:** `Weekly_Recruit_Interest_Points`, `School_Lead_Margin`, `Commit_Status`
*   **Angle:** A weekly tracker scanning the recruit interest table for prospects whose committed school is experiencing a decline in week-over-week point allocation, signaling an imminent flip.
*   **Key Metric:** Interest Point Delta ($\Delta P_w$).

---

## 2. Roster Management & Player Development
*Focuses on internal attribute matrices, development traits, and progression deltas.*

### Off-Season Progression Audit
*   **Data Dependencies:** `Player_Pre_Training_OVR`, `Player_Post_Training_OVR`, `Player_Class`
*   **Angle:** The immediate post-training phase "Stock Up / Stock Down" report, mapping structural spikes or stagnation in roster attributes across the conference.
*   **Key Metric:** Team Total OVR Progression Delta.

### Development Trait ROI Analysis
*   **Data Dependencies:** `Player_Dev_Trait` (Normal/Impact/Star/Elite), `Yearly_OVR_Growth`, `Draft_Position_Table`
*   **Angle:** Evaluating the exact return on investment for recruiting/developing specific development traits, determining if a "Star" trait at key positions outperforms an "Elite" trait at low-impact positions.
*   **Key Metric:** Average OVR growth per season grouped by Dev Trait.

### Physical Attribute Outliers
*   **Data Dependencies:** `Player_Base_OVR`, `Speed_Rating`, `Acceleration_Rating`, `Strength_Rating`
*   **Angle:** Identifying low-OVR depth chart players who possess elite physical attributes (e.g., Sub-75 OVR but 96+ Speed) to project high-value, situational packages.
*   **Key Metric:** Attribute-to-OVR Disparity Ratio.

---

## 3. In-Season Performance & Advanced Matchups
*Focuses on weekly box scores, team phase ratings, and award tracking engines.*

### Predictive Matchup Previews
*   **Data Dependencies:** `Team_Phase_Ratings` (OFF/DEF), `Scheme_Archetype`, `Opponent_Defensive_Disguise_Rating`
*   **Angle:** Pre-game tactical breakdowns regressing offensive execution styles against opposing defensive archetypes to predict specific mismatches.
*   **Key Metric:** Projected Success Rate per Possession.

### Heisman Probability Index
*   **Data Dependencies:** `Weekly_Player_Stats`, `Team_Win_Loss_Record`, `Award_Watch_List_Table`
*   **Angle:** A quantitative tracker assigning historical weight to player performance metrics to forecast end-of-season awards.
*   **Key Metric:** Award Probability Score ($P_{Award}$).

### Efficiency vs. Usage Analysis
*   **Data Dependencies:** `Snap_Count_Table`, `Yards_Per_Touch`, `Target_Share_Percentage`
*   **Angle:** Highlighting highly efficient role players outperforming their volume, providing a statistical argument for expanded snap shares.
*   **Key Metric:** Yards Per Opportunity (YPO).

---

## 4. Coaching Carousel & Program Infrastructure
*Focuses on institutional metrics, coach skill trees, and prestige matrices.*

### Coaching Tree Attribute Audits
*   **Data Dependencies:** `Coach_Skill_Tree_Unlocks`, `In_Game_Attribute_Boost_Modifiers`
*   **Angle:** Quantifying the invisible OVR inflation applied to specific units based on head coach/coordinator archetype profiles (e.g., Tactician vs. Motivator).
*   **Key Metric:** Coaching-Induced Attribute Premium.

### Carousel Risk Assessment
*   **Data Dependencies:** `Historical_Coaching_Carousel_Table`, `Program_Prestige_Stars`, `Win_Loss_Margin`
*   **Angle:** Retrospective analysis tracking the performance curve of elite programs that hire hot coordinator prospects versus recycling established head coaches.
*   **Key Metric:** Post-Hire Prestige Volatility.

---

## Core Data Schema Mapping

| Article Type | Core Database Tables | Key Primary Keys / Links |
| :--- | :--- | :--- |
| **Recruiting Analytics** | `RECRUIT_LEAD`, `TEAM_PIPELINES`, `PLAYER_ATTRIBUTES` | `Recruit_ID`, `Team_ID` |
| **Roster Progression** | `ROSTER_ROSTER`, `PLAYER_HISTORY`, `TRAINING_RESULTS` | `Player_ID`, `Season_Year` |
| **In-Season Matchups** | `GAME_STATS`, `TEAM_RATINGS`, `SCHEDULE` | `Game_ID`, `Team_ID`, `Player_ID` |
| **Coaching Carousel** | `COACH_HIRES`, `COACH_SKILLS`, `TEAM_PRESTIGE` | `Coach_ID`, `Team_ID` |