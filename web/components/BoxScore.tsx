import type {
  DefenseLine,
  PassingLine,
  PlayerSpotlightData,
  ReceivingLine,
  RushingLine,
  TeamSpotlightData,
  TurnoverLine,
} from "@/lib/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Th({ children, align = "center" }: { children: React.ReactNode; align?: "left" | "center" }) {
  return (
    <th className={`px-2 py-1.5 font-stat text-[10px] uppercase tracking-wide text-muted ${align === "left" ? "text-left" : "text-center"}`}>
      {children}
    </th>
  );
}

function Td({ children, align = "center" }: { children: React.ReactNode; align?: "left" | "center" }) {
  return <td className={`px-2 py-1.5 font-stat tabular-nums ${align === "left" ? "text-left" : "text-center"}`}>{children}</td>;
}

function PlayerCell({ name, position }: { name: string; position: string }) {
  return (
    <Td align="left">
      <span className="font-sans font-semibold">{name}</span> <span className="font-sans text-muted">{position}</span>
    </Td>
  );
}

function CategoryTable<T extends { playerId: number; name: string; position: string }>({
  title,
  rows,
  columns,
}: {
  title: string;
  rows: T[];
  columns: { label: string; cell: (row: T) => React.ReactNode }[];
}) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-hidden border border-border">
      <div className="border-b border-border bg-surface-raised px-2 py-1.5">
        <p className="eyebrow text-[10px] text-muted">{title}</p>
      </div>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-border/60">
            <Th align="left">Player</Th>
            {columns.map((c) => (
              <Th key={c.label}>{c.label}</Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.playerId} className="border-b border-border/40 last:border-0">
              <PlayerCell name={row.name} position={row.position} />
              {columns.map((c) => (
                <Td key={c.label}>{c.cell(row)}</Td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The back face of the Team Spotlight flip card - a traditional
// quarter-by-quarter box score plus a per-category player-stat breakdown
// for the franchise team (the parser only resolves roster/game-log data for
// that team, not the opponent's, so this stays scoped to "our" players).
// Always opaque (not the frosted/faded treatment the front takes over a
// hero photo) since dense tabular data needs full contrast regardless of
// what's behind the card.
export function BoxScore({ data, playerSpotlight }: { data: TeamSpotlightData; playerSpotlight: PlayerSpotlightData }) {
  const { team, game } = data;

  if (!game) {
    return (
      <section className="flex h-full items-center justify-center bg-surface p-8 text-center">
        <p className="text-muted">No box score available yet this season.</p>
      </section>
    );
  }

  const oppShort = game.opponent.name?.slice(0, 4) ?? "OPP";
  const box = playerSpotlight.boxScore;

  return (
    <section className="flex h-full flex-col overflow-y-auto bg-surface p-6 sm:p-8">
      <span className="eyebrow text-[11px] text-muted">Box Score · Week {(data.week ?? 0) + 1}</span>
      <h2 className="font-headline mt-1 text-2xl font-semibold leading-tight">
        {team.name.display} {game.isHome ? "vs" : "@"} {game.opponent.name}
      </h2>
      <p className="mt-1 text-xs text-muted">
        {MONTHS[(game.date.month ?? 1) - 1] ?? ""} {game.date.day}
        {game.attendance ? ` · ${game.attendance.toLocaleString()} attendance` : ""}
      </p>

      <div className="mt-6 overflow-hidden border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-raised">
              <th className="px-3 py-2 text-left font-stat text-[11px] uppercase tracking-wide text-muted">Team</th>
              {game.quarterFlow.map((q) => (
                <th key={q.quarter} className="px-3 py-2 text-center font-stat text-[11px] uppercase tracking-wide text-muted">
                  {q.quarter}
                </th>
              ))}
              <th className="px-3 py-2 text-center font-stat text-[11px] uppercase tracking-wide text-muted">Final</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border/60">
              <td className="max-w-[6rem] truncate px-3 py-2 text-sm font-medium">{team.name.short}</td>
              {game.quarterFlow.map((q) => (
                <td key={q.quarter} className="px-3 py-2 text-center font-stat tabular-nums">
                  {q.usPoints}
                </td>
              ))}
              <td className="px-3 py-2 text-center font-stat font-bold tabular-nums">{game.score.us}</td>
            </tr>
            <tr>
              <td className="max-w-[6rem] truncate px-3 py-2 text-sm font-medium">{oppShort}</td>
              {game.quarterFlow.map((q) => (
                <td key={q.quarter} className="px-3 py-2 text-center font-stat tabular-nums">
                  {q.oppPoints}
                </td>
              ))}
              <td className="px-3 py-2 text-center font-stat font-bold tabular-nums">{game.score.opponent}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {box && (
        <div className="mt-6 space-y-4">
          <p className="eyebrow text-[11px] text-muted">{team.name.short} Player Stats</p>

          <CategoryTable<PassingLine>
            title="Passing"
            rows={box.passing}
            columns={[
              { label: "C/ATT", cell: (r) => `${r.comp}/${r.att}` },
              { label: "Comp%", cell: (r) => (r.att > 0 ? `${Math.round((r.comp / r.att) * 100)}%` : "—") },
              { label: "Yds", cell: (r) => r.yards },
              { label: "Avg", cell: (r) => (r.att > 0 ? (r.yards / r.att).toFixed(1) : "—") },
              { label: "TD", cell: (r) => r.tds },
              { label: "INT", cell: (r) => r.ints },
            ]}
          />
          <CategoryTable<RushingLine>
            title="Rushing"
            rows={box.rushing}
            columns={[
              { label: "Car", cell: (r) => r.carries },
              { label: "Yds", cell: (r) => r.yards },
              { label: "Avg", cell: (r) => (r.carries > 0 ? (r.yards / r.carries).toFixed(1) : "—") },
              { label: "TD", cell: (r) => r.tds },
            ]}
          />
          <CategoryTable<ReceivingLine>
            title="Receiving"
            rows={box.receiving}
            columns={[
              { label: "Rec", cell: (r) => r.catches },
              { label: "Yds", cell: (r) => r.yards },
              { label: "Avg", cell: (r) => (r.catches > 0 ? (r.yards / r.catches).toFixed(1) : "—") },
              { label: "TD", cell: (r) => r.tds },
            ]}
          />
          <CategoryTable<TurnoverLine>
            title="Turnovers"
            rows={box.turnovers}
            columns={[
              { label: "INT", cell: (r) => r.ints },
              { label: "INT Yds", cell: (r) => r.intYards },
              { label: "FR", cell: (r) => r.fumbleRec },
            ]}
          />
          <CategoryTable<DefenseLine>
            title="Defense"
            rows={box.defense}
            columns={[
              { label: "Tkl", cell: (r) => r.tackles },
              { label: "TFL", cell: (r) => r.tfl },
              { label: "Sack", cell: (r) => r.sacks },
            ]}
          />
        </div>
      )}
    </section>
  );
}
