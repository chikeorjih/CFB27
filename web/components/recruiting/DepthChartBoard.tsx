"use client";

import { useMemo, useState } from "react";
import type { DepthChartGroup, DepthChartPosition } from "@/lib/types";
import { DepthChartCard } from "./DepthChartCard";

type FormationEntry = { position: string; col: number; row: number };

// Lays the Offense group out like a real formation (skill positions flanking
// the offensive line, backfield stacked underneath) instead of the generic
// auto-wrapping grid the other groups use. Column/row numbers are a 7-wide
// grid: WR - LT - LG - C - RG - RT - TE on the line, QB under center, HB
// under QB, FB alongside HB.
//
// This app only captures one WR bucket (no separate slot/gadget-receiver
// split - see depthChart.js's header comment on why: that scheme-role data
// isn't captured), so WR appears once rather than the 2-3 times a real
// formation diagram would show it. TE fills the other flank as the closest
// real receiving position this data actually has.
const OFFENSE_FORMATION: FormationEntry[] = [
  { position: "WR", col: 1, row: 1 },
  { position: "LT", col: 2, row: 1 },
  { position: "LG", col: 3, row: 1 },
  { position: "C", col: 4, row: 1 },
  { position: "RG", col: 5, row: 1 },
  { position: "RT", col: 6, row: 1 },
  { position: "TE", col: 7, row: 1 },
  { position: "QB", col: 4, row: 2 },
  { position: "HB", col: 4, row: 3 },
  { position: "FB", col: 5, row: 3 },
];

// Secondary up top, linebackers behind them, line at the back - the mirror
// image of the Offense grid above (backfield/skill players nearest the top
// of the page on both, line play at the bottom of its own group). This app
// only captures one CB group and one DT group (no separate left/right
// split for either - see depthChart.js's header comment), so both CB slots
// and both DT/"T" slots below intentionally render the same card twice
// rather than fabricating a left/right distinction the data doesn't have.
const DEFENSE_FORMATION: FormationEntry[] = [
  { position: "CB", col: 1, row: 1 },
  { position: "FS", col: 3, row: 1 },
  { position: "SS", col: 5, row: 1 },
  { position: "CB", col: 7, row: 1 },
  { position: "LOLB", col: 2, row: 2 },
  { position: "MLB", col: 4, row: 2 },
  { position: "ROLB", col: 6, row: 2 },
  { position: "LE", col: 2, row: 3 },
  { position: "DT", col: 3, row: 3 },
  { position: "DT", col: 4, row: 3 },
  { position: "RE", col: 5, row: 3 },
];

function FormationGrid({
  positions,
  layout,
  graduationMode,
}: {
  positions: DepthChartPosition[];
  layout: FormationEntry[];
  graduationMode: boolean;
}) {
  const byPosition = new Map(positions.map((p) => [p.position, p]));

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(7, minmax(130px, 1fr))" }}>
        {layout.map((slot) => {
          const pos = byPosition.get(slot.position);
          if (!pos) return null;
          return (
            <div key={`${slot.position}-${slot.col}-${slot.row}`} style={{ gridColumn: slot.col, gridRow: slot.row }}>
              <DepthChartCard entry={pos} graduationMode={graduationMode} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DepthChartBoard({ groups }: { groups: DepthChartGroup[] }) {
  const [graduationMode, setGraduationMode] = useState(false);

  const visibleGroups = useMemo(() => {
    if (!graduationMode) return groups;
    return groups.map((g) => ({
      ...g,
      positions: g.positions.map((pos) => ({
        ...pos,
        players: pos.players.filter((p) => p.schoolYear !== "Senior"),
      })),
    }));
  }, [groups, graduationMode]);

  const gradsLeaving = useMemo(
    () => groups.reduce((sum, g) => sum + g.positions.reduce((s, p) => s + p.players.filter((pl) => pl.schoolYear === "Senior").length, 0), 0),
    [groups]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <h3 className="font-headline text-lg font-semibold">Depth Chart</h3>
          <p className="text-xs text-muted">Ranked by overall rating within each position — the highest-rated healthy player is treated as the starter.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGraduationMode(false)}
            className={`cursor-pointer px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
              !graduationMode ? "bg-foreground text-background" : "bg-surface-raised text-muted hover:text-foreground"
            }`}
          >
            Current Roster
          </button>
          <button
            type="button"
            onClick={() => setGraduationMode(true)}
            className={`cursor-pointer px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
              graduationMode ? "bg-foreground text-background" : "bg-surface-raised text-muted hover:text-foreground"
            }`}
          >
            After Seniors Leave ({gradsLeaving})
          </button>
        </div>
      </div>

      {visibleGroups.map((group) => {
        const layout = group.label === "Offense" ? OFFENSE_FORMATION : group.label === "Defense" ? DEFENSE_FORMATION : null;
        return layout ? (
          <section key={group.label} className="field-texture border border-border/60 p-4 @lg:p-6">
            <h4 className="eyebrow mb-3 text-[11px] font-semibold text-muted">{group.label}</h4>
            <FormationGrid positions={group.positions} layout={layout} graduationMode={graduationMode} />
          </section>
        ) : (
          <section key={group.label}>
            <h4 className="eyebrow mb-3 text-[11px] font-semibold text-muted">{group.label}</h4>
            <div className="grid grid-cols-2 gap-3 @md:grid-cols-3 @xl:grid-cols-5">
              {group.positions.map((pos) => (
                <DepthChartCard key={pos.position} entry={pos} graduationMode={graduationMode} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
