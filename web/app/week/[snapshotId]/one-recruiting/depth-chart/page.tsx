import { getRecruitingDepthChart } from "@/lib/data";
import { DepthChartBoard } from "@/components/recruiting/DepthChartBoard";

export default async function RecruitingDepthChartPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const depthChart = await getRecruitingDepthChart(snapshotId);

  return <DepthChartBoard groups={depthChart.groups} />;
}
