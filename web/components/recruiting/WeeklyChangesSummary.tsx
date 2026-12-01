import type { RecruitingTarget, DroppedRecruit } from "@/lib/types";
import { STAGE_LABEL } from "@/lib/recruitingStages";
import { signingLikelihood, diffParts } from "@/lib/recruitingTrend";

function MoverRow({ target, rank, accent }: { target: RecruitingTarget; rank: number; accent: string }) {
  const parts = diffParts(target);
  const winPct = target.battleTracker.winProbability;
  const pct = winPct != null ? Math.round(winPct * 100) : null;

  return (
    <li className="flex items-center gap-3 py-2">
      <span className={`font-stat w-4 shrink-0 text-xs font-bold ${accent}`}>{rank}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-foreground">{target.name}</p>
        <p className="truncate text-[11px] text-muted">
          {target.position} · {STAGE_LABEL[target.stage]}
        </p>
      </div>
      <div className="w-24 shrink-0">
        <div className="h-1.5 overflow-hidden bg-border/60">
          <div className={`h-full ${accent === "text-emerald-500" ? "bg-emerald-500" : "bg-red-500"}`} style={{ width: `${Math.max(4, pct ?? 0)}%` }} />
        </div>
        <p className="mt-1 text-right text-[10px] text-muted">{parts.join(" · ") || "No change this week"}</p>
      </div>
      <p className="font-stat w-9 shrink-0 text-right text-xs font-bold">{pct != null ? `${pct}%` : "—"}</p>
    </li>
  );
}

function Panel({
  title,
  icon,
  accentBorder,
  accentText,
  entries,
}: {
  title: string;
  icon: string;
  accentBorder: string;
  accentText: string;
  entries: RecruitingTarget[];
}) {
  return (
    <div className={`border border-border/60 border-t-2 bg-surface-raised ${accentBorder}`}>
      <div className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
        <span className={`font-stat text-sm ${accentText}`}>{icon}</span>
        <p className={`text-sm font-semibold ${accentText}`}>{title}</p>
      </div>
      <div className="px-4 py-2">
        {entries.length === 0 ? (
          <p className="py-2 text-xs text-muted">Not enough active targets to rank.</p>
        ) : (
          <ul className="divide-y divide-border/40">
            {entries.map((t, i) => (
              <MoverRow key={t.recruitId} target={t} rank={i + 1} accent={accentText} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// Ranks every active target by signingLikelihood (overall interest standing
// blended with this week's movement - see recruitingTrend.ts) and takes the
// best/worst few RELATIVE to the rest of the board - not against an
// absolute 50% cutoff, since a real recruiting board's influence shares can
// legitimately sit entirely under 0.5 when 10+ schools are chasing the same
// recruit (see the note in recruitingTrend.ts). This is "where should I
// focus my hours" triage: your best bets vs. your longest shots, given
// where things stand right now plus which way they're moving.
export function WeeklyChangesSummary({ targets, droppedThisWeek }: { targets: RecruitingTarget[]; droppedThisWeek: DroppedRecruit[] }) {
  const ranked = [...targets].sort((a, b) => signingLikelihood(b) - signingLikelihood(a));
  const splitSize = Math.min(6, Math.floor(ranked.length / 2));
  const gainingGround = ranked.slice(0, splitSize);
  const losingGround = ranked.slice(ranked.length - splitSize).reverse();

  if (targets.length === 0 && droppedThisWeek.length === 0) {
    return <p className="text-sm text-muted">No active recruiting targets to track.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 @lg:grid-cols-2">
      <Panel title="More Likely to Sign" icon="▲" accentBorder="border-t-emerald-500" accentText="text-emerald-500" entries={gainingGround} />
      <Panel title="Less Likely to Sign" icon="▼" accentBorder="border-t-red-500" accentText="text-red-500" entries={losingGround} />
    </div>
  );
}
