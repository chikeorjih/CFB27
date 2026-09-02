import { readdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { dynastyIdForFile } from './lib/paths.js';
import { formatSnapshotId } from './lib/franchise.js';

// One-time migration: renames existing data/snapshots/y<year>-wk<week>
// folders to the dynasty-scoped "<dynastyId>__y<year>-wk<week>" format and
// adds dynastyId to each meta.json in place. Not part of the permanent
// pipeline - safe to delete after running once against a pre-dynasty-scoped
// archive. Re-running is a no-op for anything already migrated.
//
// Usage: node src/migrateDynastyIds.js [snapshotsDir]

const SNAPSHOTS_DIR = path.resolve(process.argv[2] ?? 'data/snapshots');

async function main() {
  const entries = await readdir(SNAPSHOTS_DIR, { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);

  let migrated = 0;
  let skipped = 0;

  for (const oldName of dirs) {
    const oldDir = path.join(SNAPSHOTS_DIR, oldName);
    let meta;
    try {
      meta = JSON.parse(await readFile(path.join(oldDir, 'meta.json'), 'utf8'));
    } catch {
      console.warn(`  skip ${oldName}: no readable meta.json`);
      skipped++;
      continue;
    }

    if (meta.dynastyId && oldName.includes('__')) {
      console.log(`  skip ${oldName}: already migrated`);
      skipped++;
      continue;
    }

    const dynastyId = dynastyIdForFile(meta.sourceFile);
    const newSnapshotId = formatSnapshotId(dynastyId, meta.seasonYear, meta.week);
    const newDir = path.join(SNAPSHOTS_DIR, newSnapshotId);

    console.log(`  ${oldName} -> ${newSnapshotId}  (dynasty: ${dynastyId})`);
    await rename(oldDir, newDir);
    await writeFile(path.join(newDir, 'meta.json'), JSON.stringify({ ...meta, snapshotId: newSnapshotId, dynastyId }, null, 2), 'utf8');
    migrated++;
  }

  console.log(`\nDone. Migrated ${migrated}, skipped ${skipped}. Run \`npm run build\` next.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
