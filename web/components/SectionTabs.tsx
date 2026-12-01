"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OnLogo } from "./OnLogo";

// Layouts don't re-render on navigation, so the active-tab check needs a
// client-side pathname read (per Next's own guidance for active nav links
// inside a layout) rather than being derived from a server-side prop.
export function SectionTabs({ snapshotId }: { snapshotId: string }) {
  const pathname = usePathname();
  const isGameday = pathname?.endsWith("/gameday") ?? false;
  const isPreview = pathname?.endsWith("/gameday-preview") ?? false;
  const isRivalsSports = pathname?.endsWith("/rivals-sports") ?? false;
  // includes(), not endsWith() - unlike every other tab here, this section
  // has its own sub-pages (board/budget/...), so the actual pathname is
  // never a bare "/one-recruiting" match.
  const isOneRecruiting = pathname?.includes("/one-recruiting") ?? false;
  const isPolls = pathname?.endsWith("/polls") ?? false;

  const tabs = [
    { label: "Recap", href: `/week/${snapshotId}`, active: !isGameday && !isPreview && !isRivalsSports && !isOneRecruiting && !isPolls },
    // Gameday Final and Gameday Preview tabs intentionally not listed here -
    // both pages/features still exist (web/app/week/[snapshotId]/gameday/
    // and .../gameday-preview/), just not linked from anywhere in the nav.
    // isGameday/isPreview above still drive the Recap tab's "not active"
    // check in case someone reaches either page directly.
    {
      label: (
        <span className="inline-flex items-center gap-1.5">
          <OnLogo /> News
        </span>
      ),
      href: `/week/${snapshotId}/rivals-sports`,
      active: isRivalsSports,
    },
    {
      label: (
        <span className="inline-flex items-center gap-1.5">
          <OnLogo /> Recruiting
        </span>
      ),
      href: `/week/${snapshotId}/one-recruiting`,
      active: isOneRecruiting,
    },
    { label: "Polls", href: `/week/${snapshotId}/polls`, active: isPolls },
  ];

  return (
    <nav className="border-b border-border bg-surface/70 backdrop-blur-sm">
      <div className="flex w-full gap-1 px-6 lg:px-10">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`inline-flex items-center border-b-2 px-4 py-2.5 font-stat text-xs font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 ${
              tab.active ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
