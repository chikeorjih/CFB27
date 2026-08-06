import type { Top25Data } from "@/lib/types";
import { formatRecord } from "@/lib/format";
import { TeamBadge } from "./TeamBadge";

const POLL_LABEL: Record<Top25Data["poll"], string> = {
  cfp: "CFP Rankings",
  coaches: "Coaches Poll",
  media: "AP / Media Poll",
};

function MovementBadge({ movement }: { movement: number | null }) {
  if (!movement) {
    return <span className="font-stat w-8 text-center text-xs text-muted">—</span>;
  }
  const up = movement > 0;
  return (
    <span
      className="font-stat w-8 text-center text-xs font-semibold"
      style={{ color: up ? "var(--color-good)" : "var(--color-bad)" }}
    >
      {up ? "▲" : "▼"} {Math.abs(movement)}
    </span>
  );
}

export function Top25Board({ data, glow = false }: { data: Top25Data; glow?: boolean }) {
  return (
    <section className="border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 className="font-headline text-xl font-semibold">Top 25</h2>
        <span className="eyebrow text-[11px] text-muted">{POLL_LABEL[data.poll]}</span>
      </div>
      <ol>
        {data.teams.map((entry) => (
          <li
            key={entry.team.id}
            className="flex items-center gap-4 border-b border-border/60 px-6 py-3 last:border-0"
            style={entry.team.isUserTeam ? { background: `${entry.team.colors.primary ?? "#333"}14` } : undefined}
          >
            <span className="font-stat w-6 shrink-0 text-lg font-bold tabular-nums text-muted">{entry.rank}</span>
            <MovementBadge movement={entry.movement} />
            <TeamBadge short={entry.team.name.short} display={entry.team.name.display} colors={entry.team.colors} size="sm" glow={glow} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {entry.team.name.display}
                {entry.team.isUserTeam && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
              </p>
              <p className="truncate text-xs text-muted">{entry.team.conference ?? "Independent"}</p>
            </div>
            <span className="font-stat shrink-0 text-sm font-semibold tabular-nums text-muted">{formatRecord(entry.team.record)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
