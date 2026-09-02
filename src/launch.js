import 'dotenv/config';
import { spawn, execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

// Launches the game, starts the watcher (src/watch.js) alongside it, and
// stops the watcher automatically once the game process is no longer
// running - so you don't have to remember to start/stop the watcher
// yourself around a play session.
//
// Usage: node src/launch.js  (or `npm run launch`)

const GAME_EXE = process.env.CFB27_GAME_EXE;
if (!GAME_EXE) {
  console.error('CFB27_GAME_EXE is not set in .env - point it at the game\'s .exe (e.g. "D:\\Games\\EA SPORTS College Football 27\\CollegeFB27.exe").');
  process.exit(1);
}

// The process name Task Manager shows while the game is running - assumed
// to match the exe's own basename. Not yet confirmed against a real play
// session (anti-cheat-wrapped games sometimes relaunch under a different
// process name after the initial handoff) - if the watcher stops too early
// or never stops, check Task Manager while playing and adjust this.
const GAME_PROCESS_NAME = path.basename(GAME_EXE, path.extname(GAME_EXE));

const POLL_INTERVAL_MS = 5000;
// Give the game a head start before the first "is it still running" check,
// so a slow launch (anti-cheat handshake, first-time shader compile, EA
// App's own splash/login) doesn't look like an immediate exit.
const GRACE_PERIOD_MS = 30_000;

function isGameRunning() {
  return new Promise((resolve) => {
    execFile(
      'powershell',
      ['-NoProfile', '-Command', `Get-Process -Name '${GAME_PROCESS_NAME}' -ErrorAction SilentlyContinue`],
      { windowsHide: true },
      (err, stdout) => resolve(!err && stdout.trim().length > 0)
    );
  });
}

// Node's child.kill() only signals the one process - watch.js spawns its
// own children (snapshot/build/generate-* steps) via execFileAsync, and a
// plain kill() can leave one of those orphaned if the game closes mid-run.
// taskkill /T walks the real Windows process tree by parent PID instead.
function killTree(pid) {
  return new Promise((resolve) => {
    execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => resolve());
  });
}

async function main() {
  console.log(`Launching ${GAME_EXE} ...`);
  const game = spawn(GAME_EXE, [], { detached: true, stdio: 'ignore', cwd: path.dirname(GAME_EXE) });
  game.unref();

  console.log('Starting watcher (src/watch.js) ...');
  const watcher = spawn(process.execPath, [path.join(REPO_ROOT, 'src', 'watch.js')], { cwd: REPO_ROOT, stdio: 'inherit' });

  let stopped = false;
  let poll;
  async function stopWatcher(reason) {
    if (stopped) return;
    stopped = true;
    clearInterval(poll);
    console.log(`\n${reason} - stopping watcher.`);
    if (watcher.pid) await killTree(watcher.pid);
    process.exit(0);
  }

  watcher.on('exit', (code) => {
    if (!stopped) {
      stopped = true;
      clearInterval(poll);
      console.log(`\nWatcher exited on its own (code ${code}).`);
      process.exit(code ?? 0);
    }
  });

  process.on('SIGINT', () => stopWatcher('Interrupted'));
  process.on('SIGTERM', () => stopWatcher('Terminated'));

  await new Promise((resolve) => setTimeout(resolve, GRACE_PERIOD_MS));

  poll = setInterval(async () => {
    if (!(await isGameRunning())) await stopWatcher('Game closed');
  }, POLL_INTERVAL_MS);
}

main();
