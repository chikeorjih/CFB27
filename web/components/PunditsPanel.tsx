"use client";

import { useEffect, useState } from "react";
import type { PunditTake } from "@/lib/types";

function firstName(name: string): string {
  // Skip title abbreviations like "Dr." so this reads "Sarah said", not "Dr. said"
  return name.split(" ").find((w) => !w.endsWith(".")) ?? name.split(" ")[0];
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter((w) => w[0] === w[0]?.toUpperCase())
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
}

function Avatar({ take, size = "md" }: { take: PunditTake; size?: "md" | "lg" }) {
  const dims = size === "lg" ? "h-14 w-14 text-base" : "h-11 w-11 text-sm";
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-stat font-bold ${dims}`}
      style={{ background: take.colors.primary, color: take.colors.secondary }}
    >
      {initials(take.name)}
    </div>
  );
}

function PunditCard({ take, onOpen }: { take: PunditTake; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ "--pundit-color": take.colors.primary } as React.CSSProperties}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-border bg-surface-raised text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[var(--pundit-color)] hover:shadow-lg hover:shadow-black/30 focus-visible:-translate-y-0.5 focus-visible:border-[var(--pundit-color)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pundit-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-0"
    >
      <div className="h-1 transition-[height] duration-150 group-hover:h-1.5" style={{ background: take.colors.primary }} />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-3">
          <Avatar take={take} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{take.name}</p>
            <p className="eyebrow truncate text-[10px]" style={{ color: take.colors.primary }}>
              {take.role}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs italic leading-snug text-muted">&ldquo;{take.weekRecap}&rdquo;</p>

        <p className="font-headline mt-3 flex-1 text-base leading-snug text-foreground/95">{take.teamTake}</p>

        <div
          className="mt-4 rounded-md px-3 py-2 text-xs font-semibold"
          style={{ background: `${take.colors.primary}22`, color: take.colors.secondary }}
        >
          {take.verdict}
        </div>

        <span className="eyebrow mt-3 flex items-center gap-1 text-[10px] text-muted transition-colors group-hover:text-foreground">
          Read the full take
          <span className="transition-transform duration-150 group-hover:translate-x-1">→</span>
        </span>
      </div>
    </button>
  );
}

function PunditModal({ take, onClose }: { take: PunditTake; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 py-10 sm:items-center" onClick={onClose}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5" style={{ background: take.colors.primary }} />
        <div className="max-h-[80vh] overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar take={take} size="lg" />
              <div>
                <h3 className="font-headline text-xl font-semibold">{take.name}</h3>
                <p className="eyebrow text-[11px]" style={{ color: take.colors.primary }}>
                  {take.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="cursor-pointer rounded-full border border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
            >
              Close
            </button>
          </div>

          {take.memory && (
            <div className="mt-6 rounded-lg border border-border/60 bg-surface-raised p-4">
              <p className="eyebrow mb-1 text-[10px] text-muted">Last Week, {firstName(take.name)} Said</p>
              <p className="text-sm italic text-foreground/90">&ldquo;{take.memory.saidLastWeek}&rdquo;</p>
            </div>
          )}

          <div className="mt-6 space-y-4">
            <p className="font-headline text-lg leading-relaxed text-foreground/95">{take.teamTake}</p>
            {take.detailedSummary.map((para, i) => (
              <p key={i} className="text-sm leading-relaxed text-foreground/85">
                {para}
              </p>
            ))}
          </div>

          <div
            className="mt-6 rounded-md px-4 py-3 text-sm font-semibold"
            style={{ background: `${take.colors.primary}22`, color: take.colors.secondary }}
          >
            {take.verdict}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PunditsPanel({ takes }: { takes: PunditTake[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const selected = takes.find((t) => t.id === openId) ?? null;

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  return (
    <section className="@container rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <h2 className="font-headline text-xl font-semibold">The Pundits Desk</h2>
        <span className="eyebrow text-[11px] text-muted">Weekly Roundtable</span>
      </div>
      {/* Container query (not viewport) - this panel lives in a narrow rail
          on desktop and full-width when stacked on mobile, so its column
          count should track its own rendered width, not screen size. */}
      <div className="grid gap-4 p-6 @sm:grid-cols-2 @2xl:grid-cols-4">
        {takes.map((take) => (
          <PunditCard key={take.id} take={take} onOpen={() => setOpenId(take.id)} />
        ))}
      </div>
      {selected && <PunditModal take={selected} onClose={() => setOpenId(null)} />}
    </section>
  );
}
