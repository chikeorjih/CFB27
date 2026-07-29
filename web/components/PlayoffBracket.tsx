import type { PlayoffBracketData, PlayoffSeed } from "@/lib/types";
import { TeamBadge } from "./TeamBadge";

function SeedBadge({ seed }: { seed: PlayoffSeed }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="font-stat text-[11px] font-bold text-white/50">#{seed.seed}</span>
        <TeamBadge short={seed.team.name.short} display={seed.team.name.display} colors={seed.team.colors} size="lg" />
      </div>
      <span className="max-w-[6.5rem] truncate text-center text-xs font-semibold text-white">{seed.team.name.display}</span>
      {seed.autoBid && <span className="eyebrow text-[9px] text-white/50">Conf. Champion</span>}
    </div>
  );
}

function FirstRoundCard({ higher, lower }: { higher: PlayoffSeed; lower: PlayoffSeed }) {
  return (
    <div className="flex items-center justify-center gap-3 border border-border bg-black/40 px-4 py-3 backdrop-blur-md">
      <SeedBadge seed={higher} />
      <span className="font-headline text-sm font-bold text-white/60">VS</span>
      <SeedBadge seed={lower} />
    </div>
  );
}

// Replaces the hero-image section on the Gameday Final page during
// Championship Week (see context/scripts/seasonflow.md Phase 3) - a 12-team
// bracket seeded off the current CFP poll. `data.seeds` is empty when there
// aren't yet 12 ranked teams to seed a real field from.
export function PlayoffBracket({ data }: { data: PlayoffBracketData }) {
  if (data.seeds.length === 0) {
    return (
      <section className="flex h-[46rem] flex-col items-center justify-center border border-white/15 bg-black/60 p-8 text-center shadow-2xl shadow-black/50">
        <p className="eyebrow text-white/70">Playoff Picture</p>
        <p className="mt-2 max-w-md text-white/70">Not enough ranked teams yet to seed a 12-team field - check back once the Top 25 fills out.</p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-6 border border-white/15 bg-black/60 p-6 shadow-2xl shadow-black/50 sm:p-8">
      <div>
        <p className="eyebrow text-[11px] text-white/70">Championship Week</p>
        <h1 className="font-headline mt-1 text-3xl font-semibold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">Playoff Picture</h1>
        <p className="mt-2 max-w-2xl text-xs text-white/50">{data.method}</p>
      </div>

      <div>
        <p className="eyebrow mb-3 text-[10px] text-white/50">First-Round Byes</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {data.byes.map((seed) => (
            <SeedBadge key={seed.seed} seed={seed} />
          ))}
        </div>
      </div>

      <div>
        <p className="eyebrow mb-3 text-[10px] text-white/50">First Round</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.firstRound.map((matchup, i) => (
            <FirstRoundCard key={i} higher={matchup.higher} lower={matchup.lower} />
          ))}
        </div>
      </div>
    </section>
  );
}
