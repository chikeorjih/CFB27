import type { TeamColors } from "@/lib/types";

function initials(short: string, display: string): string {
  if (short && short.length <= 4) return short.toUpperCase();
  return display
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

export function TeamBadge({
  short,
  display,
  colors,
  size = "md",
}: {
  short: string;
  display: string;
  colors: TeamColors;
  size?: "sm" | "md" | "lg";
}) {
  const dims = { sm: "h-8 w-8 text-xs", md: "h-12 w-12 text-sm", lg: "h-20 w-20 text-xl" }[size];
  const primary = colors.primary ?? "#3a3f47";
  const secondary = colors.secondary ?? "#f4f2ee";

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-stat font-bold ${dims}`}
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
