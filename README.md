# CFB27 Franchise Export

Parses EA Sports College Football 27 dynasty saves into a webapp covering a
**Top 25** board, a weekly **Team Spotlight**, a **Pundits Desk**, a
**GameDay Final** show script, and a **Gameday Preview** with crew
predictions - all centered on whichever team is franchise-controlled in the
save, and all optionally narrated by an LLM instead of built-in templates.
Uses [`madden-franchise`](https://github.com/bep713/madden-franchise), the
community-standard JS parser for Madden/CFB franchise files.

## How to Run

Two pieces run independently: the **data pipeline** (parses your save into
JSON) and the **webapp** (reads that JSON). Set up both once; after that,
the pipeline either runs itself (automatic mode) or you re-run it by hand
whenever you want fresh data (manual mode) - either way, the webapp picks up
new data on a page reload, no restart needed.

### 0. Install

```
npm install
cd web && npm install && cd ..
```

Node 20+. Two separate `node_modules` (repo root for the parser/pipeline,
`web/` for the Next.js app) since they're two separate npm projects sharing
one repo.

### 1. Choose automatic or manual mode

**Automatic (recommended):**

```
npm run watch
```

Leave this running in its own terminal. It watches your saves folder
(default `Documents\EA SPORTS College Football 27\saves\`, override with
`CFB27_SAVES_DIR` in `.env`) and re-runs the full pipeline - snapshot →
build → narrative generation - every time a save file changes. Nothing else
to do; skip to step 2.

**Manual**, if you'd rather not leave a process running:

```
npm run snapshot -- "C:\path\to\your\save\file"
npm run build
npm run generate-narratives
```

Run these three, in order, whenever you want fresh data (re-running is
always safe - see [Manual mode](#manual-mode-detail) below for what each
one actually does). `generate-narratives` is optional - the app works fully
without it, just with template narratives instead of LLM ones.

### 2. (Optional) Set up an LLM for real narrative generation

Without this, everything above still works end to end - narratives are
just generated from built-in templates (deterministic, free, no API key).
To have an LLM write them instead:

```
copy .env.example .env
```

Open `.env` and set `GEMINI_API_KEY` to a key from
[aistudio.google.com/apikey](https://aistudio.google.com/apikey). That's
the only required change - everything else in `.env` is optional tuning
(see the comments in `.env.example`). Every week is only ever sent to the
LLM once (tracked per-week in a `.narrative-meta.json` file next to that
week's data) - re-syncing a save or re-running the pipeline never re-spends
an API call or overwrites an already-generated week's narrative. Remove the
key (or never set one) and everything reverts to the free templates with no
other change needed.

The Gemini free tier is rate-limited (as of writing, 5 requests/minute) -
if you're backfilling several weeks of narratives at once and see 429
errors in the log, that's expected; the affected weeks just keep their
template narrative until the next run picks them up.

### 3. Run the webapp

```
cd web
npm run dev
```

Open http://localhost:3000 (redirects to `/week/<latest>`). Leave this
running too - it's a separate long-lived process from the watcher/pipeline.
A week selector in the header lists every archived week; picking one
browses that week's data untouched by later weeks.

That's the whole loop: sync a save in-game → (automatically, or via the
three manual commands) the pipeline picks it up → reload the already-open
webapp tab and the new week is there.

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

## Automatic mode (detail)

What `npm run watch` actually does each time your save file changes:
`node src/snapshot.js "<the changed file>"`, then `node src/build.js`, then
`node src/generateNarratives.js`, in that order - the exact same three
commands as manual mode below, just triggered automatically instead of by
hand. A run is skipped/stopped early if an earlier step fails (e.g. build
never runs against a snapshot that failed to parse), but the watcher
process itself keeps running regardless - one bad save file never requires
a restart.

Logs land in `logs/watch-<date>.log` if you want to check what happened
without watching the terminal.

## Manual mode (detail)

The same three commands `npm run watch` runs automatically:

### 1. Snapshot

```
npm run snapshot -- "C:\path\to\your\save\file"
```

Detects the franchise-controlled team (via the user-controlled coach) and
writes one folder per season/week to `data/snapshots/y<year>-wk<week>/` -
e.g. `data/snapshots/y0-wk02/`. **Snapshots are never overwritten** except by
re-running the same week again; every new week/season you parse adds a new
folder, so history accumulates automatically and nothing is lost when you
snapshot a later save.

### 2. Build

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
- `recap-show.json` - the multi-persona "GameDay Final" show script, Top 25
  scoreboard ticker, and Helmet Stickers picks.
- `gameday-preview.json` - the crew's predictions for the team's next
  (unplayed) game, plus other notable upcoming games around the country.

Plus a root `data/site/manifest.json` (franchise team identity, which weeks
exist, which one is latest). Safe to re-run any time; it always rebuilds
from the archive rather than mutating prior output - **except** for the
three files above if a week's already been LLM-generated (see below), in
which case that file is left untouched rather than reverted to the
template version. Everything here is template-generated - free,
deterministic, no API key needed.

### 3. Generate LLM narratives (optional)

```
npm run generate-narratives
```

Requires `GEMINI_API_KEY` in `.env` (see [step 2 of How to
Run](#2-optional-set-up-an-llm-for-real-narrative-generation) above for
setup). Rewrites `pundits.json`, `recap-show.json`, and
`gameday-preview.json` for any week that hasn't already been LLM-generated,
using `context/storytelling instructions.md` and `context/personas/gameday
crew.md` as the model's creative brief. Safe to re-run - already-generated
weeks are skipped automatically (tracked in a `.narrative-meta.json`
sidecar next to each week's data); pass `--force` to regenerate everything,
or `--only <snapshotId>` to target one week (both flags accept `--flag
value` or `--flag=value`). A failed call (rate limit, network issue, bad
API key) is logged clearly and leaves that week's existing narrative
completely untouched - it's retried automatically next run, nothing needs
manual cleanup.

## Diagnostics

```
npm run list-tables -- "C:\path\to\your\save\file"
```

Prints every table name/ID/record-count in a save - useful if you want to
extend the parser to pull more data later.

## The webapp

`web/` is a Next.js app (App Router, Tailwind, dark editorial theme in the
style of The Athletic/ESPN) that reads directly from `data/site/` - no
database, no API. See [step 3 of How to Run](#3-run-the-webapp) above to
start it.

Each week page shows a Team Spotlight hero (headline, score, scoring-
margin-by-quarter chart, head-to-head stat comparison, good/bad/big-picture
takeaways), a 4-persona Pundits Desk roundtable, a PowerMizzou/On3-style
beat report (recap/recruiting/outlook), a Player Spotlight card, and a Top
25 board - all colored with each team's real school colors pulled from the
save. A separate Gameday tab has the GameDay Final show script (with a
scrolling Top 25 score ticker and Helmet Stickers) and a Gameday Preview
with the crew's predictions for the team's next game.

A week selector pinned under the header lists every archived week
(`/week/<snapshotId>`); picking one browses that week's data untouched by
later weeks.

### The Pundits Desk

Four fixed personas (an analyst, a homer, a skeptic, a national-picture
"insider") each give a take on the week, grounded in that week's real stats -
not fabricated. Generation happens in `src/build/pundits.js` at build time
(not in the browser), for two reasons:

- **Memory**: each week's build reads the *previous* week's `pundits.json` so
  a persona can reference what they said last week ("last week I graded this
  team a 'B' - that's an improvement on..."). Weeks are always built in
  chronological order, so this "just works" as the archive grows.
- **LLM option**: `npm run build` always writes template-generated takes
  first (deterministic, free, no API key needed) - `npm run generate-narratives`
  (or `npm run watch`, which runs it automatically) can then rewrite them
  with real model-generated commentary if `GEMINI_API_KEY` is set. Either
  way the web app only ever reads `pundits.json`, whichever way it was
  produced - see [How to Run](#how-to-run) above.

Click any pundit card in the app for their full detailed write-up, not just
the compact take.
