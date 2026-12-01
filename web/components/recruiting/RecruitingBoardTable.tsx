"use client";

import { Fragment, useMemo, useState } from "react";
import type { RecruitingTarget, RecruitStage } from "@/lib/types";
import { formatProgramPoints } from "@/lib/format";
import { STAGE_LABEL, STAGE_ACCENT, STAGE_ORDER } from "@/lib/recruitingStages";
import { signingTrend, diffParts, type SigningTrend } from "@/lib/recruitingTrend";
import { IntelMeter } from "./IntelMeter";
import { DealbreakerNote } from "./DealbreakerNote";
import { GemIcon } from "./GemIcon";

function StageBadge({ stage }: { stage: RecruitStage }) {
  return (
    <span className="font-stat inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white" style={{ background: STAGE_ACCENT[stage] }}>
      {STAGE_LABEL[stage]}
    </span>
  );
}

const TREND_COLOR: Record<SigningTrend, string> = {
  up: "text-emerald-500",
  new: "text-emerald-500",
  down: "text-red-500",
  flat: "text-amber-500",
};

function DiffBadge({ target }: { target: RecruitingTarget }) {
  const parts = diffParts(target);
  if (parts.length === 0) return null;
  return <span className={`eyebrow text-[11px] ${TREND_COLOR[signingTrend(target)]}`}>{parts.join(" · ")}</span>;
}

function ExpandedRow({ target }: { target: RecruitingTarget }) {
  return (
    <tr className="border-b border-border/60 bg-surface-raised/60">
      <td colSpan={7} className="px-3 py-4">
        <div className="grid grid-cols-2 gap-4 text-[12px] @sm:grid-cols-4">
          <div>
            <p className="eyebrow text-[11px] text-muted">Hometown</p>
            <p className="font-semibold">
              {target.homeState ? `${target.homeTown ? `${target.homeTown}, ` : ""}${target.homeState}` : "—"}
            </p>
          </div>
          <div>
            <p className="eyebrow text-[11px] text-muted">Top Rival</p>
            <p className="truncate font-semibold">{target.battleTracker.topRival?.teamName ?? "None"}</p>
          </div>
          <div>
            <p className="eyebrow text-[11px] text-muted">Scouting Intel</p>
            <IntelMeter bits={target.unlockedIntelBits} />
          </div>
          <div className="col-span-2 @sm:col-span-2">
            <p className="eyebrow text-[11px] text-muted">Dealbreaker</p>
            <p><DealbreakerNote dealbreakerCheck={target.dealbreakerCheck} /></p>
          </div>
          <div>
            <p className="eyebrow text-[11px] text-muted">Since Last Week</p>
            <p><DiffBadge target={target} /></p>
          </div>
        </div>
      </td>
    </tr>
  );
}

const TREND_ROW_ACCENT: Record<SigningTrend, string> = {
  up: "border-l-emerald-500 bg-emerald-500/5",
  new: "border-l-emerald-500 bg-emerald-500/5",
  down: "border-l-red-500 bg-red-500/5",
  flat: "border-l-transparent",
};

const TREND_ARROW: Record<SigningTrend, string | null> = {
  up: "▲",
  new: "●",
  down: "▼",
  flat: null,
};

function TargetRow({ target, expanded, onToggle }: { target: RecruitingTarget; expanded: boolean; onToggle: () => void }) {
  const winPct = target.battleTracker.winProbability != null ? Math.round(target.battleTracker.winProbability * 100) : null;
  const trend = signingTrend(target);
  const arrow = TREND_ARROW[trend];

  return (
    <tr
      onClick={onToggle}
      title={trend === "up" ? "Trending toward signing this week" : trend === "down" ? "Losing ground this week" : trend === "new" ? "New on board this week" : undefined}
      className={`cursor-pointer border-b border-l-4 border-border/60 text-[12px] transition-colors hover:bg-surface-raised/60 ${TREND_ROW_ACCENT[trend]} ${expanded ? "bg-surface-raised/60" : ""}`}
    >
      <td className="px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="text-muted">{expanded ? "▾" : "▸"}</span>
          {arrow && <span className={TREND_COLOR[trend]}>{arrow}</span>}
          <span className="truncate font-semibold text-foreground">{target.name}</span>
          {target.isFavorite && <span className="text-amber-400">★</span>}
          <GemIcon revealedQuality={target.revealedQuality} />
        </div>
      </td>
      <td className="px-3 py-2 font-stat">{target.position}</td>
      <td className="px-3 py-2">
        <p className="font-stat text-amber-400">{target.stars ? "★".repeat(target.stars) : "Unrated"}</p>
        <p className="font-stat text-[11px] text-muted">
          Nat #{target.nationalRank ?? "—"} · Pos #{target.positionRank ?? "—"} · St #{target.stateRank ?? "—"}
        </p>
      </td>
      <td className="px-3 py-2">
        <StageBadge stage={target.stage} />
      </td>
      <td className="px-3 py-2 font-stat">{target.hoursSpentCurrent ?? 0}</td>
      <td className="px-3 py-2 font-stat">
        <span className="text-muted">{formatProgramPoints(target.nilExpectation)}</span>
        <span className="text-muted"> / </span>
        <span className="font-bold">{formatProgramPoints(target.currentNilOffer ?? 0)}</span>
      </td>
      <td className="px-3 py-2 font-stat font-bold">{winPct != null ? `${winPct}%` : "—"}</td>
    </tr>
  );
}

type SortKey = "urgency" | "name" | "position" | "rating" | "status" | "hours" | "winEstimate" | "nil";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "position", label: "Position" },
  { key: "rating", label: "Rating" },
  { key: "status", label: "Status" },
  { key: "hours", label: "Hours" },
  { key: "nil", label: "NIL" },
  { key: "winEstimate", label: "Win Estimate" },
];

function sortValue(t: RecruitingTarget, key: SortKey): number | string {
  switch (key) {
    case "urgency":
      return { high: 0, medium: 1, low: 2 }[t.battleTracker.urgency];
    case "name":
      return t.name.toLowerCase();
    case "position":
      return t.position.toLowerCase();
    case "rating":
      return t.stars ?? -1;
    case "status":
      return STAGE_ORDER[t.stage];
    case "hours":
      return t.hoursSpentCurrent ?? -1;
    case "winEstimate":
      return t.battleTracker.winProbability ?? -1;
    case "nil":
      return t.currentNilOffer ?? -1;
  }
}

export function RecruitingBoardTable({ targets }: { targets: RecruitingTarget[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("urgency");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...targets].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
  }, [targets, sortKey, sortDir]);

  if (targets.length === 0) {
    return <p className="text-sm text-muted">No active recruiting targets captured for this week.</p>;
  }

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      // Numeric columns read naturally biggest-first on first click; text columns A-Z.
      setSortDir(key === "name" || key === "position" ? "asc" : "desc");
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border/60">
            {COLUMNS.map((col) => {
              const active = col.key === sortKey;
              return (
                <th key={col.key} scope="col" className="px-3 pb-2">
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    title={col.key === "nil" ? "Expected NIL / current offer" : col.key === "hours" ? "Hours spent this recruiting period" : undefined}
                    className={`eyebrow cursor-pointer text-[10px] font-semibold uppercase tracking-wide transition-colors ${
                      active ? "text-foreground" : "text-muted hover:text-foreground"
                    }`}
                  >
                    {col.label}
                    {active ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((t) => (
            <Fragment key={t.recruitId}>
              <TargetRow
                target={t}
                expanded={expandedId === t.recruitId}
                onToggle={() => setExpandedId((id) => (id === t.recruitId ? null : t.recruitId))}
              />
              {expandedId === t.recruitId && <ExpandedRow target={t} />}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
