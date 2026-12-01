"use client";

import { Fragment, useMemo, useState } from "react";
import type { Prospect, RecruitStage } from "@/lib/types";
import { formatProgramPoints } from "@/lib/format";
import { STAGE_LABEL, STAGE_ACCENT, STAGE_ORDER } from "@/lib/recruitingStages";
import { IntelMeter } from "./IntelMeter";
import { DealbreakerNote } from "./DealbreakerNote";
import { GemIcon } from "./GemIcon";
import { IS_DEMO } from "@/lib/demo";

const CLASS_LABEL: Record<string, string> = {
  HighSchool: "HS",
  JuniorCollege_Sophomore: "JUCO So",
  JuniorCollege_Junior: "JUCO Jr",
  JuniorCollege_Senior: "JUCO Sr",
};

const PAGE_SIZE = 100;

// "SouthFlorida" -> "South Florida", "MetroAtlanta" -> "Metro Atlanta" - the
// real HomePipeline codes are PascalCase compound region names. Only used
// as a tooltip now (see the Pipeline column) - the cell itself shows the
// user's own pipeline rank, not the raw region name.
function pipelineLabel(code: string | null): string {
  if (!code) return "No home pipeline data";
  return code.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function StageBadge({ stage }: { stage: RecruitStage }) {
  return (
    <span
      className="font-stat inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
      style={{ background: STAGE_ACCENT[stage] }}
    >
      {STAGE_LABEL[stage]}
    </span>
  );
}

type SortKey = "rank" | "name" | "position" | "rating" | "status" | "interest" | "pipeline" | "nil";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "rank", label: "Nat. Rank" },
  { key: "name", label: "Name" },
  { key: "position", label: "Position" },
  { key: "rating", label: "Rating" },
  { key: "status", label: "Status" },
  { key: "interest", label: "Interest" },
  { key: "nil", label: "Expected NIL" },
];

function SchoolInterestSection({ target }: { target: Prospect }) {
  return (
    <div>
      <p className="eyebrow mb-2 text-[10px] text-muted">School Interest</p>
      {target.rivalSchools.length === 0 ? (
        <p className="text-[12px] text-muted">No schools are currently showing interest in {target.name}.</p>
      ) : (
        <div className="space-y-1">
          {target.rivalSchools.map((r, i) => {
            const maxInfluence = target.rivalSchools[0].influence || 1;
            const pct = Math.max(4, Math.round((r.influence / maxInfluence) * 100));
            return (
              <div key={r.teamId} className="flex items-center gap-2 text-[12px]">
                <span className="w-5 shrink-0 font-stat text-muted">#{i + 1}</span>
                <span className={`w-32 shrink-0 truncate ${r.isUserTeam ? "font-bold text-amber-400" : "text-foreground"}`}>
                  {r.teamName ?? "Unknown School"}
                  {r.isUserTeam ? " (You)" : ""}
                </span>
                <div className="h-2 flex-1 overflow-hidden bg-border/60">
                  <div className={`h-full ${r.isUserTeam ? "bg-amber-400" : "bg-foreground/60"}`} style={{ width: `${pct}%` }} />
                </div>
                <span className="font-stat w-10 shrink-0 text-right text-muted">{r.influence}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Deliberately does NOT show archetype/attributes/mentals/dev trait - the
// save always holds the true value for those regardless of real in-game
// scouting progress (confirmed: OverallRating/TraitDevelopment read exact
// even on a barely-scouted recruit), so there's no reliable signal here for
// "has the game actually shown this to the user yet." Showing them would be
// exposing hidden info, not respecting it - see the fog-of-war note on
// resolveRecruitingBoard() in snapshot.js. This shows only what IS real,
// safe, and (for the intel meter) genuinely scouting-progress-gated.
function ScoutingReportSection({ target }: { target: Prospect }) {
  return (
    <div>
      <p className="eyebrow mb-2 text-[10px] text-muted">Scouting Report</p>
      <div className="space-y-3 text-[12px]">
        <div>
          <p className="mb-1 text-[10px] text-muted">Scouting progress</p>
          {target.unlockedIntelBits != null ? (
            <IntelMeter bits={target.unlockedIntelBits} />
          ) : (
            <p className="text-muted">Not on your board - no scouting invested yet.</p>
          )}
        </div>
        <DealbreakerNote dealbreakerCheck={target.dealbreakerCheck} />
        <p className="text-muted">{target.idealPitch && target.idealPitch !== "Invalid" ? `Responds best to: ${target.idealPitch}` : "No known pitch preference."}</p>
      </div>
    </div>
  );
}

function ProspectDetailRow({ target }: { target: Prospect }) {
  return (
    <tr className="border-b border-border/60 bg-surface-raised/60">
      <td colSpan={11} className="px-3 py-4">
        <div className="grid grid-cols-1 gap-6 @lg:grid-cols-2">
          <SchoolInterestSection target={target} />
          <ScoutingReportSection target={target} />
        </div>
      </td>
    </tr>
  );
}

function sortValue(p: Prospect, key: SortKey): number | string {
  switch (key) {
    case "rank":
      return p.nationalRank ?? Infinity;
    case "name":
      return p.name.toLowerCase();
    case "position":
      return p.position.toLowerCase();
    case "rating":
      return p.stars ?? -1;
    case "status":
      return STAGE_ORDER[p.stage];
    case "interest":
      return p.userInterestRank ?? Infinity;
    case "pipeline":
      return p.pipelineRank ?? Infinity;
    case "nil":
      return p.nilExpectation ?? -1;
  }
}

export function ProspectsBoard({ dynastyId, initialProspects }: { dynastyId: string; initialProspects: Prospect[] }) {
  const [prospects, setProspects] = useState(initialProspects);
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState("all");
  const [onlyFocused, setOnlyFocused] = useState(false);
  const [hideOnBoard, setHideOnBoard] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [pending, setPending] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const positions = useMemo(() => [...new Set(prospects.map((p) => p.position))].sort(), [prospects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = prospects.filter((p) => {
      if (position !== "all" && p.position !== position) return false;
      if (onlyFocused && !p.isFocused) return false;
      if (hideOnBoard && p.isOnBoard) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.homeState ?? "").toLowerCase().includes(q)) return false;
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
    return list;
  }, [prospects, search, position, onlyFocused, hideOnBoard, sortKey, sortDir]);

  const visible = filtered.slice(0, visibleCount);

  function handleSort(key: SortKey) {
    setVisibleCount(PAGE_SIZE);
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" || key === "position" ? "asc" : "asc");
    }
  }

  async function toggleFocus(recruitId: number) {
    setProspects((prev) => prev.map((p) => (p.recruitId === recruitId ? { ...p, isFocused: !p.isFocused } : p)));
    // Static demo: no server to persist to, so focus marks are session-only.
    if (IS_DEMO) return;
    setPending(recruitId);
    try {
      await fetch("/api/prospects/focus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dynastyId, recruitId }),
      });
    } catch {
      // Revert on failure - the request never persisted.
      setProspects((prev) => prev.map((p) => (p.recruitId === recruitId ? { ...p, isFocused: !p.isFocused } : p)));
    } finally {
      setPending(null);
    }
  }

  const focusedCount = prospects.filter((p) => p.isFocused).length;

  return (
    <div className="space-y-4">
      <div className="border-b border-border/60 pb-4">
        <h3 className="font-headline text-lg font-semibold">Prospects</h3>
        <p className="text-xs text-muted">
          Every prospect in the national class — not just your active board. Star the ones you want to prioritize when you get back into the game
          {focusedCount > 0 ? ` (${focusedCount} marked)` : ""}.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search name or state..."
          className="border border-border/60 bg-surface-raised px-2 py-1.5 text-xs text-foreground placeholder:text-muted focus:outline-none"
        />
        <select
          value={position}
          onChange={(e) => {
            setPosition(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          className="border border-border/60 bg-surface-raised px-2 py-1.5 text-xs text-foreground focus:outline-none"
        >
          <option value="all">All Positions</option>
          {positions.map((pos) => (
            <option key={pos} value={pos}>
              {pos}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setOnlyFocused((v) => !v);
            setVisibleCount(PAGE_SIZE);
          }}
          className={`cursor-pointer px-2 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
            onlyFocused ? "bg-amber-400 text-background" : "bg-surface-raised text-muted hover:text-foreground"
          }`}
        >
          ★ Focused Only
        </button>
        <button
          type="button"
          onClick={() => {
            setHideOnBoard((v) => !v);
            setVisibleCount(PAGE_SIZE);
          }}
          className={`cursor-pointer px-2 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
            hideOnBoard ? "bg-foreground text-background" : "bg-surface-raised text-muted hover:text-foreground"
          }`}
        >
          Hide On Board
        </button>
        <span className="ml-auto text-[10px] text-muted">
          {filtered.length} prospect{filtered.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border/60">
              <th scope="col" className="w-8 px-3 pb-2" />
              {COLUMNS.map((col) => {
                const active = col.key === sortKey;
                return (
                  <th key={col.key} scope="col" className="px-3 pb-2">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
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
              <th scope="col" className="px-3 pb-2">
                <span className="eyebrow text-[10px] font-semibold uppercase tracking-wide text-muted">Class</span>
              </th>
              <th scope="col" className="px-3 pb-2">
                <button
                  type="button"
                  onClick={() => handleSort("pipeline")}
                  className={`eyebrow cursor-pointer text-[10px] font-semibold uppercase tracking-wide transition-colors ${
                    sortKey === "pipeline" ? "text-foreground" : "text-muted hover:text-foreground"
                  }`}
                >
                  Pipeline
                  {sortKey === "pipeline" ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                </button>
              </th>
              <th scope="col" className="px-3 pb-2">
                <span className="eyebrow text-[10px] font-semibold uppercase tracking-wide text-muted">On Board</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const expanded = expandedId === p.recruitId;
              return (
                <Fragment key={p.recruitId}>
                  <tr
                    onClick={() => setExpandedId((id) => (id === p.recruitId ? null : p.recruitId))}
                    className={`cursor-pointer border-b border-border/40 text-[12px] transition-colors hover:bg-surface-raised/60 ${
                      p.isFocused ? "bg-amber-400/5" : ""
                    } ${expanded ? "bg-surface-raised/60" : ""}`}
                  >
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        disabled={pending === p.recruitId}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFocus(p.recruitId);
                        }}
                        title={p.isFocused ? "Remove from focus list" : "Mark as a focus for next time"}
                        className={`cursor-pointer text-base leading-none transition-colors ${p.isFocused ? "text-amber-400" : "text-muted/40 hover:text-amber-400"}`}
                      >
                        ★
                      </button>
                    </td>
                    <td className="px-3 py-2 font-stat text-muted">{p.nationalRank ?? "—"}</td>
                    <td className="px-3 py-2 font-semibold text-foreground">
                      <span className="mr-1 text-muted">{expanded ? "▾" : "▸"}</span>
                      {p.name} <GemIcon revealedQuality={p.revealedQuality} />
                    </td>
                    <td className="px-3 py-2 font-stat">{p.position}</td>
                    <td className="px-3 py-2 font-stat text-amber-400">{p.stars ? "★".repeat(p.stars) : "Unrated"}</td>
                    <td className="px-3 py-2">
                      <StageBadge stage={p.stage} />
                    </td>
                    <td className="px-3 py-2 font-stat" title={p.userInterestRank != null ? "Where your school ranks among schools recruiting them" : "Your school isn't recruiting this prospect"}>
                      {p.userInterestRank != null ? (
                        <span className={p.userInterestRank === 1 ? "font-bold text-emerald-500" : "text-foreground"}>#{p.userInterestRank}</span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-stat text-muted" title={p.nilExpectation != null ? undefined : "Not on your board yet - no real NIL expectation captured"}>
                      {p.nilExpectation != null ? formatProgramPoints(p.nilExpectation) : "—"}
                    </td>
                    <td className="px-3 py-2 text-muted">{p.class ? CLASS_LABEL[p.class] ?? p.class : "—"}</td>
                    <td className="px-3 py-2 font-stat" title={pipelineLabel(p.homePipeline)}>
                      {p.pipelineRank != null ? (
                        <span className="font-bold text-emerald-500">#{p.pipelineRank}</span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{p.isOnBoard ? <span className="text-emerald-500">Yes</span> : <span className="text-muted">—</span>}</td>
                  </tr>
                  {expanded && <ProspectDetailRow target={p} />}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {visibleCount < filtered.length && (
        <div className="flex justify-center pb-4">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="cursor-pointer border border-border/60 bg-surface-raised px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted hover:text-foreground"
          >
            Load {Math.min(PAGE_SIZE, filtered.length - visibleCount)} more ({filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
