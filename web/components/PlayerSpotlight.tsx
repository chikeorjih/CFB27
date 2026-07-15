import type { PlayerSpotlightData, PlayerStatLine } from "@/lib/types";
import { headlineStatLine, POSITION_LABEL } from "@/lib/format";

function RatingBadge({ rating }: { rating: number | null }) {
  if (rating == null) return null;
  const color = rating >= 90 ? "var(--color-good)" : rating >= 70 ? "var(--color-info)" : "var(--color-muted)";
  return (
    <div
      className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg font-stat"
      style={{ background: `${color}1a`, border: `1.5px solid ${color}` }}
    >
      <span className="text-xl font-bold leading-none" style={{ color }}>
        {rating}
      </span>
      <span className="text-[9px] uppercase tracking-wide text-muted">grade</span>
    </div>
  );
}

function NotableRow({ player }: { player: PlayerStatLine }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 py-3 last:border-0">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{player.name}</p>
        <p className="truncate text-xs text-muted">{player.position} · {headlineStatLine(player)}</p>
      </div>
      <RatingBadge rating={player.gameRating} />
    </div>
  );
}

export function PlayerSpotlight({ data }: { data: PlayerSpotlightData }) {
  if (!data.spotlight) {
    return (
      <section className="rounded-xl border border-border bg-surface p-8 text-center">
        <p className="eyebrow text-muted">Player Spotlight</p>
        <p className="mt-2 text-muted">{data.note ?? "No standout performance to show yet."}</p>
      </section>
    );
  }

  const { spotlight, alsoNotable } = data;

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="p-6 sm:p-8">
        <span className="eyebrow text-[11px] text-muted">Player Spotlight · Week {(data.week ?? 0) + 1}</span>

        <div className="mt-4 flex items-start gap-4">
          <RatingBadge rating={spotlight.gameRating} />
          <div className="min-w-0">
            <h2 className="font-headline text-2xl font-semibold leading-tight sm:text-3xl">{spotlight.name}</h2>
            <p className="mt-0.5 text-sm text-muted">{POSITION_LABEL[spotlight.position] ?? spotlight.position}</p>
          </div>
        </div>

        <p className="font-stat mt-4 text-xl font-semibold text-foreground/95 sm:text-2xl">{headlineStatLine(spotlight)}</p>

        {alsoNotable.length > 0 && (
          <div className="mt-6 border-t border-border pt-4">
            <h3 className="eyebrow mb-1 text-[11px] text-muted">Also Notable</h3>
            {alsoNotable.map((p) => (
              <NotableRow key={p.playerId} player={p} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
