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

Rebuilds **every** snapshot in the archive (not just the latest) into
`data/site/weeks/<snapshotId>/`, so past weeks stay browsable in the webapp:

- `top25.json` - ranked teams (whichever poll has data yet: CFP, else
  Coaches, else Media), with week-over-week rank movement.
- `team-spotlight.json` - that week's most recent published game.
- `player-spotlight.json` - that game's standout performer plus 2-3 runners-up.
- `team-report.json` - recruiting class rank/commits + next scheduled game.
- `pundits.json` - a 4-persona roundtable (see below), regenerated each week
  with a memory of what each persona said the week before.

Plus a root `data/site/manifest.json` (franchise team identity, which weeks
exist, which one is latest). Safe to re-run any time; it always rebuilds
from the archive rather than mutating prior output.

## Ongoing use

Each week (or whenever you want fresh data), re-run steps 2 and 3 against
the current save file. Step 2 adds a new snapshot alongside the old ones
(prior weeks are never overwritten); step 3 rebuilds every week's JSON,
including the new one. The webapp's week selector picks up newly-archived
weeks automatically on reload.

## Diagnostics

```
npm run list-tables -- "C:\path\to\your\save\file"
```

Prints every table name/ID/record-count in a save - useful if you want to
extend the parser to pull more data later.

## The webapp

`web/` is a Next.js app (App Router, Tailwind, dark editorial theme in the
style of The Athletic/ESPN) that reads directly from `data/site/` - no
database, no API. Run it after step 3:

```
cd web
npm install
npm run dev
```

Then open http://localhost:3000 (redirects to `/week/<latest>`). Each week
page shows a Team Spotlight hero (headline, score, scoring-margin-by-quarter
chart, head-to-head stat comparison, good/bad/big-picture takeaways), a
4-persona Pundits Desk roundtable, a PowerMizzou/On3-style beat report
(recap/recruiting/outlook), a Player Spotlight card, and a Top 25 board - all
colored with each team's real school colors pulled from the save.

A week selector pinned under the header lists every archived week
(`/week/<snapshotId>`); picking one browses that week's data untouched by
later weeks. Re-running `npm run snapshot` + `npm run build` in the repo root
and reloading the page picks up new weeks with no restart needed.

### The Pundits Desk

Four fixed personas (an analyst, a homer, a skeptic, a national-picture
"insider") each give a take on the week, grounded in that week's real stats -
not fabricated. Generation happens in `src/build/pundits.js` at build time
(not in the browser), for two reasons:

- **Memory**: each week's build reads the *previous* week's `pundits.json` so
  a persona can reference what they said last week ("last week I graded this
  team a 'B' - that's an improvement on..."). Weeks are always built in
  chronological order, so this "just works" as the archive grows.
- **Future LLM hook**: takes are currently template-generated (deterministic,
  free, no API key needed). `src/build/pundits.js` documents the exact
  input/output shape a future `generatePunditTakesLLM()` would need to match
  to swap in real model-generated commentary (using a user-supplied API key)
  without changing the web app at all - it only ever reads `pundits.json`,
  however it was produced.

Click any pundit card in the app for their full detailed write-up, not just
the compact take.
