"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

// Two stacked faces sharing one box: the front sets the container's height
// in normal flow, the back sits absolutely on top of it pre-rotated 180deg,
// and a toggle button spins the whole thing on a perspective. Whichever
// face isn't showing gets pointer-events disabled so it can't steal clicks
// or keyboard focus while flipped away.
export function FlipCard({ front, back, className }: { front: React.ReactNode; back: React.ReactNode; className?: string }) {
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cardRef.current) gsap.set(cardRef.current, { transformPerspective: 2000 });
  }, []);

  function toggle() {
    const next = !flipped;
    setFlipped(next);
    gsap.to(cardRef.current, { rotateY: next ? 180 : 0, duration: 0.35, ease: "power3.inOut" });
  }

  return (
    <div className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={toggle}
        className="absolute right-4 top-4 z-20 flex cursor-pointer items-center gap-1.5 border border-white/20 bg-black/50 px-3 py-1.5 font-stat text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:border-white/40 hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
      >
        {flipped ? "← Recap" : "Box Score ⇄"}
      </button>

      <div ref={cardRef} className="relative" style={{ transformStyle: "preserve-3d" }}>
        <div
          aria-hidden={flipped}
          className={flipped ? "pointer-events-none" : ""}
          style={{ backfaceVisibility: "hidden" }}
        >
          {front}
        </div>
        <div
          aria-hidden={!flipped}
          className={`absolute inset-0 ${flipped ? "" : "pointer-events-none"}`}
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          {back}
        </div>
      </div>
    </div>
  );
}
