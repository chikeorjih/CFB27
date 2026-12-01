import { getRecruitingRosterPlan } from "@/lib/data";
import { ClassBalanceChart } from "@/components/recruiting/ClassBalanceChart";
import { DepthChartGapTable } from "@/components/recruiting/DepthChartGapTable";

export default async function RecruitingRosterPlanPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const rosterPlan = await getRecruitingRosterPlan(snapshotId);
  const gapCount = rosterPlan.depthChartGaps.filter((g) => g.gapWarning).length;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 border-b border-border/60 pb-6 @sm:grid-cols-4">
        <div>
          <p className="eyebrow text-[10px] text-muted">Scholarships</p>
          <p className="font-stat text-2xl font-bold">
            {rosterPlan.activeScholarships}/{rosterPlan.scholarshipLimit}
          </p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">Open Spots</p>
          <p className="font-stat text-2xl font-bold">{rosterPlan.scholarshipsRemaining}</p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">Graduating Seniors</p>
          <p className="font-stat text-2xl font-bold">{rosterPlan.graduatingSeniors.length}</p>
        </div>
        <div>
          <p className="eyebrow text-[10px] text-muted">Position Gaps</p>
          <p className="font-stat text-2xl font-bold">{gapCount}</p>
        </div>
      </div>

      <section>
        <h3 className="font-headline mb-3 text-lg font-semibold">Class Balance</h3>
        <ClassBalanceChart byYear={rosterPlan.byYear} />
      </section>

      <section className="border-t border-border/60 pt-6">
        <h3 className="font-headline mb-3 text-lg font-semibold">Depth Chart Gap Forecast</h3>
        <DepthChartGapTable gaps={rosterPlan.depthChartGaps} />
      </section>

      <section className="border-t border-border/60 pt-6">
        <h3 className="font-headline mb-3 text-lg font-semibold">Graduating Seniors</h3>
        {rosterPlan.graduatingSeniors.length === 0 ? (
          <p className="text-sm text-muted">No seniors on this roster.</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs @sm:grid-cols-3">
            {rosterPlan.graduatingSeniors.map((s) => (
              <div key={s.name} className="flex justify-between border-b border-border/30 py-1">
                <span>
                  {s.name} <span className="text-muted">({s.position})</span>
                </span>
                <span className="font-stat text-muted">{s.overallRating ?? "—"}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
