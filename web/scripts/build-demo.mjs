// Builds a fully static, size-trimmed demo of the app for GitHub Pages.
//
//   npm run build:demo                     # basePath /CFB27, latest dynasty
//   npm run build:demo -- --base-path /CFB27 --dynasty <dynastyId>
//
// What it does, without touching data/site/ or the normal app build:
//   1. Stages a trimmed copy of ONE dynasty's weeks into .demo-data/:
//      - persona names swapped for fictional ones (the local app voices real
//        broadcasters; a public page must not put invented quotes in their
//        mouths)
//      - recruiting-prospects.json cut to the top prospects (it's ~5 MB per
//        week and would be inlined into every exported page)
//   2. Temporarily moves the server-only route handlers (API + hero image)
//      aside, since a static export can't serve them, and restores them after.
//   3. Runs `next build` with output: "export" into out/.
//   4. Replaces public/img (90+ MB of full-res PNGs) with only the handful of
//      images the demo uses, re-encoded at web size, plus compressed per-week
//      hero images.
//
// Output: web/out/ - upload as-is (it includes .nojekyll).

import { spawnSync } from "node:child_process";
import { cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const WEB_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DATA_DIR = path.resolve(WEB_DIR, "..", "data", "site");
const STAGE_DIR = path.join(WEB_DIR, ".demo-data");
const STASH_DIR = path.join(WEB_DIR, ".demo-stash");
const OUT_DIR = path.join(WEB_DIR, "out");

const PROSPECT_LIMIT = 400;

// Fictional stand-ins for the four persona ids. Full names are replaced
// everywhere; bare first/last names only in the persona-authored files
// (a player could legitimately be named "Davis" or "Howard").
const PERSONAS = [
  { full: "Rece Davis", first: "Rece", last: "Davis", to: "Grant Ellison" },
  { full: "Marcus Spears", first: "Marcus", last: "Spears", to: "Tre Walker" },
  { full: "Paul Finebaum", first: "Paul", last: "Finebaum", to: "Walt Hargrove" },
  { full: "Desmond Howard", first: "Desmond", last: "Howard", to: "Jalen Price" },
];
const ROLE_RENAMES = { "Grown Man Football": "Win Up Front", "The Voice of the SEC": "The Skeptic" };
const PERSONA_FILES = new Set(["pundits.json", "recap-show.json", "gameday-preview.json"]);

// Every image the app references that the demo still shows (studio/outdoor
// set photos and pundit headshots depict real people and are dropped - the
// code falls back to the empty set image / initials badges in demo mode).
const DEMO_IMAGES = ["EA_Sports_monochrome_logo.svg", "bkg.png", "chatbkg.png", "fcs.png", "set.jpg"];

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i !== -1) return process.argv[i + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq ? eq.split("=").slice(1).join("=") : fallback;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function fictionalize(text, fileName) {
  for (const p of PERSONAS) {
    text = text.replace(new RegExp(`\\b${escapeRe(p.full)}\\b`, "g"), p.to);
    if (PERSONA_FILES.has(fileName)) {
      const [toFirst, toLast] = p.to.split(" ");
      text = text.replace(new RegExp(`\\b${p.first}\\b`, "g"), toFirst);
      text = text.replace(new RegExp(`\\b${p.last}\\b`, "g"), toLast);
    }
  }
  for (const [from, to] of Object.entries(ROLE_RENAMES)) text = text.split(from).join(to);
  return text;
}

function trimProspects(json) {
  const data = JSON.parse(json);
  const rank = (p) => p.nationalRank ?? Number.MAX_SAFE_INTEGER;
  const sorted = [...data.prospects].sort((a, b) => rank(a) - rank(b));
  const keep = new Set(sorted.slice(0, PROSPECT_LIMIT).map((p) => p.recruitId));
  for (const p of data.prospects) if (p.isOnBoard) keep.add(p.recruitId);
  data.prospects = data.prospects.filter((p) => keep.has(p.recruitId));
  return JSON.stringify(data);
}

async function stageData(dynastyId) {
  const manifest = JSON.parse(await readFile(path.join(SITE_DATA_DIR, "manifest.json"), "utf8"));
  dynastyId ??= manifest.currentSnapshot.dynastyId;

  const weeks = manifest.availableSnapshots.filter((w) => w.dynastyId === dynastyId);
  if (weeks.length === 0) throw new Error(`No weeks found for dynasty "${dynastyId}"`);
  const latest = weeks[weeks.length - 1];

  const demoManifest = {
    ...manifest,
    currentSnapshot: { snapshotId: latest.snapshotId, dynastyId, seasonYear: latest.seasonYear, week: latest.week },
    availableSnapshots: weeks,
    ...(manifest.dynasties ? { dynasties: manifest.dynasties.filter((d) => d.id === dynastyId) } : {}),
  };

  await rm(STAGE_DIR, { recursive: true, force: true });
  await mkdir(path.join(STAGE_DIR, "state"), { recursive: true });
  await writeFile(path.join(STAGE_DIR, "manifest.json"), JSON.stringify(demoManifest, null, 2));

  const heroes = [];
  for (const week of weeks) {
    const src = path.join(SITE_DATA_DIR, "weeks", week.snapshotId);
    const dest = path.join(STAGE_DIR, "weeks", week.snapshotId);
    await mkdir(dest, { recursive: true });
    for (const file of await readdir(src)) {
      if (file === "hero.jpg") heroes.push({ snapshotId: week.snapshotId, file: path.join(src, file) });
      if (!file.endsWith(".json") || file.startsWith(".")) continue;
      let text = await readFile(path.join(src, file), "utf8");
      if (file === "recruiting-prospects.json") text = trimProspects(text);
      await writeFile(path.join(dest, file), fictionalize(text, file));
    }
  }
  console.log(`Staged ${weeks.length} week(s) of ${dynastyId}`);
  return heroes;
}

// Moves server-only route handlers out of app/ for the export, returning a
// function that puts them back.
async function stashRoutes() {
  const moves = [
    [path.join(WEB_DIR, "app", "api"), path.join(STASH_DIR, "api")],
    [path.join(WEB_DIR, "app", "img"), path.join(STASH_DIR, "img")],
  ].filter(([from]) => existsSync(from));
  if (existsSync(STASH_DIR)) throw new Error(`${STASH_DIR} exists - a previous run was interrupted. Move its contents back into app/ first.`);
  await mkdir(STASH_DIR, { recursive: true });
  for (const [from, to] of moves) await rename(from, to);
  return async () => {
    for (const [from, to] of moves) await rename(to, from);
    await rm(STASH_DIR, { recursive: true, force: true });
  };
}

async function optimizeImages(heroes) {
  const imgDir = path.join(OUT_DIR, "img");
  await rm(imgDir, { recursive: true, force: true });
  await mkdir(path.join(imgDir, "hero"), { recursive: true });

  for (const name of DEMO_IMAGES) {
    const src = path.join(WEB_DIR, "public", "img", name);
    const dest = path.join(imgDir, name);
    if (name.endsWith(".svg")) {
      await cp(src, dest);
    } else if (name.endsWith(".png")) {
      await sharp(src).resize({ width: 1600, withoutEnlargement: true }).png({ palette: true, quality: 80, compressionLevel: 9 }).toFile(dest);
    } else {
      await sharp(src).resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 75, mozjpeg: true }).toFile(dest);
    }
  }
  for (const { snapshotId, file } of heroes) {
    await sharp(file).resize({ width: 1400, withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toFile(path.join(imgDir, "hero", `${snapshotId}.jpg`));
  }
}

async function dirSize(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) total += (await stat(path.join(entry.parentPath ?? entry.path, entry.name))).size;
  }
  return total;
}

const basePath = arg("base-path", "/CFB27");
const heroes = await stageData(arg("dynasty"));
const restore = await stashRoutes();
let status;
try {
  await rm(OUT_DIR, { recursive: true, force: true });
  const result = spawnSync(process.execPath, [path.join(WEB_DIR, "node_modules", "next", "dist", "bin", "next"), "build"], {
    cwd: WEB_DIR,
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_DEMO: "1",
      NEXT_PUBLIC_BASE_PATH: basePath,
      CFB27_SITE_DATA_DIR: STAGE_DIR,
    },
  });
  status = result.status;
} finally {
  await restore();
}
if (status !== 0) process.exit(status ?? 1);

await optimizeImages(heroes);
await writeFile(path.join(OUT_DIR, ".nojekyll"), "");
console.log(`\nDemo exported to ${OUT_DIR} (${(await dirSize(OUT_DIR) / 1024 / 1024).toFixed(1)} MB), basePath ${basePath}`);
