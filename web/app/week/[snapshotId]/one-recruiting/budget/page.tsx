import { getRecruitingBudget } from "@/lib/data";
import { NilCashFlowPanel } from "@/components/recruiting/NilCashFlowPanel";
import { HoursRoiTable } from "@/components/recruiting/HoursRoiTable";
import { OverpayProjectorCard } from "@/components/recruiting/OverpayProjectorCard";

export default async function RecruitingBudgetPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const budget = await getRecruitingBudget(snapshotId);

  return (
    <div className="space-y-8">
      <section>
        <h3 className="font-headline mb-3 text-lg font-semibold">NIL Cash Flow</h3>
        <NilCashFlowPanel nilCashFlow={budget.nilCashFlow} programPoints={budget.programPoints} />
      </section>

      <section className="border-t border-border/60 pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-headline text-lg font-semibold">Hours ROI Ranker</h3>
          {budget.lostCauseCount > 0 && <span className="eyebrow text-[10px] text-red-500">{budget.lostCauseCount} possible lost cause(s)</span>}
        </div>
        <HoursRoiTable entries={budget.hoursRoi} />
      </section>

      <section className="border-t border-border/60 pt-6">
        <h3 className="font-headline mb-3 text-lg font-semibold">Overpay Cost Projector</h3>
        <OverpayProjectorCard entries={budget.overpay} />
      </section>
    </div>
  );
}
