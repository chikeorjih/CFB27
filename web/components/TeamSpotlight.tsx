import type { TeamSpotlightData } from "@/lib/types";
import { formatPct, formatPossession, formatRecord, generateHeadline } from "@/lib/format";
import { TeamBadge } from "./TeamBadge";
import { TiltCard } from "./TiltCard";

function StatRow({ label, us, opp }: { label: string; us: string; opp: string }) {
  return (
    <div className="border-b border-border/60 py-2.5 last:border-0">
      <div className="mx-auto flex max-w-lg items-center justify-between">
        <span className="font-stat text-lg font-semibold tabular-nums">{us}</span>
        <span className="eyebrow text-[11px] text-muted">{label}</span>
        <span className="font-stat text-lg font-semibold tabular-nums">{opp}</span>
      </div>
    </div>
  );
}

function TakeawayColumn({ title, items, accent }: { title: string; items: string[]; accent: string }) {
  if (items.length === 0) return null;
  return (
    <TiltCard intensity={8} className="flex-1">
      <div className="h-full border border-border bg-surface p-4" style={{ borderLeft: `3px solid ${accent}` }}>
        <div className="eyebrow mb-2 text-[11px]" style={{ color: accent }}>
          {title}
        </div>
        <ul className="space-y-1.5 text-sm leading-snug text-foreground/90">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </div>
    </TiltCard>
  );
}

export function TeamSpotlight({ data, faded = false }: { data: TeamSpotlightData; faded?: boolean }) {
  const { team, game, week } = data;

  if (!game) {
    return (
      <section className="border border-border bg-surface p-8 text-center">
        <p className="eyebrow text-muted">Team Spotlight</p>
        <h2 className="font-headline mt-2 text-2xl">{team?.name.display ?? "Your team"}</h2>
        <p className="mt-2 text-muted">{data.note ?? "No published games yet this season."}</p>
      </section>
    );
  }

  const headline = generateHeadline(team.name.display, game);
  const resultColor = game.result === "W" ? "var(--color-good)" : game.result === "L" ? "var(--color-bad)" : "var(--color-info)";

  return (
    <>
      {/* Title zone: eyebrow, headline, and the score line. When a hero photo
          is present this deliberately stays unblurred and background-free so
          the image reads crisply behind the title - the drop-shadow carries
          the text's contrast instead of a frosted panel. */}
      <div className={`p-6 sm:p-8 sm:pb-4 ${faded ? "drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]" : ""}`}>
        <div className="mb-4 flex items-center gap-3">
          <span className="eyebrow text-[11px] text-muted">Team Spotlight · Week {(week ?? 0) + 1}</span>
          <span
            className="px-2.5 py-0.5 font-stat text-xs font-bold tracking-wide"
            style={{ background: `${resultColor}22`, color: resultColor }}
          >
            {game.result === "W" ? "WIN" : game.result === "L" ? "LOSS" : "TIE"}
          </span>
        </div>

        <h1 className="font-headline text-balance text-3xl font-semibold leading-tight sm:text-4xl">{headline}</h1>

        <div className="mt-4 flex items-center justify-between gap-4 py-2">
          <div className="flex flex-col items-center gap-1.5 text-center">
            <TeamBadge short={team.name.short} display={team.name.display} colors={team.colors} size="xl" />
            <span className="max-w-[7rem] text-sm font-medium">{team.name.display}</span>
          </div>
          <div className="flex items-baseline gap-3 font-stat">
            <span className="text-4xl font-bold tabular-nums sm:text-5xl">{game.score.us}</span>
            <span className="text-xl text-muted">–</span>
            <span className="text-4xl font-bold tabular-nums text-muted sm:text-5xl">{game.score.opponent}</span>
          </div>
          <div className="flex flex-col items-center gap-1.5 text-center">
            <TeamBadge short={game.opponent.name?.slice(0, 4) ?? "OPP"} display={game.opponent.name ?? "Opponent"} colors={{ primary: null, secondary: null }} size="xl" />
            <span className="max-w-[7rem] text-sm font-medium">{game.opponent.name}</span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-center text-xs text-muted">
          <span>{game.isHome ? "Home" : "Away"}</span>
          <span>·</span>
          <span>{formatRecord(team.record)} now</span>
          {team.winLossStreak ? (
            <>
              <span>·</span>
              <span>{team.winLossStreak > 0 ? `W${team.winLossStreak}` : `L${Math.abs(team.winLossStreak)}`} streak</span>
            </>
          ) : null}
          {game.attendance ? (
            <>
              <span>·</span>
              <span>{game.attendance.toLocaleString()} attendance</span>
            </>
          ) : null}
        </div>
      </div>

      {/* Stats zone: dense numbers need a solid, high-contrast surface, so
          this keeps the frosted panel treatment even when the hero photo
          continues behind the title above it. */}
      <div className={faded ? "bg-black/35 backdrop-blur-md" : ""}>
        <div className="px-6 pb-6 pt-2 sm:px-8 sm:pb-8">
          {/* The header labels stay inset/centered to line up with the
              numbers below, but each StatRow's divider rule spans the full
              card width - the numbers sit toward the middle, the rules
              don't stop short. */}
          <div className="mx-auto mb-1 flex max-w-lg items-center justify-between">
            <span className="max-w-[8rem] truncate text-xs font-medium text-muted">{team.name.short}</span>
            <h3 className="eyebrow text-[11px] text-muted">Team Stats</h3>
            <span className="max-w-[8rem] truncate text-xs font-medium text-muted">{game.opponent.name}</span>
          </div>
          <StatRow label="Total Yards" us={String(game.efficiency.totalYards ?? "—")} opp={String(game.opponentEfficiency.totalYards ?? "—")} />
          <StatRow label="Total Passing" us={String(game.efficiency.passingYards ?? "—")} opp={String(game.opponentEfficiency.passingYards ?? "—")} />
          <StatRow label="Total Rushing" us={String(game.efficiency.rushingYards ?? "—")} opp={String(game.opponentEfficiency.rushingYards ?? "—")} />
          <StatRow label="Yards / Play" us={String(game.efficiency.yardsPerPlayProxy ?? "—")} opp={String(game.opponentEfficiency.yardsPerPlayProxy ?? "—")} />
          <StatRow
            label="Red Zone"
            us={`${game.efficiency.redzoneTDs ?? 0}/${game.efficiency.redzoneAttempts ?? 0}`}
            opp={`${game.opponentEfficiency.redzoneTDs ?? 0}/${game.opponentEfficiency.redzoneAttempts ?? 0}`}
          />
          <StatRow label="3rd Down" us={formatPct(game.efficiency.thirdDownPct)} opp={formatPct(game.opponentEfficiency.thirdDownPct)} />
          <StatRow label="Possession" us={formatPossession(game.efficiency.possessionSeconds)} opp={formatPossession(game.opponentEfficiency.possessionSeconds)} />
          <StatRow label="Sacks" us={String(game.efficiency.sacksFor ?? 0)} opp={String(game.opponentEfficiency.sacksFor ?? 0)} />
          <StatRow
            label="Turnovers"
            us={String(game.efficiency.giveaways ?? 0)}
            opp={String(game.opponentEfficiency.giveaways ?? 0)}
          />
          <StatRow label="Penalties" us={`${game.efficiency.penalties ?? 0}-${game.efficiency.penaltyYards ?? 0}`} opp={`${game.opponentEfficiency.penalties ?? 0}-${game.opponentEfficiency.penaltyYards ?? 0}`} />

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <TakeawayColumn title="The Good" items={game.threePointTakeaway.good} accent="var(--color-good)" />
            <TakeawayColumn title="The Bad" items={game.threePointTakeaway.bad} accent="var(--color-bad)" />
            <TakeawayColumn title="The Big Picture" items={game.threePointTakeaway.bigPicture} accent="var(--color-info)" />
          </div>
        </div>
      </div>
    </>
  );
}
