# CFB27 Franchise Export

Parses EA Sports College Football 27 dynasty saves into three JSON documents
for a webapp: a **Top 25** board, a weekly **Team Spotlight**, and a weekly
**Player Spotlight** — all centered on whichever team is franchise-controlled
in the save. Uses [`madden-franchise`](https://github.com/bep713/madden-franchise),
the community-standard JS parser for Madden/CFB franchise files.

## How it's scoped

Parsing is restricted to only what these three screens display:

- **Top 25** needs poll rank/points for every team (there's no way to know
  who's ranked without reading everyone's rank field), but only ~28 narrow
  fields per team, not the ~200 a team record actually has.
- **Team Spotlight** covers the franchise team's most recently *published*
  game (score, quarter-by-quarter flow, efficiency stats, 2-3 takeaways) plus
  that one opponent's name/record.
- **Player Spotlight** is the best-graded player from that same game, pulled
  only from the franchise team's ~85-man roster - not the other ~16,000
  players league-wide. Per-game stats are only resolved for that roster.

Every table read passes an explicit field list to `readRecords()` so only the
columns actually used get decoded, and roster/player-stat resolution never
touches teams other than the franchise team and (for name/record display
only) that week's opponent.

## Setup

```
npm install
```

## 1. Find your save file

CFB27 PC dynasty saves live wherever EA App stores them locally, typically
under your Documents folder (e.g. `Documents\EA SPORTS College Football 27\saves\`).

## 2. Snapshot

```
npm run snapshot -- "C:\path\to\your\save\file"
```

Detects the franchise-controlled team (via the user-controlled coach) and
writes one folder per season/week to `data/snapshots/y<year>-wk<week>/` -
e.g. `data/snapshots/y0-wk02/`. **Snapshots are never overwritten** except by
re-running the same week again; every new week/season you parse adds a new
folder, so history accumulates automatically and nothing is lost when you
snapshot a later save.

## 3. Build

```
npm run build
```

Reads the latest snapshot in the archive and writes to `data/site/`:

- `top25.json` - ranked teams (whichever poll has data yet: CFP, else
  Coaches, else Media), with week-over-week rank movement.
- `team-spotlight.json` - the franchise team's most recent published game.
- `player-spotlight.json` - that game's standout performer plus 2-3 runners-up.
- `manifest.json` - franchise team identity and which snapshots exist.

Safe to re-run any time; it always rebuilds from the archive rather than
mutating prior output.

## Ongoing use

Each week (or whenever you want fresh data), re-run steps 2 and 3 against
the current save file. Step 2 adds a new snapshot alongside the old ones;
step 3 rebuilds `data/site/` from whichever snapshot is now latest.

## Diagnostics

```
npm run list-tables -- "C:\path\to\your\save\file"
```

Prints every table name/ID/record-count in a save - useful if you want to
extend the parser to pull more data later.

## Next step: the webapp

This repo only produces the JSON in `data/site/`. Point a separate frontend
(e.g. Next.js) at those three files.
