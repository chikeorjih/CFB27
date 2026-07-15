import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import FranchiseFile from 'madden-franchise';

// Parses a CFB27 dynasty/franchise save file and writes one JSON file per
// table into an output directory, plus an index.json manifest. Intended as
// the data pipeline feeding a separate webapp (Next.js, etc.) — this script
// only produces the JSON, it doesn't serve it.
//
// Usage:
//   node src/exportFranchise.js "<path-to-save-file>" [outputDir] [--tables=Team,Player] [--all]
//
// By default it exports a curated set of commonly-useful tables. Run
// `npm run list-tables -- "<path>"` first to see every table name available
// in your actual save, then pass --tables=Name1,Name2 to target specific ones,
// or --all to dump everything (slow, and includes a lot of internal/engine
// tables you probably don't want).

// Verified against a real CFB27 dynasty save (see README) with `list-tables`.
// Several names are reused across many small (often capacity-1) embedded
// structs in this file format, so exportTable() below always picks the
// largest-capacity table for a given name rather than the first match.
const DEFAULT_TABLES = [
  'Team',
  'Player',
  'Coach',
  'Recruit',
  'Stadium',
  'Conference',
  'SeasonGame',
  'SeasonStandings',
  'SeasonInfo',
  'CareerCoachStats',
];

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (const arg of argv) {
    if (arg.startsWith('--')) {
      const [key, value] = arg.slice(2).split('=');
      flags[key] = value ?? true;
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

function serializeValue(value) {
  if (typeof value === 'bigint') return value.toString();
  if (Buffer.isBuffer(value)) return value.toString('hex');
  return value;
}

function serializeRecord(record) {
  const out = { _index: record.index };
  for (const [key, field] of Object.entries(record.fields)) {
    out[key] = serializeValue(field.value);
    if (field.isReference) {
      const ref = field.referenceData;
      if (ref) out[`${key}_ref`] = { tableId: ref.tableId, rowNumber: ref.rowNumber };
    }
  }
  return out;
}

async function exportTable(table, outputDir) {
  await table.readRecords();
  const records = table.records.filter((r) => !r.isEmpty).map(serializeRecord);
  const fileName = `${table.header.name}.json`;
  await writeFile(path.join(outputDir, fileName), JSON.stringify(records, null, 2), 'utf8');
  return { name: table.header.name, uniqueId: table.header.uniqueId, recordCount: records.length, file: fileName };
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const [filePath, outDirArg] = positional;

  if (!filePath) {
    console.error('Usage: node src/exportFranchise.js "<path-to-save-file>" [outputDir] [--tables=Team,Player] [--all]');
    process.exit(1);
  }

  const outputDir = path.resolve(outDirArg ?? 'output');
  await mkdir(outputDir, { recursive: true });

  console.log(`Opening ${filePath} ...`);
  const franchise = await FranchiseFile.create(filePath);
  console.log(`Loaded ${franchise.gameType} ${franchise.gameYear} save. ${franchise.tables.length} tables total.`);

  let targetNames;
  if (flags.all) {
    targetNames = franchise.tables.map((t) => t.header.name);
  } else if (flags.tables) {
    targetNames = String(flags.tables).split(',').map((s) => s.trim()).filter(Boolean);
  } else {
    targetNames = DEFAULT_TABLES;
  }

  const manifest = { gameType: franchise.gameType, gameYear: franchise.gameYear, exportedAt: new Date().toISOString(), tables: [] };

  for (const name of targetNames) {
    const candidates = franchise.getAllTablesByName(name);
    if (candidates.length === 0) {
      console.warn(`  ! Table "${name}" not found in this save, skipping (run npm run list-tables to see real names).`);
      continue;
    }
    // Multiple tables can share a name (small embedded structs vs. the real
    // data table) - the one with the largest capacity is the one you want.
    const table = candidates.reduce((a, b) => (b.header.recordCapacity > a.header.recordCapacity ? b : a));
    if (candidates.length > 1) {
      console.log(`  (${candidates.length} tables named "${name}" found, using uniqueId ${table.header.uniqueId} with capacity ${table.header.recordCapacity})`);
    }
    try {
      const result = await exportTable(table, outputDir);
      manifest.tables.push(result);
      console.log(`  wrote ${result.file} (${result.recordCount} records)`);
    } catch (err) {
      console.warn(`  ! Failed to export table "${name}": ${err.message}`);
    }
  }

  await writeFile(path.join(outputDir, 'index.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\nDone. Manifest written to ${path.join(outputDir, 'index.json')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
