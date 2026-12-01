"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Manifest } from "@/lib/types";
import { IS_DEMO } from "@/lib/demo";

// Renders as several separate flex items - the scrollable week strip, the
// season dropdown, the dynasty dropdown, and a "Manage" link - rather than
// one wrapper, so the parent (SiteHeader) can lay them out at opposite ends
// of the bar (weeks next to the logo, dropdowns pinned to the top right)
// while still sharing client state (selectedDynastyId/selectedSeasonYear)
// between them.
export function WeekSelector({
  weeks,
  dynasties,
  activeSnapshotId,
  activeSeasonYear,
  activeDynastyId,
}: {
  weeks: Manifest["availableSnapshots"];
  dynasties: Manifest["dynasties"];
  activeSnapshotId: string;
  activeSeasonYear: number;
  activeDynastyId: string;
}) {
  const router = useRouter();
  const [selectedDynastyId, setSelectedDynastyId] = useState(activeDynastyId);
  const [selectedSeasonYear, setSelectedSeasonYear] = useState(activeSeasonYear);

  if (weeks.length <= 1) return null;

  const dynastyWeeks = weeks.filter((w) => w.dynastyId === selectedDynastyId);
  const seasonYears = [...new Set(dynastyWeeks.map((w) => w.seasonYear))].sort((a, b) => b - a);
  const seasonWeeks = dynastyWeeks.filter((w) => w.seasonYear === selectedSeasonYear);

  function handleDynastyChange(dynastyId: string) {
    setSelectedDynastyId(dynastyId);
    // weeks is already chronological within a dynasty (build.js sorts by
    // dynastyId, then seasonYear, then week), so the last matching entry is
    // that dynasty's most recent week.
    const inDynasty = weeks.filter((w) => w.dynastyId === dynastyId);
    const mostRecent = inDynasty[inDynasty.length - 1];
    if (mostRecent) {
      setSelectedSeasonYear(mostRecent.seasonYear);
      router.push(`/week/${mostRecent.snapshotId}`);
    }
  }

  function handleSeasonChange(year: number) {
    setSelectedSeasonYear(year);
    const weeksInSeason = dynastyWeeks.filter((w) => w.seasonYear === year);
    const mostRecent = weeksInSeason[weeksInSeason.length - 1];
    if (mostRecent) router.push(`/week/${mostRecent.snapshotId}`);
  }

  return (
    <>
      {/* A single season can run up to ~18 weeks (regular season +
          conference championship + playoff rounds) - scrolling horizontally
          keeps the header a fixed height regardless of season length,
          instead of flex-wrapping into however many rows that takes. */}
      <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
        {seasonWeeks.map((w) => {
          const active = w.snapshotId === activeSnapshotId;
          return (
            <Link
              key={w.snapshotId}
              href={`/week/${w.snapshotId}`}
              className={`shrink-0 border px-2.5 py-0.5 font-stat text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-muted hover:border-foreground/40 hover:bg-surface-raised hover:text-foreground"
              }`}
            >
              Week {(w.gameWeek ?? w.week) + 1}
            </Link>
          );
        })}
      </div>

      {/* Only shown once a second dynasty actually exists - a brand-new
          single-dynasty setup has nothing to switch between yet. */}
      {dynasties.length > 1 && (
        <select
          value={selectedDynastyId}
          onChange={(e) => handleDynastyChange(e.target.value)}
          className="shrink-0 border border-border bg-surface px-2 py-1 font-stat text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
        >
          {dynasties.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      )}

      {/* Always shown, even with just one season today - the dropdown is
          the forward-looking affordance for browsing past dynasty seasons
          once more than one exists, not something that should pop into
          existence only after the fact. */}
      <select
        value={selectedSeasonYear}
        onChange={(e) => handleSeasonChange(Number(e.target.value))}
        className="shrink-0 border border-border bg-surface px-2 py-1 font-stat text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
      >
        {seasonYears.map((year) => (
          <option key={year} value={year}>
            Season {year + 1}
          </option>
        ))}
      </select>

      {!IS_DEMO && (
      <Link
        href="/dynasties"
        className="shrink-0 border border-border px-2 py-1 font-stat text-xs font-semibold text-muted transition-colors hover:border-foreground/40 hover:text-foreground"
      >
        Manage
      </Link>
      )}
    </>
  );
}
