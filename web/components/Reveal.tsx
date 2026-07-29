"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

// Tilts a section up out of the page (rotateX on a perspective) and fades/
// lifts it into place the first time it scrolls into view. Server-rendered
// children are passed straight through - this only owns the wrapper div's
// own transform, so it composes fine with Server Component content.
// `direction="left"` swaps that for a horizontal slide-in (autoAlpha + x
// only, no tilt) - for a panel that should read as emerging from behind
// whatever sits to its left, like the Gameday Crew panel next to Team
// Spotlight, rather than lifting up off the page on its own.
export function Reveal({
  children,
  className,
  delay = 0,
  direction = "up",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  direction?: "up" | "left";
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      const from = direction === "left" ? { autoAlpha: 0, x: -120 } : { autoAlpha: 0, y: 48, rotateX: 10, transformPerspective: 1000 };
      const to = direction === "left" ? { autoAlpha: 1, x: 0 } : { autoAlpha: 1, y: 0, rotateX: 0 };

      gsap.fromTo(el, from, {
        ...to,
        duration: 0.45,
        delay,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
    }, ref);

    return () => ctx.revert();
  }, [delay, direction]);

  return (
    <div ref={ref} className={className} style={{ transformOrigin: "top center" }}>
      {children}
    </div>
  );
}
