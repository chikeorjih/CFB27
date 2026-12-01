"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Local sub-nav for the OnE Recruiting section - same pathname-active-check
// shape as web/components/SectionTabs.tsx (the top-level week nav), just
// scoped to this section's own sub-routes rather than the whole app. No
// existing page had sub-navigation before this one, so this is a new local
// pattern rather than growing SectionTabs itself to understand nesting.
export function RecruitingSubTabs({ snapshotId }: { snapshotId: string }) {
  const pathname = usePathname();
  const isBudget = pathname?.endsWith("/budget") ?? false;
  const isRosterPlan = pathname?.endsWith("/roster-plan") ?? false;
  const isDepthChart = pathname?.endsWith("/depth-chart") ?? false;
  const isProspects = pathname?.endsWith("/prospects") ?? false;
  const isBoard = !isBudget && !isRosterPlan && !isDepthChart && !isProspects;

  const tabs = [
    { label: "Board", href: `/week/${snapshotId}/one-recruiting/board`, active: isBoard },
    { label: "Budget", href: `/week/${snapshotId}/one-recruiting/budget`, active: isBudget },
    { label: "Roster Plan", href: `/week/${snapshotId}/one-recruiting/roster-plan`, active: isRosterPlan },
    { label: "Depth Chart", href: `/week/${snapshotId}/one-recruiting/depth-chart`, active: isDepthChart },
    { label: "Prospects", href: `/week/${snapshotId}/one-recruiting/prospects`, active: isProspects },
  ];

  return (
    <div className="flex gap-1 border-b border-border/60 px-6 @lg:px-8">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={`inline-flex items-center border-b-2 px-3 py-2 font-stat text-[11px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 ${
            tab.active ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
