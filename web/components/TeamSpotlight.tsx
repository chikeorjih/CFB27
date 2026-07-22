import type { TeamSpotlightData, TeamSummary } from "@/lib/types";
import { formatPct, formatPossession, formatRecord, generateHeadline } from "@/lib/format";
import { TeamBadge } from "./TeamBadge";
import { TiltCard } from "./TiltCard";

type BannerSide = {
  short: string;
  display: string;
  colors: TeamSummary["colors"];
  record: { wins: number; losses: number; ties: number } | null;
};

function BannerHalf({ side, gradientAngle }: { side: BannerSide; gradientAngle: number }) {
  const primary = side.colors.primary ?? "#3a3f47";
  return (
    <div className="relative w-1/2 overflow-hidden" style={{ background: `linear-gradient(${gradientAngle}deg, ${primary}, ${primary}bb)` }}>
      {/* Textured backdrop layered on at partial opacity with normal
          (not mix-blend-mode) compositing - mix-blend-mode combined with
          a 3D-transformed ancestor (this sits inside FlipCard's
          preserve-3d flip) is a known cross-browser bug where the
          "hidden" backface can incorrectly stay visible. Plain opacity
          has no such interaction; the image is dark enough on its own
          to still read as darkening/texturing the panel underneath. */}
      <div
        className="absolute inset-0 opacity-60"
        style={{ backgroundImage: "url('/img/bkg.png')", backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" }}
      />
    </div>
  );
}

function BannerTeamColumn({ side }: { side: BannerSide }) {
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <TiltCard intensity={24} className="drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]">
        <TeamBadge short={side.short} display={side.display} colors={side.colors} size="2xl" pixels={121} />
      </TiltCard>
      <div className="flex flex-col items-center">
        <span className="font-stat text-[25.2px] font-bold uppercase tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
          {side.short}
        </span>
        <span className="text-xs text-white/75">{side.record ? formatRecord(side.record) : "—"}</span>
      </div>
    </div>
  );
}

// A broadcast-style "vs" matchup graphic in place of a plain logo/score row -
// each half is tinted with that team's own primary color (a dark vignette
// keeps the white text readable regardless of how light/dark either team's
// color happens to be), with "VS" standing in for a network bug in the
// middle. The actual final score already lives in the headline above this.
// The away team always renders on the left, home team on the right, same as
// a real broadcast graphic - not tied to which one is "my team." (The Team
// Stats section below uses the same away/home order, computed once in
// TeamSpotlight and passed down, so the two sections never disagree.)
function MatchupBanner({ awaySide, homeSide }: { awaySide: BannerSide; homeSide: BannerSide }) {
  return (
    <div className="relative -mx-6 mt-4 overflow-hidden border-t border-gray-700 shadow-[0_12px_20px_-6px_rgba(0,0,0,0.3)] sm:-mx-8">
      <div className="absolute inset-0 flex">
        <BannerHalf side={awaySide} gradientAngle={120} />
        <BannerHalf side={homeSide} gradientAngle={240} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/10 to-black/35" />

      <div className="relative flex items-center justify-between px-4 py-6 sm:px-8 sm:py-8">
        <BannerTeamColumn side={awaySide} />

        <span className="font-headline shrink-0 px-4 text-2xl font-bold text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] sm:text-3xl">
          VS
        </span>

        <BannerTeamColumn side={homeSide} />
      </div>
    </div>
  );
}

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

export function TeamSpotlight({ data }: { data: TeamSpotlightData }) {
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

  // Away team on the left, home team on the right, throughout this whole
  // card (the matchup banner and the Team Stats section below it) - not
  // tied to which one is "my team."
  const teamSide: BannerSide = { short: team.name.short, display: team.name.display, colors: team.colors, record: team.record };
  const oppSide: BannerSide = {
    short: game.opponent.short ?? "OPP",
    display: game.opponent.name ?? "Opponent",
    colors: game.opponent.colors,
    record: game.opponent.record,
  };
  const [awaySide, homeSide] = game.isHome ? [oppSide, teamSide] : [teamSide, oppSide];
  const [awayEfficiency, homeEfficiency] = game.isHome ? [game.opponentEfficiency, game.efficiency] : [game.efficiency, game.opponentEfficiency];

  return (
    <>
      <div className="p-6 sm:p-8 sm:pb-4">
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

        <MatchupBanner awaySide={awaySide} homeSide={homeSide} />

        <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-center text-xs text-muted">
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

      <div className="px-6 pb-6 pt-2 sm:px-8 sm:pb-8">
        {/* The header labels stay inset/centered to line up with the
            numbers below, but each StatRow's divider rule spans the full
            card width - the numbers sit toward the middle, the rules
            don't stop short. */}
        <div className="mx-auto mb-1 flex max-w-lg items-center justify-between">
          <span className="max-w-[8rem] truncate text-xs font-medium text-muted">{awaySide.short}</span>
          <h3 className="eyebrow text-[11px] text-muted">Team Stats</h3>
          <span className="max-w-[8rem] truncate text-xs font-medium text-muted">{homeSide.short}</span>
        </div>
        <StatRow label="Total Yards" us={String(awayEfficiency.totalYards ?? "—")} opp={String(homeEfficiency.totalYards ?? "—")} />
        <StatRow label="Total Passing" us={String(awayEfficiency.passingYards ?? "—")} opp={String(homeEfficiency.passingYards ?? "—")} />
        <StatRow label="Total Rushing" us={String(awayEfficiency.rushingYards ?? "—")} opp={String(homeEfficiency.rushingYards ?? "—")} />
        <StatRow label="Yards / Play" us={String(awayEfficiency.yardsPerPlayProxy ?? "—")} opp={String(homeEfficiency.yardsPerPlayProxy ?? "—")} />
        <StatRow
          label="Red Zone"
          us={`${awayEfficiency.redzoneTDs ?? 0}/${awayEfficiency.redzoneAttempts ?? 0}`}
          opp={`${homeEfficiency.redzoneTDs ?? 0}/${homeEfficiency.redzoneAttempts ?? 0}`}
        />
        <StatRow label="3rd Down" us={formatPct(awayEfficiency.thirdDownPct)} opp={formatPct(homeEfficiency.thirdDownPct)} />
        <StatRow label="Possession" us={formatPossession(awayEfficiency.possessionSeconds)} opp={formatPossession(homeEfficiency.possessionSeconds)} />
        <StatRow label="Sacks" us={String(awayEfficiency.sacksFor ?? 0)} opp={String(homeEfficiency.sacksFor ?? 0)} />
        <StatRow
          label="Turnovers"
          us={String(awayEfficiency.giveaways ?? 0)}
          opp={String(homeEfficiency.giveaways ?? 0)}
        />
        <StatRow label="Penalties" us={`${awayEfficiency.penalties ?? 0}-${awayEfficiency.penaltyYards ?? 0}`} opp={`${homeEfficiency.penalties ?? 0}-${homeEfficiency.penaltyYards ?? 0}`} />

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <TakeawayColumn title="The Good" items={game.threePointTakeaway.good} accent="var(--color-good)" />
          <TakeawayColumn title="The Bad" items={game.threePointTakeaway.bad} accent="var(--color-bad)" />
          <TakeawayColumn title="The Big Picture" items={game.threePointTakeaway.bigPicture} accent="var(--color-info)" />
        </div>
      </div>
    </>
  );
}
