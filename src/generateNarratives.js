import 'dotenv/config';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { generatePunditTakesLLM } from './build/pundits.js';
import { generateRecapShowLLM } from './build/recapShow.js';
import { generateGamedayPreviewLLM } from './build/gamedayPreview.js';
import { generateNationalStoriesLLM } from './build/nationalStories.js';
import { generateTeamReportArticleLLM } from './build/teamReportArticle.js';
import { generatePostgameArticlesLLM } from './build/postgameArticles.js';
import { buildDataContext } from './build/llm/promptContext.js';
import { loadNarrativeSources } from './build/llm/promptAssembly.js';
import { LlmNotConfiguredError } from './build/llm/index.js';

// Runs the LLM narrative pass over every week in the archive: reads the
// already-built deterministic JSON in data/site/weeks/<snapshotId>/ (from
// `npm run build`) plus the raw narrative-context snapshot data, calls
// Gemini (or whichever CFB27_LLM_PROVIDER is configured) for each of the
// three narrative artifacts, and overwrites just those files in place.
//
// Every week gets at most ONE LLM pass ever - a `.narrative-meta.json`
// sidecar per week tracks which artifacts have already been LLM-generated,
// so re-running this (e.g. from the watcher, every time a save syncs)
// never re-spends API calls on already-published weeks and never silently
// rewrites a past week's narrative. `--force` overrides that for one run;
// `--only <snapshotId>` scopes to a single week (also implies force for
// that week).
//
// If no API key is configured, or a call fails, the deterministic JSON
// `npm run build` already wrote is left completely untouched - this script
// is purely additive/optional on top of the free baseline.
//
// Usage: node src/generateNarratives.js [--force] [--only <snapshotId>]

const SITE_DIR = path.resolve('data/site');
const SNAPSHOTS_DIR = path.resolve('data/snapshots');

const PHASE_STORY_IDS = new Set([
  'preseason-power-rankings',
  'preseason-freshman-impact',
  'mid-season-progression-audit',
  'bye-week-self-scout',
  'first-four-out-resume-audit',
  'playoff-tale-of-the-tape',
]);

const ARTIFACTS = [
  {
    key: 'pundits',
    file: 'pundits',
    async generate({ sources, dataContext, snapshotId, weekDir, previousWeekDir }) {
      // Bye week: dataContext.isByeWeek (see promptContext.js) tells the
      // model not to describe the user's team playing and to keep each
      // persona's take distinct - see the bye-week instructions appended in
      // generatePunditTakesLLM below.
      let previousPundits = null;
      if (previousWeekDir) {
        try {
          previousPundits = await loadJson(previousWeekDir, 'pundits');
        } catch {
          // no prior pundits.json (e.g. that week hasn't been LLM- or
          // template-generated yet) - fine, memory just starts fresh
        }
      }
      const takes = await generatePunditTakesLLM({ sources, dataContext }, previousPundits);
      const existing = await loadJson(weekDir, 'pundits');
      return { ...existing, takes };
    },
  },
  {
    key: 'recapShow',
    file: 'recap-show',
    async generate({ sources, dataContext, weekDir }) {
      // Same bye-week reasoning as the pundits artifact above.
      const result = await generateRecapShowLLM({ sources, dataContext });
      const existing = await loadJson(weekDir, 'recap-show');
      // top25Ticker is pure formatting of already-real data (see
      // src/build.js buildTop25Ticker), not narrative - keep whatever
      // build.js's deterministic pass already computed for it.
      return { ...existing, title: result.title, segments: result.segments, helmetStickers: result.helmetStickers };
    },
  },
  {
    key: 'gamedayPreview',
    file: 'gameday-preview',
    async generate({ sources, dataContext, weekDir, seasonContext }) {
      const existing = await loadJson(weekDir, 'gameday-preview');
      if (!existing.opponent) return null; // no upcoming game this week - nothing to generate
      // Bye week: opponent/week/isHome describe a real future game and stay
      // visible, but picks are deliberately empty (see src/build/
      // gamedayPreview.js) - an LLM pass would otherwise happily generate
      // "this week" predictions for a game that isn't actually this week.
      if (seasonContext?.isByeWeek) return null;
      const result = await generateGamedayPreviewLLM({
        sources,
        dataContext,
        userTeam: existing.userTeam,
        opponent: existing.opponent,
        isHome: existing.isHome,
        week: existing.week,
        bigGame: existing.bigGame ? { home: existing.bigGame.home, away: existing.bigGame.away, week: existing.bigGame.week } : null,
      });
      // otherGames and pickTally are pure formatting/derived from already-
      // real data (see src/build.js), not narrative - keep them untouched.
      return { ...existing, picks: result.picks, script: result.script, bigGame: result.bigGame };
    },
  },
  {
    key: 'nationalStories',
    file: 'national-stories',
    async generate({ sources, dataContext, weekDir }) {
      const existing = await loadJson(weekDir, 'national-stories');
      const stories = await generateNationalStoriesLLM({ sources, dataContext });
      // Phase-specific stories (Power Rankings, Freshman Impact Class,
      // Progression Audit, Self-Scout, Championship Tactical Preview, First
      // Four Out, Tale-of-the-Tape - see src/build.js's phaseStories) are
      // deterministic and grounded directly in real data the LLM prompt was
      // never told to reproduce - preserved ahead of the LLM's own stories,
      // not overwritten by them.
      const isPhaseStory = (s) => PHASE_STORY_IDS.has(s.id) || s.id?.startsWith('championship-tactical-preview-');
      const preservedPhaseStories = (existing.stories ?? []).filter(isPhaseStory);
      return { ...existing, stories: [...preservedPhaseStories, ...stories] };
    },
  },
  {
    key: 'teamReportArticle',
    file: 'team-report',
    async generate({ sources, dataContext, weekDir, seasonContext }) {
      // Same bye-week reasoning as the other artifacts above - see
      // src/build/teamReportArticle.js's isByeWeek branch in buildRecap.
      if (seasonContext?.isByeWeek) return null;
      const article = await generateTeamReportArticleLLM({ sources, dataContext });
      const existing = await loadJson(weekDir, 'team-report');
      // recruiting/nextGame are pure data (see src/build.js), not narrative -
      // keep them untouched, only the prose paragraphs get replaced.
      return { ...existing, article };
    },
  },
  {
    key: 'postgameArticles',
    file: 'postgame-articles',
    async generate({ sources, dataContext, weekDir, seasonContext }) {
      // Same bye-week/no-game reasoning as the other artifacts above - see
      // src/build/postgameArticles.js's isByeWeek branch.
      if (seasonContext?.isByeWeek || !dataContext.game) return null;
      const { reportCard, rewatch } = await generatePostgameArticlesLLM({ sources, dataContext });
      const existing = await loadJson(weekDir, 'postgame-articles');
      return { ...existing, reportCard, rewatch };
    },
  },
];

// Accepts both --flag=value and --flag value (the latter matters here more
// than in build.js's parseArgs, which this was originally copied from -
// silently treating `--only y0-wk03` as `--only` with no value would mean
// "no filter" i.e. every week, exactly the opposite of what was asked and
// with real consequences (regenerating and re-spending API calls on weeks
// that weren't supposed to be touched).
function parseArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq !== -1) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      continue;
    }
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return flags;
}

async function loadJson(dir, name) {
  return JSON.parse(await readFile(path.join(dir, `${name}.json`), 'utf8'));
}

async function loadJsonOrNull(dir, name) {
  try {
    return await loadJson(dir, name);
  } catch {
    return null;
  }
}

async function writeJson(filePath, data) {
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function loadSidecar(weekDir) {
  return (await loadJsonOrNull(weekDir, '.narrative-meta')) ?? {};
}

async function saveSidecar(weekDir, sidecar) {
  await writeJson(path.join(weekDir, '.narrative-meta.json'), sidecar);
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const force = !!flags.force;
  const only = typeof flags.only === 'string' ? flags.only : null;

  const manifest = await loadJsonOrNull(SITE_DIR, 'manifest');
  if (!manifest) {
    console.error('No data/site/manifest.json found - run `npm run build` first.');
    process.exit(1);
  }

  const weeks = manifest.availableSnapshots; // already chronological, per build.js
  console.log(`Generating LLM narratives for ${weeks.length} week(s)${only ? ` (--only ${only})` : ''}${force ? ' (--force)' : ''}...`);

  const sources = await loadNarrativeSources();
  if (!sources.instructions) console.warn('  warning: context/storytelling instructions.md is empty or missing.');

  let previousWeekDir = null;
  let previousDynastyId = null;
  let anyAttempted = false;

  for (let i = 0; i < weeks.length; i++) {
    const { snapshotId, dynastyId } = weeks[i];

    if (dynastyId !== previousDynastyId) {
      // Crossing into a new dynasty (weeks is grouped by dynastyId first,
      // per build.js) - reset 'previous week' continuity so a dynasty's
      // first week never inherits a different dynasty's pundit 'said last
      // week' memory.
      previousWeekDir = null;
      previousDynastyId = dynastyId;
    }

    const weekDir = path.join(SITE_DIR, 'weeks', snapshotId);
    const snapshotDir = path.join(SNAPSHOTS_DIR, snapshotId);
    const forceThisWeek = force || only === snapshotId;

    if (only && only !== snapshotId) {
      previousWeekDir = weekDir;
      continue;
    }

    const sidecar = await loadSidecar(weekDir);
    const pending = ARTIFACTS.filter((a) => forceThisWeek || sidecar[a.key]?.source !== 'llm');
    if (pending.length === 0) {
      console.log(`  [${snapshotId}] all artifacts already LLM-generated, skipping (use --force to regenerate)`);
      previousWeekDir = weekDir;
      continue;
    }

    anyAttempted = true;
    const narrativeContext = await loadJsonOrNull(snapshotDir, 'NarrativeContext');
    const neutralStadiumRows = (await loadJsonOrNull(snapshotDir, 'ScheduleNeutralStadium')) ?? [];
    const [top25, teamSpotlight, playerSpotlight, teamReport] = await Promise.all([
      loadJson(weekDir, 'top25'),
      loadJson(weekDir, 'team-spotlight'),
      loadJson(weekDir, 'player-spotlight'),
      loadJson(weekDir, 'team-report'),
    ]);
    const existingRecapShow = await loadJsonOrNull(weekDir, 'recap-show');
    const seasonContext = await loadJsonOrNull(weekDir, 'season-context');

    const dataContext = buildDataContext({
      top25,
      teamSpotlight,
      playerSpotlight,
      teamReport,
      recapShow: existingRecapShow,
      narrativeContext,
      neutralStadiumRows,
      archivedWeekCount: i + 1,
      isByeWeek: seasonContext?.isByeWeek,
    });

    const model = process.env.CFB27_LLM_MODEL || 'gemini-2.5-flash';

    for (const artifact of pending) {
      try {
        const result = await artifact.generate({ sources, dataContext, snapshotId, weekDir, previousWeekDir, seasonContext });
        if (result === null) {
          console.log(`  [${snapshotId}] ${artifact.key}: nothing to generate this week, skipping`);
          continue;
        }
        await writeJson(path.join(weekDir, `${artifact.file}.json`), result);
        sidecar[artifact.key] = { source: 'llm', model, generatedAt: new Date().toISOString() };
        await saveSidecar(weekDir, sidecar);
        console.log(`  [${snapshotId}] ${artifact.key}: generated via ${model}`);
      } catch (err) {
        if (err instanceof LlmNotConfiguredError) {
          console.log(`  [${snapshotId}] ${artifact.key}: LLM not configured (${err.message}) - keeping template-generated narrative`);
        } else {
          console.warn(`  [${snapshotId}] ${artifact.key}: LLM generation failed (${err.message}) - keeping existing narrative`);
        }
        // Deliberately don't touch the sidecar on failure, so the next run retries automatically.
      }
    }

    previousWeekDir = weekDir;
  }

  if (!anyAttempted) console.log('Nothing to do - every week already has LLM-generated narratives (use --force to regenerate).');
  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
