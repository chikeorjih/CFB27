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

const SIZE_PX = { sm: 32, md: 48, lg: 80, xl: 72 };

export function TeamBadge({
  short,
  display,
  colors,
  size = "md",
}: {
  short: string;
  display: string;
  colors: TeamColors;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  // "xl" is exactly 1.5x "md" (48px -> 72px) - used in the Team Spotlight
  // score banner, sized 50% bigger than the other size steps.
  const dims = { sm: "h-8 w-8 text-xs", md: "h-12 w-12 text-sm", lg: "h-20 w-20 text-xl", xl: "h-[4.5rem] w-[4.5rem] text-lg" }[size];
  const primary = colors.primary ?? "#3a3f47";
  const secondary = colors.secondary ?? "#f4f2ee";

  // Hotlinked straight from ESPN's own CDN - never downloaded or stored by
  // this app. Teams with no match (EA's placeholder opponents like "FCS
  // Midwest") fall back to the generated initials badge below.
  const logo = getEspnLogo(display, short);
  if (logo) {
    const px = SIZE_PX[size];
    // Intentionally a plain <img>, not next/image: next/image would proxy
    // and cache the bytes through our own server, and the whole point here
    // is hotlinking ESPN's CDN directly with nothing stored on our side.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt={`${display} logo`} width={px} height={px} className="shrink-0 object-contain" style={{ width: px, height: px }} loading="lazy" />;
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center font-stat font-bold ${dims}`}
      style={{
        background: `linear-gradient(155deg, ${primary}, ${primary}cc)`,
        color: secondary,
        border: `2px solid ${secondary}55`,
      }}
    >
      {initials(short, display)}
    </div>
  );
}
