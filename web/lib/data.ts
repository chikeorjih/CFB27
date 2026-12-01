import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { GamedayPreviewData, HeroImageMeta, Manifest, NationalStoriesData, PlayerSpotlightData, PlayoffBracketData, PollsData, PostgameArticlesData, PunditsData, RecapShowData, RecruitingBoardData, RecruitingBudgetData, RecruitingRosterPlanData, RecruitingDepthChartData, RecruitingProspectsData, SeasonContext, TeamReportData, Top25Data, TeamSpotlightData } from './types';

// The parser (../src/snapshot.js + ../src/build.js) writes here. This app
// only reads it - re-run `npm run snapshot` + `npm run build` in the repo
// root to refresh, then reload the page (no server restart needed). Every
// parsed week gets its own folder under weeks/<snapshotId>/, so past weeks
// stay browsable instead of being overwritten by the latest one.
// CFB27_SITE_DATA_DIR lets the static demo build (scripts/build-demo.mjs)
// point at a trimmed, staged copy instead.
const SITE_DATA_DIR = process.env.CFB27_SITE_DATA_DIR ?? path.join(process.cwd(), '..', 'data', 'site');

async function loadJson<T>(...segments: string[]): Promise<T> {
  const raw = await readFile(path.join(SITE_DATA_DIR, ...segments.slice(0, -1), `${segments.at(-1)}.json`), 'utf8');
  return JSON.parse(raw) as T;
}

export const getManifest = () => loadJson<Manifest>('manifest');

export async function resolveWeek(snapshotId?: string): Promise<string> {
  if (snapshotId) return snapshotId;
  const manifest = await getManifest();
  return manifest.currentSnapshot.snapshotId;
}

export const getTop25 = (snapshotId: string) => loadJson<Top25Data>('weeks', snapshotId, 'top25');
export const getPolls = (snapshotId: string) => loadJson<PollsData>('weeks', snapshotId, 'polls');
export const getTeamSpotlight = (snapshotId: string) => loadJson<TeamSpotlightData>('weeks', snapshotId, 'team-spotlight');
export const getPlayerSpotlight = (snapshotId: string) => loadJson<PlayerSpotlightData>('weeks', snapshotId, 'player-spotlight');
export const getTeamReport = (snapshotId: string) => loadJson<TeamReportData>('weeks', snapshotId, 'team-report');
export const getPostgameArticles = (snapshotId: string) => loadJson<PostgameArticlesData>('weeks', snapshotId, 'postgame-articles');
export const getPundits = (snapshotId: string) => loadJson<PunditsData>('weeks', snapshotId, 'pundits');
export const getRecapShow = (snapshotId: string) => loadJson<RecapShowData>('weeks', snapshotId, 'recap-show');
export const getGamedayPreview = (snapshotId: string) => loadJson<GamedayPreviewData>('weeks', snapshotId, 'gameday-preview');
export const getNationalStories = (snapshotId: string) => loadJson<NationalStoriesData>('weeks', snapshotId, 'national-stories');
export const getSeasonContext = (snapshotId: string) => loadJson<SeasonContext>('weeks', snapshotId, 'season-context');
export const getPlayoffBracket = (snapshotId: string) => loadJson<PlayoffBracketData>('weeks', snapshotId, 'playoff-bracket');
export const getRecruitingBoard = (snapshotId: string) => loadJson<RecruitingBoardData>('weeks', snapshotId, 'recruiting-board');
export const getRecruitingBudget = (snapshotId: string) => loadJson<RecruitingBudgetData>('weeks', snapshotId, 'recruiting-budget');
export const getRecruitingRosterPlan = (snapshotId: string) => loadJson<RecruitingRosterPlanData>('weeks', snapshotId, 'recruiting-roster-plan');
export const getRecruitingDepthChart = (snapshotId: string) => loadJson<RecruitingDepthChartData>('weeks', snapshotId, 'recruiting-depth-chart');
export const getRecruitingProspects = (snapshotId: string) => loadJson<RecruitingProspectsData>('weeks', snapshotId, 'recruiting-prospects');

// Unlike every getter above, a missing hero-image.json is the expected
// default state (no image provider configured, a bye week with nothing to
// depict, or generation just hasn't run yet for this week) rather than a
// real error - callers branch on null to fall back to HeroImagePlaceholder.
export async function getHeroImageMeta(snapshotId: string): Promise<HeroImageMeta | null> {
  try {
    return await loadJson<HeroImageMeta>('weeks', snapshotId, 'hero-image');
  } catch {
    return null;
  }
}
