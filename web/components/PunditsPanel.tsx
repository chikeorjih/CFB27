"use client";

import { asset } from "@/lib/demo";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import gsap from "gsap";
import type { PunditTake } from "@/lib/types";
import { getPunditPhoto } from "@/lib/punditPhotos";
import { TiltCard } from "./TiltCard";

function initials(name: string): string {
  return name
    .split(" ")
    .filter((w) => w[0] === w[0]?.toUpperCase())
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
}

function Avatar({ take, weekNumber, size = "md" }: { take: PunditTake; weekNumber: number; size?: "md" | "lg" }) {
  const dims = size === "lg" ? "h-14 w-14 text-base" : "h-11 w-11 text-sm";
  const photo = getPunditPhoto(take.id, weekNumber);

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

function PunditCard({
  take,
  teamName,
  weekNumber,
  onOpen,
}: {
  take: PunditTake;
  teamName: string;
  weekNumber: number;
  onOpen: (rect: DOMRect) => void;
}) {
  const photo = getPunditPhoto(take.id, weekNumber);
  // Marcus Spears and Desmond Howard read mirrored - text panel on the
  // left, photo on the right - purely a visual variation across the grid;
  // the persona ids ("trenches"/"insider") are unrelated to this, it's
  // just the fixed pair the layout was flipped for.
  const reversed = take.id === "trenches" || take.id === "insider";
  // Desmond's photo set frames him right-of-center with his face in the
  // upper third, so a plain centered crop leaves too much empty background
  // in the shot - shift the focal point toward him instead.
  const objectPosition = take.id === "insider" ? "72% 25%" : undefined;
  return (
    <TiltCard intensity={6} className="mx-auto w-full max-w-[95%]">
      <button
        type="button"
        onClick={(e) => onOpen(e.currentTarget.getBoundingClientRect())}
        style={{ "--pundit-color": take.colors.primary, background: "#0a0a0a" } as React.CSSProperties}
        className={`group flex h-64 w-full cursor-pointer overflow-hidden border border-white/10 text-left shadow-lg shadow-black/40 transition-colors duration-150 hover:border-[var(--pundit-color)] focus-visible:border-[var(--pundit-color)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pundit-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:h-72 ${reversed ? "flex-row-reverse" : ""}`}
      >
        {/* Photo area, ~55% width - a real headshot when one exists,
            otherwise a team-color gradient placeholder (never a blank box). */}
        <div className="relative w-[55%] shrink-0 overflow-hidden">
          {photo ? (
            <Image
              src={photo}
              alt={take.name}
              fill
              style={objectPosition ? { objectPosition } : undefined}
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(min-width: 1024px) 30vw, 55vw"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{ background: `linear-gradient(155deg, ${take.colors.primary}, #0a0a0a)` }}
            >
              <span className="font-stat text-5xl font-bold" style={{ color: take.colors.secondary }}>
                {initials(take.name)}
              </span>
            </div>
          )}
          {/* Seam gradient so the photo doesn't cut off with a hard vertical
              edge against the dark text panel next to it - on whichever
              side the text panel actually sits. */}
          <div
            className={`pointer-events-none absolute inset-y-0 w-10 ${
              reversed ? "left-0 bg-gradient-to-l" : "right-0 bg-gradient-to-r"
            } from-transparent to-[#0a0a0a]`}
          />
        </div>

        {/* Dark panel, ~45% width - name/role up top, the pundit's
            narrative as a large-quote-mark blockquote, verdict + CTA below. */}
        <div className="flex w-[45%] shrink-0 flex-col justify-between bg-[#0a0a0a] p-5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{take.name}</p>
            <p className="eyebrow mt-0.5 text-[10px] text-white/50">On {teamName}</p>

            <div className="relative mt-3">
              <span aria-hidden className="absolute -left-1 -top-3 select-none font-serif text-5xl leading-none text-white/10">
                &ldquo;
              </span>
              <blockquote
                className="relative line-clamp-6 border-l-2 pl-4 text-xs italic leading-relaxed text-white/90"
                style={{ borderColor: take.colors.primary }}
              >
                {take.teamTake}
              </blockquote>
            </div>
          </div>

          <div className="mt-3 shrink-0">
            <p className="line-clamp-2 text-xs font-semibold text-white/70">{take.verdict}</p>
            <span className="eyebrow mt-2 flex items-center gap-1 text-[10px] text-white/50 transition-colors group-hover:text-white">
              Read the full take
              <span className="transition-transform duration-150 group-hover:translate-x-1">→</span>
            </span>
          </div>
        </div>
      </button>
    </TiltCard>
  );
}

function PunditModal({
  take,
  teamName,
  weekNumber,
  originRect,
  closing,
  onRequestClose,
  onClosed,
}: {
  take: PunditTake;
  teamName: string;
  weekNumber: number;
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
      gsap.fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: "power1.out" });

      if (originRect) {
        const modalRect = panel.getBoundingClientRect();
        const dx = originRect.left + originRect.width / 2 - (modalRect.left + modalRect.width / 2);
        const dy = originRect.top + originRect.height / 2 - (modalRect.top + modalRect.height / 2);
        gsap.fromTo(
          panel,
          { x: dx, y: dy, scaleX: originRect.width / modalRect.width, scaleY: originRect.height / modalRect.height, rotateY: -35, opacity: 0.5 },
          { x: 0, y: 0, scaleX: 1, scaleY: 1, rotateY: 0, opacity: 1, duration: 0.3, ease: "power3.out" }
        );
      } else {
        gsap.fromTo(panel, { scale: 0.85, rotateY: -20, opacity: 0 }, { scale: 1, rotateY: 0, opacity: 1, duration: 0.25, ease: "power3.out" });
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

    gsap.to(backdrop, { autoAlpha: 0, duration: 0.175, ease: "power1.in" });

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
        duration: 0.225,
        ease: "power2.in",
        onComplete: onClosed,
      });
    } else {
      gsap.to(panel, { scale: 0.85, rotateY: 20, opacity: 0, duration: 0.2, ease: "power2.in", onComplete: onClosed });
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
              <Avatar take={take} weekNumber={weekNumber} size="lg" />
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

          <div className="mt-6 space-y-4">
            <div>
              <p className="eyebrow mb-1 text-[10px]" style={{ color: take.colors.primary }}>
                On {teamName}
              </p>
              <p className="text-sm leading-relaxed text-foreground/90">{take.teamTake}</p>
            </div>
            {take.detailedSummary.map((para, i) => (
              <p key={i} className="text-sm leading-relaxed text-foreground/90">
                {para}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PunditsPanel({
  takes,
  teamName,
  weekNumber,
  // Currently unused - was for the removed link to Gameday Final. Kept as
  // a prop (not deleted) so re-enabling that link later doesn't require
  // re-threading it through the call site.
  snapshotId,
}: {
  takes: PunditTake[];
  teamName: string;
  weekNumber: number;
  snapshotId: string;
}) {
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
    <div className="@container flex h-full flex-col">
      {/* Studio photo as the backdrop behind the card grid (visible in the
          gaps/padding around the still-solid gray cards), darkened with a
          scrim so it reads as atmosphere rather than competing with the
          cards themselves. */}
      <div className="relative flex-1">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url('${asset("/img/set.jpg")}')` }}
        />
        <div className="pointer-events-none absolute inset-0 bg-black/60" />

        {/* Single stacked column - each card is now a wide two-column
            (photo/blockquote) layout rather than a narrow tile, so it needs
            most of the panel's own width rather than sharing a row. */}
        <div className="relative flex flex-col gap-4 p-6">
          {takes.map((take) => (
            <PunditCard key={take.id} take={take} teamName={teamName} weekNumber={weekNumber} onOpen={(rect) => openCard(take.id, rect)} />
          ))}
        </div>
      </div>
      {selected &&
        createPortal(
          <PunditModal
            take={selected}
            teamName={teamName}
            weekNumber={weekNumber}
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
