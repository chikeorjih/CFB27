import 'dotenv/config';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, appendFile, access } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import chokidar from 'chokidar';
import { peekSeasonWeek } from './lib/franchise.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const LOGS_DIR = path.join(REPO_ROOT, 'logs');
const SNAPSHOTS_DIR = path.join(REPO_ROOT, 'data', 'snapshots');

// Runs the full pipeline automatically whenever a save file change reflects
// real weekly progression: snapshot -> build -> generate-narratives,
// chaining the exact same CLI entrypoints
// `npm run snapshot`/`npm run build`/`npm run generate-narratives` already
// use (not a refactor into importable functions - near-zero regression risk
// against well-tested, working parsing code). A step failing stops that
// run's chain but never kills the watcher itself.
//
// The save file gets overwritten on every in-game save, not just when the
// season advances - runPipeline() peeks the save's current week first and
// skips the run entirely if that week is already archived under
// data/snapshots/, so a mid-week autosave doesn't trigger a real (and, for
// generate-narratives, costly) pipeline run.
//
// Usage: node src/watch.js  (leave running - it's a long-lived process)

function defaultSavesDir() {
  return path.join(os.homedir(), 'Documents', 'EA SPORTS College Football 27', 'saves');
}

async function logLine(message) {
  const stamped = `[${new Date().toISOString()}] ${message}`;
  console.log(stamped);
  try {
    await mkdir(LOGS_DIR, { recursive: true });
    const logFile = path.join(LOGS_DIR, `watch-${new Date().toISOString().slice(0, 10)}.log`);
    await appendFile(logFile, `${stamped}\n`, 'utf8');
  } catch {
    // logging is best-effort - never let a log-write failure affect the watcher
  }
}

function indent(text) {
  return text
    .trim()
    .split('\n')
    .map((l) => `    ${l}`)
    .join('\n');
}

async function runStep(label, scriptPath, args = []) {
  await logLine(`  running ${label}...`);
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [scriptPath, ...args], { cwd: REPO_ROOT });
    if (stdout.trim()) await logLine(indent(stdout));
    if (stderr.trim()) await logLine(indent(stderr));
    return true;
  } catch (err) {
    await logLine(`  ${label} FAILED (exit code ${err.code ?? '?'}): ${err.message}`);
    if (err.stdout?.trim()) await logLine(indent(err.stdout));
    if (err.stderr?.trim()) await logLine(indent(err.stderr));
    return false;
  }
}

async function alreadyArchived(snapshotId) {
  try {
    await access(path.join(SNAPSHOTS_DIR, snapshotId));
    return true;
  } catch {
    return false;
  }
}

async function runPipeline(filePath) {
  await logLine(`Save file changed: ${filePath}`);

  // The dynasty save gets overwritten on every in-game save (roster moves,
  // mid-week autosaves, etc.), not just when the season actually advances a
  // week - most of those events aren't worth a full pipeline run (and
  // generate-narratives burns a real LLM call). Peek the save's current
  // week and skip entirely if that exact week has already been archived;
  // this is what "progressed" actually means here, not a same-week resave.
  let seasonWeek;
  try {
    seasonWeek = await peekSeasonWeek(filePath);
  } catch (err) {
    await logLine(`Could not read current week from save (skipping this run): ${err.message}\n`);
    return;
  }

  if (await alreadyArchived(seasonWeek.snapshotId)) {
    await logLine(`Still on ${seasonWeek.snapshotId} - no new week to process, skipping.\n`);
    return;
  }

  await logLine(`New week detected: ${seasonWeek.snapshotId} - running full pipeline.`);

  if (!(await runStep('snapshot', 'src/snapshot.js', [filePath]))) {
    await logLine('Stopping this run - snapshot step failed.\n');
    return;
  }
  if (!(await runStep('build', 'src/build.js'))) {
    await logLine('Stopping this run - build step failed (snapshot succeeded, so the archive is still intact).\n');
    return;
  }
  await runStep('generate-narratives', 'src/generateNarratives.js');
  await runStep('generate-hero-image', 'src/generateHeroImage.js');
  await logLine('Run complete.\n');
}

// Debounces per resolved file path - cloud-sync tools commonly emit several
// write events (temp file + rename, chunked writes) for what is really one
// save. This sits on top of chokidar's own awaitWriteFinish stability
// check, which handles the "still mid-write" case; this handles the
// "finished, but fired twice in quick succession" case.
const DEBOUNCE_MS = 10_000;
const pendingRuns = new Map();

// Serializes pipeline runs so two can never execute concurrently - if the
// user plays through a week quickly, a second save's debounce timer can
// fire while the first run's pipeline (snapshot -> build ->
// generate-narratives) is still in flight. Without this, the second run's
// build step could read a still-mid-write gameday-preview.json from the
// first run's generate-narratives step - exactly the kind of race that
// would make the season pick tally read inconsistent data. Chaining onto
// this promise queues each run strictly after the previous one finishes.
let runQueue = Promise.resolve();

function scheduleRun(filePath) {
  const resolved = path.resolve(filePath);
  if (pendingRuns.has(resolved)) clearTimeout(pendingRuns.get(resolved));
  const timer = setTimeout(() => {
    pendingRuns.delete(resolved);
    runQueue = runQueue.then(() => runPipeline(resolved)).catch((err) => logLine(`Unexpected error running pipeline: ${err.stack ?? err}`));
  }, DEBOUNCE_MS);
  pendingRuns.set(resolved, timer);
}

function matchesGlob(filePath) {
  const glob = process.env.CFB27_SAVE_GLOB;
  if (!glob) return true;
  // Not a full glob engine - a simple case-insensitive substring match
  // against the filename, which covers the realistic "only watch files
  // containing X" use case without pulling in a glob-matching dependency.
  return path.basename(filePath).toLowerCase().includes(glob.toLowerCase());
}

function main() {
  const savesDir = process.env.CFB27_SAVES_DIR || defaultSavesDir();
  const usePolling = process.env.CFB27_WATCH_POLLING === '1';

  logLine(`Watching ${savesDir} for save file changes (${usePolling ? 'polling' : 'native fs events'})...`);

  const watcher = chokidar.watch(savesDir, {
    depth: 2,
    ignoreInitial: true,
    usePolling,
    awaitWriteFinish: { stabilityThreshold: 5000, pollInterval: 500 },
  });

  watcher.on('add', (filePath) => matchesGlob(filePath) && scheduleRun(filePath));
  watcher.on('change', (filePath) => matchesGlob(filePath) && scheduleRun(filePath));
  watcher.on('error', (err) => logLine(`Watcher error (still running): ${err.message}`));

  // A bad save file or an unexpected error in one run must never take the
  // whole long-lived watcher process down.
  process.on('uncaughtException', (err) => logLine(`Uncaught exception (watcher still running): ${err.stack ?? err}`));
  process.on('unhandledRejection', (err) => logLine(`Unhandled rejection (watcher still running): ${err?.stack ?? err}`));
}

main();
