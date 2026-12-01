import type { RecruitCommit } from "@/lib/types";
import { formatProgramPoints } from "@/lib/format";
import { STAGE_LABEL, STAGE_ACCENT } from "@/lib/recruitingStages";
import { GemIcon } from "./GemIcon";

// Same commits list the OnE News team report uses (src/snapshot.js's
// resolveCommits, via team-report.json) - kept as the single source of
// truth on purpose, so this panel and the news page can never show a
// different set of "committed" recruits from each other.
export function CommittedPlayersPanel({ commits }: { commits: RecruitCommit[] }) {
  const sorted = [...commits].sort((a, b) => (b.committedWeekNumber ?? -1) - (a.committedWeekNumber ?? -1) || (b.stars ?? 0) - (a.stars ?? 0));

  if (sorted.length === 0) {
    return <p className="text-xs text-muted">No committed players yet this cycle.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @xl:grid-cols-3">
      {sorted.map((c) => (
        <div key={c.recruitId} className="border border-border/60 bg-surface-raised p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {c.name} <GemIcon revealedQuality={c.revealedQuality} />
              </p>
              <p className="text-[11px] text-muted">
                {c.position} · <span className="text-amber-400">{c.stars ? "★".repeat(c.stars) : "Unrated"}</span>
                {c.homeState ? ` · ${c.homeState}` : ""}
              </p>
            </div>
            <span
              className="font-stat shrink-0 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
              style={{ background: STAGE_ACCENT[c.stage] }}
            >
              {STAGE_LABEL[c.stage]}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
            <span>{c.committedWeekNumber != null ? `Committed Week ${c.committedWeekNumber}` : "Committed"}</span>
            <span className="font-stat font-bold text-foreground">{formatProgramPoints(c.currentNilOffer ?? 0)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
