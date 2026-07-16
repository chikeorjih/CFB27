"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import type { PunditTake } from "@/lib/types";
import { TiltCard } from "./TiltCard";

// Headshots for the four fixed personas, keyed by their PunditTake.id.
const PUNDIT_PHOTOS: Record<string, string> = {
  analyst: "/img/kirk.png",
  homer: "/img/marcus.png",
  skeptic: "/img/paul.png",
  insider: "/img/jordan.png",
};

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
  const photo = PUNDIT_PHOTOS[take.id];

  if (photo) {
    return (
      <div className={`relative shrink-0 overflow-hidden ${dims}`}>
        <Image src={photo} alt={take.name} fill className="object-cover" sizes="56px" />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center font-stat font-bold ${dims}`}
      style={{ background: take.colors.primary, color: take.colors.secondary }}
    >
      {initials(take.name)}
    </div>
  );
}

function PunditCard({ take, teamName, onOpen }: { take: PunditTake; teamName: string; onOpen: (rect: DOMRect) => void }) {
  return (
    <TiltCard intensity={10}>
      <button
        type="button"
        onClick={(e) => onOpen(e.currentTarget.getBoundingClientRect())}
        style={{ "--pundit-color": take.colors.primary } as React.CSSProperties}
        className="group flex w-full cursor-pointer flex-col overflow-hidden border border-border bg-surface-raised text-left transition-colors duration-150 hover:border-[var(--pundit-color)] hover:shadow-lg hover:shadow-black/30 focus-visible:border-[var(--pundit-color)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pundit-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div className="h-1 shrink-0 transition-[height] duration-150 group-hover:h-1.5" style={{ background: take.colors.primary }} />
        {/* Fixed, non-stretching height so all four cards land on the exact
            same size regardless of grid row or how much text a given week's
            take happens to generate - the two variable-length fields (quote,
            take) are clamped so they never grow past this box. */}
        <div className="flex h-[26rem] flex-col overflow-hidden p-5">
          <div className="flex shrink-0 items-center gap-3">
            <Avatar take={take} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{take.name}</p>
            </div>
          </div>

          <p className="mt-4 line-clamp-2 shrink-0 text-xs italic leading-snug text-muted">&ldquo;{take.weekRecap}&rdquo;</p>

          <p className="eyebrow mt-3 shrink-0 text-[10px]" style={{ color: take.colors.primary }}>
            On {teamName}
          </p>
          <p className="mt-1 line-clamp-6 flex-1 text-xs leading-snug text-foreground/95">{take.teamTake}</p>

          <div
            className="mt-4 shrink-0 px-3 py-2 text-xs font-semibold"
            style={{ background: `${take.colors.primary}22`, color: take.colors.secondary }}
          >
            {take.verdict}
          </div>

          <span className="eyebrow mt-3 flex shrink-0 items-center gap-1 text-[10px] text-muted transition-colors group-hover:text-foreground">
            Read the full take
            <span className="transition-transform duration-150 group-hover:translate-x-1">→</span>
          </span>
        </div>
      </button>
    </TiltCard>
  );
}

function PunditModal({
  take,
  teamName,
  originRect,
  closing,
  onRequestClose,
  onClosed,
}: {
  take: PunditTake;
  teamName: string;
  originRect: DOMRect | null;
  closing: boolean;
  onRequestClose: () => void;
  onClosed: () => void;
}) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Card -> modal: the panel grows out from the clicked card's screen
  // position/size to its natural centered size, flipping in on a 3D
  // perspective. Falls back to a plain scale/flip if no card rect is known
  // (e.g. reopened via keyboard without a click).
  useEffect(() => {
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop) return;

    const ctx = gsap.context(() => {
      gsap.set(panel, { transformPerspective: 1400 });
      gsap.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: "power1.out" });

      if (originRect) {
        const modalRect = panel.getBoundingClientRect();
        const dx = originRect.left + originRect.width / 2 - (modalRect.left + modalRect.width / 2);
        const dy = originRect.top + originRect.height / 2 - (modalRect.top + modalRect.height / 2);
        gsap.fromTo(
          panel,
          { x: dx, y: dy, scaleX: originRect.width / modalRect.width, scaleY: originRect.height / modalRect.height, rotateY: -35, opacity: 0.5 },
          { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateY: 0, opacity: 1, duration: 0.6, ease: "power3.out" }
        );
      } else {
        gsap.fromTo(panel, { scale: 0.85, rotateY: -20, opacity: 0 }, { scale: 1, rotateY: 0, opacity: 1, duration: 0.5, ease: "power3.out" });
      }
    });

    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount, not on every originRect identity change
  }, []);

  // Modal -> card: reverses the entrance, flying back to the same card rect
  // (or a plain shrink/flip if it wasn't opened from a click), then tells
  // the parent to actually unmount once the animation finishes.
  useEffect(() => {
    if (!closing) return;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop) {
      onClosed();
      return;
    }

    gsap.to(backdrop, { autoAlpha: 0, duration: 0.35, ease: "power1.in" });

    if (originRect) {
      const modalRect = panel.getBoundingClientRect();
      const dx = originRect.left + originRect.width / 2 - (modalRect.left + modalRect.width / 2);
      const dy = originRect.top + originRect.height / 2 - (modalRect.top + modalRect.height / 2);
      gsap.to(panel, {
        x: dx,
        y: dy,
        scaleX: originRect.width / modalRect.width,
        scaleY: originRect.height / modalRect.height,
        rotateY: 35,
        opacity: 0.4,
        duration: 0.45,
        ease: "power2.in",
        onComplete: onClosed,
      });
    } else {
      gsap.to(panel, { scale: 0.85, rotateY: 20, opacity: 0, duration: 0.4, ease: "power2.in", onComplete: onClosed });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClosed/originRect are stable for the lifetime of one modal instance
  }, [closing]);

  return (
    <div ref={backdropRef} className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 py-10 sm:items-center" onClick={onRequestClose}>
      <div
        ref={panelRef}
        className="w-full max-w-xl overflow-hidden border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5" style={{ background: take.colors.primary }} />
        <div className="max-h-[80vh] overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar take={take} size="lg" />
              <h3 className="font-headline text-xl font-semibold">{take.name}</h3>
            </div>
            <button
              type="button"
              onClick={onRequestClose}
              aria-label="Close"
              className="cursor-pointer border border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
            >
              Close
            </button>
          </div>

          {take.memory && (
            <div className="mt-6 border border-border/60 bg-surface-raised p-4">
              <p className="eyebrow mb-1 text-[10px] text-muted">Last Week, {firstName(take.name)} Said</p>
              <p className="text-sm italic text-foreground/90">&ldquo;{take.memory.saidLastWeek}&rdquo;</p>
            </div>
          )}

          <div className="mt-6 space-y-4">
            <div>
              <p className="eyebrow mb-1 text-[10px]" style={{ color: take.colors.primary }}>
                On {teamName}
              </p>
              <p className="text-lg leading-relaxed text-foreground/95">{take.teamTake}</p>
            </div>
            {take.detailedSummary.map((para, i) => (
              <p key={i} className="text-sm leading-relaxed text-foreground/85">
                {para}
              </p>
            ))}
          </div>

          <div
            className="mt-6 px-4 py-3 text-sm font-semibold"
            style={{ background: `${take.colors.primary}22`, color: take.colors.secondary }}
          >
            {take.verdict}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PunditsPanel({
  takes,
  teamName,
  studioImage,
  snapshotId,
}: {
  takes: PunditTake[];
  teamName: string;
  studioImage: string;
  snapshotId: string;
}) {
  const gamedayHref = `/week/${snapshotId}/gameday`;
  const [openId, setOpenId] = useState<string | null>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const [closing, setClosing] = useState(false);
  const selected = takes.find((t) => t.id === openId) ?? null;

  function openCard(id: string, rect: DOMRect) {
    setOriginRect(rect);
    setOpenId(id);
    setClosing(false);
  }

  // Starts the exit animation; the modal itself calls handleClosed once it
  // finishes flying back to the card so the unmount doesn't cut it short.
  function requestClose() {
    setClosing(true);
  }

  function handleClosed() {
    setOpenId(null);
    setClosing(false);
    setOriginRect(null);
  }

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  return (
    <div className="@container">
      {/* Studio hero photo - flush against the panel's own edges (no padding
          or margin), sized to roughly a quarter of the panel's height. Both
          this and the header below link through to the (still-empty)
          Gameday page for this week. */}
      <Link href={gamedayHref} className="group relative block h-40 w-full overflow-hidden">
        <Image src={studioImage} alt="Gameday Crew" fill priority className="object-cover object-[50%_38%] transition-transform duration-300 group-hover:scale-105" sizes="(min-width: 1024px) 33vw, 100vw" />
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all duration-200 group-hover:bg-black/50 group-hover:opacity-100">
          <span className="eyebrow flex items-center gap-1.5 text-xs text-white">
            View Gameday
            <span className="transition-transform duration-150 group-hover:translate-x-1">→</span>
          </span>
        </div>
      </Link>

      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <Link href={gamedayHref} className="group flex items-center gap-2">
          <h2 className="font-headline text-xl font-semibold transition-colors group-hover:text-foreground/70">Gameday Crew</h2>
          <span className="text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100">→</span>
        </Link>
        <span className="eyebrow text-[11px] text-muted">Weekly Roundtable</span>
      </div>

      {/* Container query (not viewport) - this panel lives in a narrow rail
          on desktop and full-width when stacked on mobile, so its column
          count should track its own rendered width, not screen size. */}
      <div className="grid gap-4 p-6 @sm:grid-cols-2 @2xl:grid-cols-4">
        {takes.map((take) => (
          <PunditCard key={take.id} take={take} teamName={teamName} onOpen={(rect) => openCard(take.id, rect)} />
        ))}
      </div>
      {selected &&
        createPortal(
          <PunditModal
            take={selected}
            teamName={teamName}
            originRect={originRect}
            closing={closing}
            onRequestClose={requestClose}
            onClosed={handleClosed}
          />,
          document.body
        )}
    </div>
  );
}
