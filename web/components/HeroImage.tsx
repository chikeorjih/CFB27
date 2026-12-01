import { IS_DEMO, asset } from "@/lib/demo";
import Image from "next/image";

// Picks readable text over an arbitrary team-color badge background - same
// approach as PlayerSpotlight.tsx's RatingBadge (standard relative-
// luminance contrast rather than a fixed dark/light guess).
function readableTextColor(hex: string | null): string {
  if (!hex) return "#fff";
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#fff";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.5 ? "#fff" : "#000";
}

// The "One" page's weekly hero image - an AI action-shot (see
// src/generateHeroImage.js) of that week's real top performer, served from
// web/app/img/hero/[snapshotId]/route.ts. The jersey number is rendered as
// a real CSS badge here, not by the image model itself - diffusion models
// are unreliable at legible numerals, so the prompt (src/build/
// heroImagePrompt.js) deliberately never asks for one, and this badge is
// the one place the real number actually shows up.
export function HeroImage({
  snapshotId,
  playerName,
  jerseyNumber,
  teamColors,
}: {
  snapshotId: string;
  playerName: string;
  jerseyNumber: number | null;
  teamColors: { primary: string | null; secondary: string | null };
}) {
  const badgeText = readableTextColor(teamColors.primary);

  return (
    <div className="relative h-56 w-full overflow-hidden border border-border bg-surface sm:h-72">
      {/* object-position biased toward the top third rather than dead
          center - these action shots tend to have faces/hands near the top,
          and a plain center crop in this short, wide frame was cutting them
          off. */}
      <Image
        src={IS_DEMO ? asset(`/img/hero/${snapshotId}.jpg`) : `/img/hero/${snapshotId}`}
        alt={`${playerName} in action`}
        fill
        priority
        className="object-cover object-[center_30%]"
        sizes="(min-width: 1024px) 60vw, 100vw"
        unoptimized
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/10" />

      {jerseyNumber != null && (
        <div
          className="absolute bottom-3 left-3 flex h-12 w-12 items-center justify-center font-stat text-2xl font-bold shadow-lg shadow-black/50"
          style={{ background: teamColors.primary ?? "#1a1d22", color: badgeText }}
        >
          {jerseyNumber}
        </div>
      )}

      <div className="absolute bottom-3 left-16 right-3 truncate text-sm font-semibold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
        {playerName}
      </div>

      <span className="eyebrow absolute right-2 top-2 bg-black/50 px-1.5 py-0.5 text-[9px] text-white/70 backdrop-blur-sm">
        AI-generated
      </span>
    </div>
  );
}
