"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

// Wraps a card in a mouse-tracked 3D tilt: the card rotates toward the
// cursor on a perspective and springs back flat on mouse-leave. Server-
// rendered children pass straight through - this only owns the wrapper
// div's own transform.
export function TiltCard({
  children,
  className,
  intensity = 12,
  lift = true,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  lift?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ref.current) gsap.set(ref.current, { transformPerspective: 700 });
  }, []);

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    gsap.to(el, {
      rotateY: px * intensity,
      rotateX: -py * intensity,
      z: lift ? 20 : 0,
      duration: 0.25,
      ease: "power2.out",
    });
  }

  function handleLeave() {
    gsap.to(ref.current, { rotateX: 0, rotateY: 0, z: 0, duration: 0.35, ease: "elastic.out(1, 0.6)" });
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={className}
      style={{ transformStyle: "preserve-3d", willChange: "transform" }}
    >
      {children}
    </div>
  );
}
