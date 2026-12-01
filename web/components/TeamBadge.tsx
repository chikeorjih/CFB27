import { asset } from "@/lib/demo";
import type { TeamColors } from "@/lib/types";
import { getEspnLogo } from "@/lib/espnLogo";

function initials(short: string, display: string): string {
  if (short && short.length <= 4) return short.toUpperCase();
  return display
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

const SIZE_PX = { sm: 32, md: 48, lg: 80, xl: 72, "2xl": 108 };

export function TeamBadge({
  short,
  display,
  colors,
  size = "md",
  pixels,
  glow = false,
}: {
  short: string;
  display: string;
  colors: TeamColors;
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
  // Exact-pixel override for one-off scaling (e.g. the matchup banner's
  // logos being tuned to a specific percentage) - takes precedence over
  // `size`'s fixed steps without needing a new named size per tweak.
  pixels?: number;
  // A thin white glow around the logo - opt-in per call site (e.g. the
  // Polls page, where logos sit directly on a plain surface background and
  // can otherwise blend into it) rather than a global default.
  glow?: boolean;
}) {
  // Four zero-blur, 1px-offset drop-shadows (not a blurred glow) trace a
  // crisp solid outline around the logo's opaque pixels - reads as a thin
  // white border rather than a soft halo.
  const glowStyle = glow
    ? { filter: "drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff)" }
    : undefined;
  // Each step is 1.5x the previous - "xl" 48px -> 72px, "2xl" 72px -> 108px
  // (the Team Spotlight matchup banner's logos).
  const dims = {
    sm: "h-8 w-8 text-xs",
    md: "h-12 w-12 text-sm",
    lg: "h-20 w-20 text-xl",
    xl: "h-[4.5rem] w-[4.5rem] text-lg",
    "2xl": "h-[6.75rem] w-[6.75rem] text-2xl",
  }[size];
  const px = pixels ?? SIZE_PX[size];
  const primary = colors.primary ?? "#3a3f47";
  const secondary = colors.secondary ?? "#f4f2ee";

  // EA's generic FCS placeholder opponents ("FCS Midwest", "FCS East", ...)
  // aren't real programs, so ESPN's logo CDN has nothing to match - use a
  // fixed local badge for any of them instead of falling through to the
  // plain-initials badge below.
  if (/^fcs/i.test(display) || /^fcs/i.test(short)) {
    // eslint-disable-next-line @next/next/no-img-element -- matches the plain-<img> style used below for the same size/loading behavior
    return <img src={asset("/img/fcs.png")} alt="FCS logo" width={px} height={px} className="shrink-0 object-contain" style={{ width: px, height: px, ...glowStyle }} loading="lazy" />;
  }

  // Hotlinked straight from ESPN's own CDN - never downloaded or stored by
  // this app. Teams with no match fall back to the generated initials badge
  // below.
  const logo = getEspnLogo(display, short);
  if (logo) {
    // Intentionally a plain <img>, not next/image: next/image would proxy
    // and cache the bytes through our own server, and the whole point here
    // is hotlinking ESPN's CDN directly with nothing stored on our side.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={`${display} logo`} width={px} height={px} className="shrink-0 object-contain" style={{ width: px, height: px, ...glowStyle }} loading="lazy" />;
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center font-stat font-bold ${pixels ? "" : dims}`}
      style={{
        ...(pixels ? { width: px, height: px } : {}),
        background: `linear-gradient(155deg, ${primary}, ${primary}cc)`,
        color: secondary,
        border: `2px solid ${secondary}55`,
        ...glowStyle,
      }}
    >
      {initials(short, display)}
    </div>
  );
}
