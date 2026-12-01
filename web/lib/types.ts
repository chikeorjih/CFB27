export interface TeamColors {
  primary: string | null;
  secondary: string | null;
}

export interface PollBlock {
  rank: number | null;
  lastWeekRank: number | null;
  points: number | null;
}

export interface TeamSummary {
  id: number;
  name: { display: string; short: string; nickname: string };
  colors: TeamColors;
  conference: string | null;
  isUserTeam: boolean;
  record: { wins: number; losses: number; ties: number };
  winLossStreak: number | null;
  polls: { cfp: PollBlock; coaches: PollBlock; media: PollBlock };
  prestige: { rank: number | null; display: string | null };
  ratings: { overall: number | null; offense: number | null; defense: number | null };
}

export interface Top25Entry {
  rank: number;
  movement: number | null;
  team: TeamSummary;
}

export interface Top25Data {
  generatedAt: string;
  snapshotId: string;
  poll: 'cfp' | 'coaches' | 'media';
  teams: Top25Entry[];
}

export interface PollsData {
  generatedAt: string;
  snapshotId: string;
  coaches: Top25Entry[];
  media: Top25Entry[];
}

export interface QuarterFlowPoint {
  quarter: string;
  usPoints: number;
  oppPoints: number;
  usCumulative: number;
  oppCumulative: number;
  margin: number;
}

export interface EfficiencyBlock {
  redzonePct: number | null;
  redzoneAttempts: number | null;
  redzoneTDs: number | null;
  thirdDownPct: number | null;
  thirdDownAttempts: number | null;
  fourthDownPct: number | null;
  possessionSeconds: number | null;
  turnoverMargin: number;
  takeaways: number | null;
  giveaways: number | null;
  sacksFor: number | null;
  sacksAllowed: number | null;
  totalYards: number | null;
  passingYards: number | null;
  rushingYards: number | null;
  rushAttempts: number | null;
  passAttempts: number | null;
  penaltyYards: number | null;
  penalties: number | null;
  yardsPerPlayProxy: number | null;
}

export interface ThreePointTakeaway {
  good: string[];
  bad: string[];
  bigPicture: string[];
}

export interface TeamSpotlightGame {
  opponent: {
    id: number;
    name: string | null;
    short: string | null;
    colors: TeamColors;
    record: { wins: number; losses: number; ties: number } | null;
  };
  isHome: boolean;
  result: 'W' | 'L' | 'T';
  score: { us: number; opponent: number; margin: number };
  date: { month: number; day: number; dayOfWeek: string | null };
  attendance: number | null;
  quarterFlow: QuarterFlowPoint[];
  efficiency: EfficiencyBlock;
  opponentEfficiency: EfficiencyBlock;
  threePointTakeaway: ThreePointTakeaway;
}

export interface TeamSpotlightData {
  generatedAt: string;
  snapshotId: string;
  team: TeamSummary;
  week: number | null;
  game: TeamSpotlightGame | null;
  note?: string;
}

export interface PlayerStatLine {
  playerId: number;
  name: string;
  position: string;
  jerseyNumber: number | null;
  statType: 'GameOffensiveStats' | 'GameDefensiveStats' | 'GameOLineStats' | 'GameKickingStats';
  gameRating: number | null;
  stats: Record<string, number>;
}

interface BoxScorePlayerBase {
  playerId: number;
  name: string;
  position: string;
}

export interface PassingLine extends BoxScorePlayerBase {
  comp: number;
  att: number;
  yards: number;
  tds: number;
  ints: number;
  longest: number;
}

export interface RushingLine extends BoxScorePlayerBase {
  carries: number;
  yards: number;
  tds: number;
  longest: number;
}

export interface ReceivingLine extends BoxScorePlayerBase {
  catches: number;
  yards: number;
  tds: number;
  longest: number;
}

export interface TurnoverLine extends BoxScorePlayerBase {
  ints: number;
  intYards: number;
  fumbleRec: number;
}

export interface DefenseLine extends BoxScorePlayerBase {
  tackles: number;
  tfl: number;
  sacks: number;
}

export interface TrenchesLine extends BoxScorePlayerBase {
  pancakes: number;
  sacksAllowed: number;
}

export interface SpecialTeamsLine extends BoxScorePlayerBase {
  fgMade: number;
  fgAttempts: number;
  fgLongest: number;
  puntAttempts: number;
  puntNetYards: number;
}

export interface PlayerBoxScoreBreakdown {
  passing: PassingLine[];
  rushing: RushingLine[];
  receiving: ReceivingLine[];
  turnovers: TurnoverLine[];
  defense: DefenseLine[];
  trenches: TrenchesLine[];
  specialTeams: SpecialTeamsLine[];
}

export interface PlayerSpotlightData {
  generatedAt: string;
  snapshotId: string;
  teamId: number;
  week: number | null;
  spotlight: PlayerStatLine | null;
  alsoNotable: PlayerStatLine[];
  boxScore?: PlayerBoxScoreBreakdown;
  note?: string;
}

export interface RecruitCommit {
  recruitId: number;
  playerId: number;
  name: string;
  position: string;
  stars: number | null;
  homeState: string | null;
  homeTown: string | null;
  stage: RecruitStage;
  currentNilOffer: number | null;
  committedWeekNumber: number | null;
  unlockedIntelBits: number | null;
  revealedQuality: RevealedQuality;
}

export interface NextGame {
  week: number;
  opponentId: number;
  opponentName: string | null;
  isHome: boolean;
}

export interface TeamReportArticleProse {
  recap: string;
  recruiting: string;
  outlook: string;
}

export interface TeamReportData {
  generatedAt: string;
  snapshotId: string;
  recruiting: {
    nationalClassRank: number | null;
    conferenceClassRank: number | null;
    commits: RecruitCommit[];
  };
  nextGame: NextGame | null;
  article: TeamReportArticleProse;
}

export interface ReportCardSection {
  unit: 'RUSHING OFFENSE' | 'PASSING OFFENSE' | 'RUSHING DEFENSE' | 'PASSING DEFENSE' | 'SPECIAL TEAMS' | 'OVERALL';
  grade: string;
  body: string;
}

export interface ReportCardArticle {
  title: string;
  sections: ReportCardSection[];
  upNext: string;
}

export interface RewatchArticle {
  title: string;
  items: string[];
  closingThought: string;
}

export interface PostgameArticlesData {
  generatedAt: string;
  snapshotId: string;
  reportCard: ReportCardArticle | null;
  rewatch: RewatchArticle | null;
  note?: string;
}

// OnE Recruiting - Board + Budget. See src/build/recruiting/board.js and
// budget.js for how these are computed, and src/snapshot.js's
// resolveRecruitingBoard for the fog-of-war boundary on the raw capture
// side (no exact hidden rating/dev-trait/QualityModifier field is ever
// read for a recruit-linked record, on the way in or the way out).
export type RecruitStage = 'Top10' | 'Top5' | 'Top3' | 'Battle' | 'SoftCommitted' | 'HardCommitted';

export interface RecruitingHours {
  processed: number | null;
  total: number | null;
  assigned: number | null;
}

export interface RivalSchoolInterest {
  teamId: number;
  teamName: string | null;
  influence: number;
}

export interface DealbreakerCheck {
  dealbreaker: string | null;
  gradeAvailable: boolean;
  grade?: string | null;
  winPct?: number | null;
  ranked?: boolean;
  satisfied: boolean | null;
}

export interface BattleTracker {
  rivals: RivalSchoolInterest[];
  userInfluence: number;
  totalInfluence: number;
  topRival: RivalSchoolInterest | null;
  winProbability: number | null;
  urgency: 'high' | 'medium' | 'low';
}

export interface RecruitWeekDiff {
  isNew: boolean;
  stageChanged: boolean;
  previousStage: RecruitStage | null;
  influenceChange: number | null;
  nilOfferChange: number | null;
}

// Only ever populated when the recruit is 100% scouted (all 14 intel bits
// unlocked) - see isFullyScouted() in src/lib/intel.js. null means "not
// revealed to you in-game yet," not "unknown to the app."
export type RevealedQuality = "GEM" | "NORMAL" | "BUST" | null;

export interface RecruitingTarget {
  recruitId: number;
  playerId: number;
  name: string;
  position: string;
  stars: number | null;
  schoolYear: string | null;
  homeState: string | null;
  homeTown: string | null;
  dealbreaker: string | null;
  idealPitch: string | null;
  stage: RecruitStage;
  class: string | null;
  nationalRank: number | null;
  positionRank: number | null;
  stateRank: number | null;
  totalScholarshipOffers: number | null;
  hoursSpentCurrent: number | null;
  influenceDelta: number | null;
  influenceTotal: number | null;
  influenceTotalLastWeek: number | null;
  nilExpectation: number | null;
  originalNilExpectation: number | null;
  currentNilOffer: number | null;
  scholarshipStatus: string | null;
  currentScholarshipBonus: number | null;
  isFavorite: boolean;
  actions: {
    contactFriendsAndFamily: boolean;
    contactHighSchoolCoaches: boolean;
    searchSocialMedia: boolean;
    visitRecruitsSchool: boolean;
    sendTheHouse: boolean;
  };
  committedWeekNumber: number | null;
  swayPitch: string | null;
  unlockedIntelBits: number;
  rivalSchools: { teamId: number; influence: number | null }[];
  dealbreakerCheck: DealbreakerCheck;
  battleTracker: BattleTracker;
  diff: RecruitWeekDiff;
  revealedQuality: RevealedQuality;
}

export interface DroppedRecruit {
  recruitId: number;
  name: string | null;
  lastKnownStage: RecruitStage | null;
}

export interface RecruitingBoardData {
  generatedAt: string;
  snapshotId: string;
  hours: RecruitingHours | null;
  targets: RecruitingTarget[];
  droppedThisWeek: DroppedRecruit[];
  summary: {
    totalTargets: number;
    byStage: Record<RecruitStage, number>;
    urgentCount: number;
    dealbreakerAtRiskCount: number;
  };
}

export interface HoursRoiEntry {
  recruitId: number;
  name: string;
  stage: RecruitStage;
  hoursSpentCurrent: number;
  influenceDelta: number | null;
  roiPerHour: number | null;
  interestGap: number;
  rivalMomentum: number | null;
  flag: 'lost-cause' | 'strong' | 'normal';
}

export interface OverpayEntry {
  recruitId: number;
  name: string;
  originalExpectation: number;
  currentOffer: number;
  overpayAmount: number;
  overpayRatio: number;
  projectedYears: { year: number; projectedCost: number }[];
}

export interface RecruitingBudgetData {
  generatedAt: string;
  snapshotId: string;
  programPoints: {
    budget: number | null;
    remaining: number | null;
    rollover: number | null;
    spentByCategory: {
      recruiting: number | null;
      facilities: number | null;
      staff: number | null;
      nil: number | null;
    };
  };
  hoursRoi: HoursRoiEntry[];
  nilCashFlow: {
    totalInFlight: number;
    totalCommitted: number;
    remainingProgramPoints: number | null;
    programPointBudget: number | null;
  };
  overpay: OverpayEntry[];
  lostCauseCount: number;
}

// OnE Recruiting - Roster Plan (Phase 2). See
// src/build/recruiting/rosterPlan.js for the "no future recruiting classes
// modeled in" caveat on depthChartGaps' projections, and why attrition is
// graduation-only (AbsoluteGoProChance/AbsoluteTransferChance are
// unpopulated sentinel values in real testing, not usable data).
export type SchoolYear = 'Freshman' | 'Sophomore' | 'Junior' | 'Senior';

export interface PositionBalance {
  position: string;
  count: number;
  byYear: Partial<Record<SchoolYear, number>>;
}

export interface DepthProjection {
  yearsOut: number;
  depth: number;
}

export interface DepthChartGap {
  position: string;
  currentDepth: number;
  currentStarter: { name: string; overallRating: number | null; schoolYear: SchoolYear } | null;
  projections: DepthProjection[];
  gapWarning: boolean;
}

export interface GraduatingSenior {
  name: string;
  position: string;
  overallRating: number | null;
}

export interface RecruitingRosterPlanData {
  generatedAt: string;
  snapshotId: string;
  scholarshipLimit: number;
  activeScholarships: number;
  scholarshipsRemaining: number;
  byYear: Partial<Record<SchoolYear, number>>;
  byPosition: PositionBalance[];
  depthChartGaps: DepthChartGap[];
  graduatingSeniors: GraduatingSenior[];
}

// OnE Recruiting - Depth Chart tab. See src/build/recruiting/depthChart.js
// for why this ranks base positions by OverallRating as a starter proxy
// rather than reproducing the game's own scheme-specific depth chart.
export interface DepthChartPlayer {
  name: string;
  jerseyNumber: number | null;
  schoolYear: SchoolYear | null;
  overallRating: number | null;
}

export interface DepthChartPosition {
  position: string;
  players: DepthChartPlayer[];
}

export interface DepthChartGroup {
  label: string;
  positions: DepthChartPosition[];
}

export interface RecruitingDepthChartData {
  generatedAt: string;
  snapshotId: string;
  groups: DepthChartGroup[];
}

// OnE Recruiting - Prospects tab. The full national prospect pool (not just
// the user's own board) - see src/build/recruiting/prospects.js.
// Sorted highest-interest-first server-side, so a row's index IS its rank.
export interface ProspectRivalSchool {
  teamId: number;
  teamName: string | null;
  influence: number;
  isUserTeam: boolean;
}

export interface ProspectRecord {
  recruitId: number;
  playerId: number;
  name: string;
  position: string;
  stars: number | null;
  homeState: string | null;
  homeTown: string | null;
  homePipeline: string | null;
  stage: RecruitStage;
  class: string | null;
  nationalRank: number | null;
  positionRank: number | null;
  stateRank: number | null;
  totalScholarshipOffers: number | null;
  isOnBoard: boolean;
  rivalSchools: ProspectRivalSchool[];
  // Where the user's own school ranks among every school shown recruiting
  // this prospect (1 = most interested), null if the user's program isn't
  // recruiting them at all.
  userInterestRank: number | null;
  totalSchoolsInterested: number;
  // 1-based position of this recruit's home pipeline in the user's own
  // program's real pipeline standing (see src/build/recruiting/prospects.js)
  // - null if the user's program has no real presence in that pipeline at
  // all (not merely a weak one).
  pipelineRank: number | null;
  // Only populated for prospects on the user's active board - NILExpectation
  // doesn't exist in the save for a recruit the user hasn't started
  // recruiting yet (see prospects.js), so this is null for most prospects.
  nilExpectation: number | null;
  // "What the recruit wants" - real, populated, safe pre-scouting info (see
  // resolveAllProspects in snapshot.js), not a graded hidden attribute.
  dealbreaker: string | null;
  idealPitch: string | null;
  dealbreakerCheck: DealbreakerCheck;
  // The coarse "N of 14 scouted" meter - board-scoped like nilExpectation
  // above (UnlockedIntelBitfield lives on UserRecruitTarget), so null for a
  // prospect not on the user's board. Never decoded bit-by-bit anywhere in
  // this app - see IntelMeter.tsx.
  unlockedIntelBits: number | null;
  revealedQuality: RevealedQuality;
}

export interface RecruitingProspectsData {
  generatedAt: string;
  snapshotId: string;
  prospects: ProspectRecord[];
  pipelineTotal: number;
}

// isFocused is layered in live by the web app (page.tsx) from a
// user-generated sidecar file (web/lib/focusProspects.ts), not part of the
// build.js output itself - see the comment there for why.
export interface Prospect extends ProspectRecord {
  isFocused: boolean;
}

export interface PunditMemory {
  saidLastWeek: string;
  followUp: string | null;
}

export interface PunditTake {
  id: string;
  name: string;
  role: string;
  colors: { primary: string; secondary: string };
  weekRecap: string;
  teamTake: string;
  verdict: string;
  detailedSummary: string[];
  memory: PunditMemory | null;
}

export interface PunditsData {
  generatedAt: string;
  snapshotId: string;
  takes: PunditTake[];
}

export interface RecapShowLine {
  speaker: string;
  personaId: string;
  text: string;
}

export interface RecapShowSegment {
  id: string;
  heading: string;
  lines: RecapShowLine[];
}

export interface HelmetSticker {
  personaId: string;
  speaker: string;
  teamName: string;
  teamShort: string;
  colors: TeamColors;
  statLine: string | null;
  reason: string;
}

export interface Top25TickerTeam {
  id: number;
  isUserTeam: boolean;
  name: string;
  short: string;
  colors: TeamColors;
  rank: number | null;
}

export interface Top25TickerGame {
  winner: Top25TickerTeam;
  loser: Top25TickerTeam;
  winnerScore: number;
  loserScore: number;
}

export interface GamedayPreviewPick {
  personaId: string;
  speaker: string;
  teamId: number;
  teamName: string;
  teamShort: string;
  colors: TeamColors;
  reason: string;
}

export interface GamedayPreviewTeamRef {
  id: number;
  isUserTeam: boolean;
  name: string;
  short: string;
  colors: TeamColors;
  rank: number | null;
}

export interface GamedayPreviewOtherGame {
  home: GamedayPreviewTeamRef;
  away: GamedayPreviewTeamRef;
  week: number;
  picks: GamedayPreviewPick[];
}

export interface PickTallyEntry {
  personaId: string;
  speaker: string;
  correct: number;
  incorrect: number;
}

export interface GamedayPreviewBigGame {
  home: TeamSummary;
  away: TeamSummary;
  week: number;
  picks: GamedayPreviewPick[];
}

export interface GamedayPreviewData {
  generatedAt: string;
  snapshotId: string;
  week: number | null;
  isHome: boolean | null;
  userTeam: TeamSummary;
  opponent: TeamSummary | null;
  script: RecapShowSegment[];
  picks: GamedayPreviewPick[];
  bigGame: GamedayPreviewBigGame | null;
  otherGames: GamedayPreviewOtherGame[];
  pickTally: PickTallyEntry[];
}

export interface RecapShowData {
  generatedAt: string;
  snapshotId: string;
  title: string;
  segments: RecapShowSegment[];
  helmetStickers: HelmetSticker[];
  top25Ticker: Top25TickerGame[];
}

export interface NationalStory {
  id: string;
  category: string;
  headline: string;
  teaser: string;
  body: string[];
}

export interface NationalStoriesData {
  generatedAt: string;
  snapshotId: string;
  stories: NationalStory[];
}

export type SeasonPhase =
  | "preseason"
  | "early-season"
  | "mid-season"
  | "late-season"
  | "championship"
  | "playoff-selection"
  | "playoffs"
  | "national-championship"
  | "offseason";

export interface SeasonContext {
  generatedAt: string;
  snapshotId: string;
  phase: SeasonPhase;
  phaseLabel: string;
  isByeWeek: boolean;
}

export interface PlayoffSeed {
  seed: number;
  rank: number;
  autoBid: boolean;
  team: TeamSummary;
}

export interface PlayoffMatchup {
  higher: PlayoffSeed;
  lower: PlayoffSeed;
}

export interface PlayoffBracketData {
  generatedAt: string;
  snapshotId: string;
  seeds: PlayoffSeed[];
  byes: PlayoffSeed[];
  firstRound: PlayoffMatchup[];
  method: string;
}

export interface HeroImageMeta {
  generatedAt: string;
  prompt: string;
}

export interface DynastyInfo {
  id: string;
  name: string;
  sourceFile: string;
  weekCount: number;
  latestExportedAt: string;
}

export interface Manifest {
  generatedAt: string;
  currentSnapshot: { snapshotId: string; dynastyId: string; seasonYear: number; week: number };
  availableSnapshots: { snapshotId: string; dynastyId: string; seasonYear: number; week: number; gameWeek: number | null }[];
  dynasties: DynastyInfo[];
  archiveDepth: number;
  userTeamId: number;
  userTeamName: string;
}
