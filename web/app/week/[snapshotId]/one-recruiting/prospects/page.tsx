import { getRecruitingProspects } from "@/lib/data";
import { getFocusedProspectIds, dynastyIdFromSnapshotId } from "@/lib/focusProspects";
import { ProspectsBoard } from "@/components/recruiting/ProspectsBoard";

export default async function RecruitingProspectsPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const dynastyId = dynastyIdFromSnapshotId(snapshotId);
  const [data, focusedIds] = await Promise.all([getRecruitingProspects(snapshotId), getFocusedProspectIds(dynastyId)]);

  const focusedSet = new Set(focusedIds);
  const prospects = data.prospects.map((p) => ({ ...p, isFocused: focusedSet.has(p.recruitId) }));

  return <ProspectsBoard dynastyId={dynastyId} initialProspects={prospects} />;
}
