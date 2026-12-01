import { asset } from "@/lib/demo";
// Reserves the "One" page's hero image slot before real team-specific art
// exists for it (unlike Gameday's studio photos or Gameday Preview's
// outdoor set photos, which already rotate through real assets - see
// lib/studioImage.ts/outdoorImage.ts). Swap this out for a real <Image>
// hero once art is available; the bordered/labeled treatment here is
// deliberately obvious as a placeholder, not meant to ship as final art.
export function HeroImagePlaceholder() {
  return (
    <div className="relative flex h-56 w-full items-center justify-center overflow-hidden border border-border bg-surface sm:h-72">
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{ backgroundImage: `url('${asset("/img/bkg.png")}')`, backgroundSize: "cover", backgroundPosition: "center" }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-black/60" />
      <div className="relative flex flex-col items-center gap-2 text-center">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-9 w-9 text-white/40"
        >
          <rect x="3" y="4" width="18" height="16" rx="1.5" />
          <circle cx="9" cy="10" r="1.75" />
          <path d="M21 16.5 15.5 12 6 20" />
        </svg>
        <p className="eyebrow text-[11px] text-white/50">Hero Image Placeholder</p>
      </div>
    </div>
  );
}
