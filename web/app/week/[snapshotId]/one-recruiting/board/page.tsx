import { getRecruitingBoard, getTeamReport } from "@/lib/data";
import { RecruitingBoardTable } from "@/components/recruiting/RecruitingBoardTable";
import { WeeklyChangesSummary } from "@/components/recruiting/WeeklyChangesSummary";
import { CommittedPlayersPanel } from "@/components/recruiting/CommittedPlayersPanel";
import { signingTrend } from "@/lib/recruitingTrend";

export default async function RecruitingBoardPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const [board, teamReport] = await Promise.all([getRecruitingBoard(snapshotId), getTeamReport(snapshotId)]);
  const commits = teamReport.recruiting.commits;
  const trendingUpCount = board.targets.filter((t) => signingTrend(t) === "up").length;
  const trendingDownCount = board.targets.filter((t) => signingTrend(t) === "down").length;
  const newCount = board.targets.filter((t) => signingTrend(t) === "new").length;

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-4 border-b border-border/60 pb-6 @sm:grid-cols-4">
        <div>
          <p className="eyebrow text-[10px] text-muted">Active Targets</p>
          <p className="font-stat text-2xl font-bold">{board.summary.totalTargets}</p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">Trending Up</p>
          <p className="font-stat text-2xl font-bold text-emerald-500">{trendingUpCount}</p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">Trending Down</p>
          <p className="font-stat text-2xl font-bold text-red-500">{trendingDownCount}</p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">New This Week</p>
          <p className="font-stat text-2xl font-bold">{newCount}</p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">Committed</p>
          <p className="font-stat text-2xl font-bold text-amber-400">{commits.length}</p>
        </div>
      </div>

      <div className="mb-6 border-b border-border/60 pb-6">
        <h3 className="font-headline mb-3 text-lg font-semibold">This Week&apos;s Movement</h3>
        <WeeklyChangesSummary targets={board.targets} droppedThisWeek={board.droppedThisWeek} />
      </div>

      <div className="mb-6 border-b border-border/60 pb-6">
        <h3 className="font-headline mb-3 text-lg font-semibold">Committed Players</h3>
        <CommittedPlayersPanel commits={commits} />
      </div>

      {board.droppedThisWeek.length > 0 && (
        <div className="mb-6 border border-border/60 bg-surface-raised p-4">
          <p className="eyebrow mb-2 text-[10px] text-muted">No Longer On Your Board</p>
          <ul className="space-y-1 text-[13px] text-muted">
            {board.droppedThisWeek.map((d) => (
              <li key={d.recruitId}>
                {d.name ?? "Unknown recruit"} — was {d.lastKnownStage ?? "on the board"}
              </li>
            ))}
          </ul>
        </div>
      )}

      <RecruitingBoardTable targets={board.targets} />
    </div>
  );
}
