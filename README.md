# CFB27 Franchise Export

Parses EA Sports College Football 27 dynasty/franchise save files into JSON,
using [`madden-franchise`](https://github.com/bep713/madden-franchise) — the
community-standard JS parser for Madden/CFB franchise files. It supports PC
Dynasty saves from College Football 27+.

## Setup

Already installed. If you need to reinstall:

```
npm install
```

## 1. Find your save file

CFB27 PC dynasty saves live wherever EA App stores them locally, typically
under your Documents folder (similar to Madden's
`Documents\Madden NFL 25\settings\...`). Locate the actual `.frc`/dynasty
save file on your machine before running anything below.

## 2. See what's actually in your save

Table/schema names can differ from Madden's, so inspect the real file first
instead of guessing:

```
npm run list-tables -- "C:\path\to\your\save\file"
```

This prints every table name, its unique ID, and record capacity.

## 3. Export to JSON

```
npm run export -- "C:\path\to\your\save\file" [outputDir] [--tables=Team,Player] [--all]
```

- No flags: exports a curated default set of common tables (Team, Player,
  Coach, Roster, Standings, Schedule, etc. — only the ones that actually
  exist in your save; missing ones are skipped with a warning).
- `--tables=Name1,Name2`: export specific tables by name (use the names from
  step 2).
- `--all`: dump every table in the save (slow, includes internal engine
  tables you probably don't want for a webapp).

Output goes to `output/` by default: one JSON file per table, plus an
`index.json` manifest listing what was exported and how many records each
table has.

Reference fields (foreign keys to other tables, e.g. a player's team) are
exported as both the raw value and a `<field>_ref: { tableId, rowNumber }`
so a webapp can resolve relationships between the JSON files.

## Next step: the webapp

This repo only produces the JSON. Point a separate frontend (e.g. Next.js)
at the files in `output/`, or adapt `src/exportFranchise.js` to write into
a database/API instead of flat files once you know what the webapp needs.
