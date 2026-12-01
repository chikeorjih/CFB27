import { getTeamSpotlight } from "@/lib/data";
import { OnLogo } from "@/components/OnLogo";
import { Reveal } from "@/components/Reveal";
import { RecruitingSubTabs } from "@/components/recruiting/RecruitingSubTabs";

// Shared masthead + local sub-nav for every OnE Recruiting sub-page
// (board/budget, ...) - same masthead treatment as the OnE News page, one
// level down. This is the first section in the app with its own
// sub-navigation, so it gets a small local layout rather than growing the
// top-level SectionTabs to understand nesting.
export default async function OneRecruitingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ snapshotId: string }>;
}) {
  const { snapshotId } = await params;
  const teamSpotlight = await getTeamSpotlight(snapshotId);

  return (
    <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
      <Reveal>
        <section className="@container overflow-hidden border border-border bg-surface">
          <div className="h-1" style={{ background: teamSpotlight.team.colors.primary ?? "#333" }} />
          <div className="p-6 pb-0 @lg:p-8 @lg:pb-0">
            <OnLogo large className="block text-foreground" />
            <span className="eyebrow mt-3 block text-[11px] text-muted">Recruiting Desk</span>
            <h2 className="font-headline mt-2 text-2xl font-semibold leading-tight @lg:text-3xl">
              {teamSpotlight.team.name.display}: Recruiting
            </h2>
          </div>
          <div className="mt-6">
            <RecruitingSubTabs snapshotId={snapshotId} />
          </div>
          <div className="p-6 @lg:p-8">{children}</div>
        </section>
      </Reveal>
    </main>
  );
}
