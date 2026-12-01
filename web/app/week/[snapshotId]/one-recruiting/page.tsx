import { redirect } from "next/navigation";

export default async function OneRecruitingIndexPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  redirect(`/week/${snapshotId}/one-recruiting/board`);
}
