import FranchiseFile from 'madden-franchise';

export async function openFranchise(filePath) {
  return FranchiseFile.create(filePath);
}

// The one place the "y<year>-wk<week>" snapshot ID format is defined -
// snapshot.js and watch.js both need to produce/compare the exact same
// string for the exact same save, so it lives here rather than being
// duplicated in each.
export function formatSnapshotId(year, week) {
  return `y${year}-wk${String(week).padStart(2, '0')}`;
}

// Cheap peek at just the current season/week from a save file - reads only
// the SeasonInfo table, none of the roster/game-log/team data snapshot.js
// resolves. Used by the watcher to decide whether a file-save event
// represents real weekly progression before running the full pipeline.
export async function peekSeasonWeek(filePath) {
  const franchise = await openFranchise(filePath);
  const { records } = await readAll(franchise, 'SeasonInfo');
  const seasonInfo = records[0];
  if (!seasonInfo) throw new Error('SeasonInfo table not found or empty - cannot determine current week.');
  return {
    year: seasonInfo.CurrentYear,
    week: seasonInfo.CurrentWeek,
    snapshotId: formatSnapshotId(seasonInfo.CurrentYear, seasonInfo.CurrentWeek),
  };
}

// Several table names are reused across many small (often capacity-1) embedded
// structs in this file format alongside the one real data table. The real one
// is always the largest-capacity match.
export function primaryTable(franchise, name) {
  const candidates = franchise.getAllTablesByName(name);
  if (candidates.length === 0) return null;
  return candidates.reduce((a, b) => (b.header.recordCapacity > a.header.recordCapacity ? b : a));
}

function serializeValue(value) {
  if (typeof value === 'bigint') return value.toString();
  if (Buffer.isBuffer(value)) return value.toString('hex');
  return value;
}

// Plain-object view of a record: scalar fields by name, plus `<field>Ref`
// (tableId/rowNumber) for reference fields so callers can follow relationships
// without re-touching the bit-packed raw value.
export function toPlainRecord(record) {
  const out = { index: record.index };
  for (const [key, field] of Object.entries(record.fields)) {
    if (field.isReference) {
      const ref = field.referenceData;
      out[`${key}Ref`] = ref && ref.tableId ? { tableId: ref.tableId, rowNumber: ref.rowNumber } : null;
    } else {
      out[key] = serializeValue(field.value);
    }
  }
  return out;
}

// `fields`, when given, is passed straight through to the underlying
// table.readRecords(attribsToLoad) call so only the requested columns get
// bit-decoded - avoids paying to parse/serialize the ~150-200 fields most
// tables carry when a screen only needs a handful of them.
export async function readAll(franchise, name, fields) {
  const table = primaryTable(franchise, name);
  if (!table) return { table: null, records: [] };
  await table.readRecords(fields);
  const records = table.records.filter((r) => !r.isEmpty).map(toPlainRecord);
  return { table, records };
}

// Cache of tableId -> loaded records-by-index, used for following reference
// chains (e.g. Player.GameStats -> array wrapper row -> per-game stat row)
// where the target table isn't known ahead of time by name.
export function createTableCache(franchise) {
  const cache = new Map();
  return {
    async get(tableId, fields) {
      if (cache.has(tableId)) return cache.get(tableId);
      const table = franchise.getTableById(tableId);
      if (!table) {
        cache.set(tableId, null);
        return null;
      }
      await table.readRecords(fields);
      const byIndex = new Map();
      for (const r of table.records) {
        if (!r.isEmpty) byIndex.set(r.index, toPlainRecord(r));
      }
      const entry = { name: table.header.name, records: byIndex };
      cache.set(tableId, entry);
      return entry;
    },
  };
}

export async function resolveRef(tableCache, ref, fields) {
  if (!ref || !ref.tableId) return null;
  const table = await tableCache.get(ref.tableId, fields);
  if (!table) return null;
  return table.records.get(ref.rowNumber) ?? null;
}
