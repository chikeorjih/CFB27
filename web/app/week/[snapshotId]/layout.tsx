import { notFound } from "next/navigation";
import { getManifest } from "@/lib/data";
import { SiteHeader } from "@/components/SiteHeader";
import { SectionTabs } from "@/components/SectionTabs";
import { IS_DEMO } from "@/lib/demo";

// Static demo export only (output: "export" requires every dynamic segment to
// be enumerated up front). Left undefined for the normal app so weeks are
// still read live off disk on each request.
export const generateStaticParams = IS_DEMO
  ? async () => (await getManifest()).availableSnapshots.map((w) => ({ snapshotId: w.snapshotId }))
  : undefined;

// Shared shell for every page scoped to one week's snapshot (Recap,
// Gameday, ...) - the header (with the week selector next to the logo) and
// the Recap/Gameday tabs live here so they're consistent across both, and
// the snapshot-existence check runs once instead of per-page.
export default async function WeekLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ snapshotId: string }>;
}) {
  const { snapshotId } = await params;
  const manifest = await getManifest();

  if (!manifest.availableSnapshots.some((w) => w.snapshotId === snapshotId)) {
    notFound();
  }

  const viewed = manifest.availableSnapshots.find((w) => w.snapshotId === snapshotId)!;

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader manifest={manifest} activeSnapshotId={snapshotId} viewedSeasonYear={viewed.seasonYear} viewedDynastyId={viewed.dynastyId} />
      <SectionTabs snapshotId={snapshotId} />
      {children}
    </div>
  );
}
