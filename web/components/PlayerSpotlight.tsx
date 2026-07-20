import type { PlayerSpotlightData, PlayerStatLine } from "@/lib/types";
import { headlineStatLine, POSITION_LABEL } from "@/lib/format";

function RatingBadge({ rating }: { rating: number | null }) {
  if (rating == null) return null;
  const color = rating >= 90 ? "var(--color-good)" : rating >= 70 ? "var(--color-info)" : "var(--color-muted)";
  return (
    <div
      className="flex h-14 w-14 shrink-0 flex-col items-center justify-center font-stat"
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

// `compact` drops the standalone card chrome (border/background/generous
// padding + viewport-driven sm: sizing) for embedding inside a narrow
// sidebar column, where those assumptions don't hold - e.g. the Beat
// Report's recruiting/next-game rail.
export function PlayerSpotlight({ data, compact = false }: { data: PlayerSpotlightData; compact?: boolean }) {
  if (!data.spotlight) {
    if (compact) {
      return <p className="mt-2 text-xs text-muted">{data.note ?? "No standout performance to show yet."}</p>;
    }
    return (
      <section className="border border-border bg-surface p-8 text-center">
        <p className="eyebrow text-muted">Player Spotlight</p>
        <p className="mt-2 text-muted">{data.note ?? "No standout performance to show yet."}</p>
      </section>
    );
  }

  const { spotlight, alsoNotable } = data;

  const body = (
    <>
      <span className={compact ? "eyebrow text-[10px] text-muted" : "eyebrow text-[11px] text-muted"}>
        Player Spotlight · Week {(data.week ?? 0) + 1}
      </span>

      <div className={compact ? "mt-3 flex items-start gap-3" : "mt-4 flex items-start gap-4"}>
        <RatingBadge rating={spotlight.gameRating} />
        <div className="min-w-0">
          <h2 className={compact ? "font-headline text-lg font-semibold leading-tight" : "font-headline text-2xl font-semibold leading-tight sm:text-3xl"}>
            {spotlight.name}
          </h2>
          <p className="mt-0.5 text-xs text-muted">{POSITION_LABEL[spotlight.position] ?? spotlight.position}</p>
        </div>
      </div>

      <p className={compact ? "font-stat mt-3 text-base font-semibold text-foreground/95" : "font-stat mt-4 text-xl font-semibold text-foreground/95 sm:text-2xl"}>
        {headlineStatLine(spotlight)}
      </p>

      {alsoNotable.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <h3 className="eyebrow mb-1 text-[10px] text-muted">Also Notable</h3>
          {alsoNotable.map((p) => (
            <NotableRow key={p.playerId} player={p} />
          ))}
        </div>
      )}
    </>
  );

  if (compact) return <div>{body}</div>;

  return (
    <section className="overflow-hidden border border-border bg-surface">
      <div className="p-6 sm:p-8">{body}</div>
    </section>
  );
}
