import FranchiseFile from 'madden-franchise';

// Prints every table in a CFB27 dynasty save so you can see what's actually
// available before deciding what to export. Table names/schema can differ
// from Madden's, so don't assume — inspect the real file first.
//
// Usage: node src/listTables.js "<path-to-save-file>"

const filePath = process.argv[2];

if (!filePath) {
  console.error('Usage: node src/listTables.js "<path-to-CFB27-save-file>"');
  process.exit(1);
}

const franchise = await FranchiseFile.create(filePath);

console.log(`Game: ${franchise.gameType} ${franchise.gameYear}`);
console.log(`Total tables: ${franchise.tables.length}\n`);

const rows = franchise.tables
  .map((table) => ({
    name: table.header?.name ?? table.name,
    uniqueId: table.header?.uniqueId,
    recordCapacity: table.header?.recordCapacity,
  }))
  .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

for (const row of rows) {
  console.log(`${row.uniqueId}\t${row.name}\t(capacity: ${row.recordCapacity})`);
}
