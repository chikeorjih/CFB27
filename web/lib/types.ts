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
  playerId: number;
  name: string;
  position: string;
  stars: number | null;
  homeState: string | null;
  homeTown: string | null;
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
