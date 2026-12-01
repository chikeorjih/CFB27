<div align="center">

# The Weekly Snap

**Your College Football 27 dynasty, covered like a real beat.**

Every time you save, The Weekly Snap reads your EA Sports College Football 27 dynasty and publishes a full sports-media site about it: a postgame recap, a studio show, a beat writer's report card, recruiting intel and the polls. All of it is written about *your* team, from *your* season's real numbers.

### [▶ Try the live demo](https://chikeorjih.github.io/CFB27/)

</div>

![Recap: Team Spotlight and the Pundits Desk](docs/screenshots/recap.jpg)

---

## Why it exists

Dynasty mode gives you a box score and a menu. The story of your season (the upset that got away, the freshman who broke out, the five-star who's leaning elsewhere) is left in your head.

The Weekly Snap turns that save file into the coverage your program would actually get. Win on Saturday, sync the save, and by the time you've grabbed a drink there's a headline, a stat breakdown, four studio analysts arguing about your offensive line and a recruiting board showing who's trending your way.

## What you get each week

### Recap: Team Spotlight and the Pundits Desk
A broadcast-style hero for your latest game: the headline, the score, a head-to-head stat sheet, a full box score and takeaways on what went right and wrong. Beside it, a four-persona **Pundits Desk** gives its takes, each with a distinct lens (film-room analyst, trench warfare, the contrarian, the swagger guy). The panel *remembers* what it said last week, so its takes carry over from Saturday to Saturday.

### GameDay Final and GameDay Preview
A scripted studio show recapping your game as a chat-style conversation between the crew, with **Helmet Stickers** handing out the week's best performances across the country and a live-feeling Top 25 scoreboard ticker. The Preview tab looks ahead to next week's matchup, with storylines and crew picks. In championship week the show turns into a full **playoff bracket**.

![GameDay Final with Helmet Stickers](docs/screenshots/gameday.jpg)

### ONE News: the beat writer's desk
A long-form postgame article with a position-by-position **report card** (A+ to F, with the reasoning behind every grade), an optional AI-generated **hero image** of your standout player, and a sidebar of national storylines from around the sport.

![ONE News: report card and national stories](docs/screenshots/news.jpg)

### ONE Recruiting: your war room
A recruiting desk built from the save's own data:

- **Board**: who's trending toward you and who's slipping away this week, with interest movement and commitment stages.
- **Budget, Roster Plan and Depth Chart**: where your hours are going, which positions graduate out, and who's next up.
- **Prospects**: the entire national class (searchable, sortable, filterable), with dealbreakers, pipelines and NIL expectations. Star the ones you want to chase next time you pick up the controller.

| Board | Prospects |
| --- | --- |
| ![Recruiting board](docs/screenshots/recruiting.jpg) | ![National prospect database](docs/screenshots/prospects.jpg) |

### Polls
Side-by-side AP and Coaches Top 25 with week-over-week movement, real team logos and your team highlighted.

![AP and Coaches polls](docs/screenshots/polls.jpg)

### A full archive
Every synced week is saved as its own snapshot. Use the week picker to go back to Week 2 and read exactly what the desk said at the time, unchanged by everything since. Several dynasties can live side by side.

---

## How it works

```
 CFB27 save file ──► snapshot ──► build ──► (optional) LLM narratives ──► Next.js site
   (in-game sync)     parse the    turn raw     rewrite template copy        reads the
                      franchise    tables into  with Gemini, plus an         weekly JSON
                      tables       site JSON    AI hero image
```

- **Save parsing** uses the community [`madden-franchise`](https://github.com/bep713/madden-franchise) library. Reads are scoped to just the fields each page needs, so a full league save parses quickly.
- **Writing works with or without AI.** Every article, take and show script first comes from deterministic templates grounded in real stats: free, offline, no API key. Add a Gemini key and the same content is rewritten by an LLM, and each week is only ever sent once.
- **Hands-free mode.** `npm run watch` monitors your saves folder and re-runs the whole pipeline whenever the game writes a save. `npm run launch` starts the game and the watcher together.
- **No database.** The web app reads plain JSON from `data/site/`, so new weeks show up on a page refresh.

## Quick start

Requires Node 20+ and a PC copy of EA Sports College Football 27.

```bash
npm install
cd web && npm install && cd ..

# Option A: automatic. Re-runs every time the game saves
npm run watch

# Option B: manual
npm run snapshot -- "C:\path\to\your\save\file"
npm run build
npm run generate-narratives   # optional, needs GEMINI_API_KEY

# Run the site
cd web && npm run dev          # http://localhost:3000
```

### Optional AI upgrades

Copy `.env.example` to `.env` and set:

| Variable | What it unlocks |
| --- | --- |
| `GEMINI_API_KEY` | LLM-written articles, pundit takes and show scripts |
| `CFB27_IMAGE_PROVIDER` + Cloudflare or Gemini credentials | A weekly AI hero image of your standout player |
| `CFB27_SAVES_DIR`, `CFB27_GAME_EXE` | Custom saves folder and one-command game launch |

Everything is optional: with no keys set, the site runs fully on templates.

### Useful commands

| Command | Purpose |
| --- | --- |
| `npm run watch` | Watch the saves folder and run the full pipeline on every save |
| `npm run launch` | Start the game and the watcher together |
| `npm run generate-narratives -- --force` | Regenerate LLM copy for every week (`--only <snapshotId>` for one) |
| `npm run generate-hero-image` | Generate hero images for weeks that don't have one |
| `npm run list-tables -- "<save>"` | Print every table in a save, for extending the parser |
| `cd web && npm run build:demo` | Build the static GitHub Pages demo into `web/out/` |

## The live demo

The [demo](https://chikeorjih.github.io/CFB27/) is a static, read-only export of one real dynasty, produced by `web/scripts/build-demo.mjs`. To keep it small and suitable for a public page:

- Only one dynasty is included, and the national prospect list is trimmed to the top 400.
- Large studio and background art is left out or re-encoded at web size (about 26 MB total, versus roughly 320 MB of local data and media).
- Pundit personas use fictional names and initials badges.
- Server features (save-file management, rebuilds, saved prospect stars) are disabled.

To rebuild and publish it:

```bash
cd web
npm run build:demo -- --base-path /CFB27   # optional: --dynasty <dynastyId>
# then publish web/out/ to the gh-pages branch
```

## Project layout

```
src/            save parsing, build pipeline, narrative and hero-image generation
src/build/      one module per site section (pundits, recruiting, polls, ...)
web/            Next.js App Router site (Tailwind, GSAP)
web/scripts/    static demo exporter
data/           generated snapshots and site JSON (git-ignored)
docs/           README screenshots
```

---

## License

**Proprietary. All rights reserved.** The source is published so it can be viewed. It is not open source. You may not copy, modify, distribute or use it without written permission from the author. See [LICENSE](LICENSE).

*The Weekly Snap is an unofficial fan project. It is not affiliated with, endorsed by or sponsored by Electronic Arts, EA Sports, ESPN, the NCAA or any school or conference. All trademarks, team names and logos belong to their respective owners.*
