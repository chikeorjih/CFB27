import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { generateImage, ImageGenNotConfiguredError } from './build/image/index.js';
import { buildHeroImagePrompt, HERO_IMAGE_NEGATIVE_PROMPT } from './build/heroImagePrompt.js';

// Generates the "One" page's weekly hero image (an AI action-shot of that
// week's top performer) for every week in the archive: reads the already-
// built deterministic JSON in data/site/weeks/<snapshotId>/ (from `npm run
// build`), builds a real-data-only prompt (see build/heroImagePrompt.js),
// and calls the configured image provider (Cloudflare Workers AI's Flux
// model by default - see build/image/).
//
// Same idempotency shape as generateNarratives.js: a week that already has
// hero-image.json is skipped on future runs (no repeat spend) unless
// --force or --only <that week> is passed. If no provider is configured,
// or a call fails, nothing is written and the site keeps showing
// HeroImagePlaceholder - this script is purely additive/optional.
//
// Usage: node src/generateHeroImage.js [--force] [--only <snapshotId>]

const SITE_DIR = path.resolve('data/site');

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

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const force = !!flags.force;
  const only = typeof flags.only === 'string' ? flags.only : null;

  const manifest = await loadJsonOrNull(SITE_DIR, 'manifest');
  if (!manifest) {
    console.error('No data/site/manifest.json found - run `npm run build` first.');
    process.exit(1);
  }

  const weeks = manifest.availableSnapshots;
  console.log(`Generating hero images for ${weeks.length} week(s)${only ? ` (--only ${only})` : ''}${force ? ' (--force)' : ''}...`);

  let anyAttempted = false;

  for (const { snapshotId } of weeks) {
    if (only && only !== snapshotId) continue;

    const weekDir = path.join(SITE_DIR, 'weeks', snapshotId);
    const existingMeta = force ? null : await loadJsonOrNull(weekDir, 'hero-image');
    if (existingMeta) {
      console.log(`  [${snapshotId}] hero image already generated, skipping (use --force to regenerate)`);
      continue;
    }

    const playerSpotlight = await loadJsonOrNull(weekDir, 'player-spotlight');
    if (!playerSpotlight?.spotlight) {
      console.log(`  [${snapshotId}] no spotlighted player this week (bye/preseason) - nothing to depict, skipping`);
      continue;
    }
    const teamSpotlight = await loadJsonOrNull(weekDir, 'team-spotlight');

    const prompt = buildHeroImagePrompt({ playerSpotlight, teamSpotlight });
    if (!prompt) {
      console.log(`  [${snapshotId}] could not build a prompt, skipping`);
      continue;
    }

    anyAttempted = true;
    try {
      const imageBytes = await generateImage({ prompt, negativePrompt: HERO_IMAGE_NEGATIVE_PROMPT });
      await mkdir(weekDir, { recursive: true });
      await writeFile(path.join(weekDir, 'hero.jpg'), imageBytes);
      await writeFile(
        path.join(weekDir, 'hero-image.json'),
        JSON.stringify({ generatedAt: new Date().toISOString(), prompt, negativePrompt: HERO_IMAGE_NEGATIVE_PROMPT }, null, 2)
      );
      console.log(`  [${snapshotId}] hero image generated`);
    } catch (err) {
      if (err instanceof ImageGenNotConfiguredError) {
        console.log(`  [${snapshotId}] image provider not configured (${err.message}) - showing placeholder instead`);
      } else {
        console.warn(`  [${snapshotId}] hero image generation failed (${err.message}) - showing placeholder instead`);
      }
    }
  }

  if (!anyAttempted) console.log('Nothing to do - every eligible week already has a hero image (use --force to regenerate).');
  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
