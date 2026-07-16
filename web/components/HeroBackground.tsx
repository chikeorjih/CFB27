import Image from "next/image";

// Sits absolutely-positioned inside the Team Spotlight card's own `relative`
// wrapper - its height is whatever that card renders to this week, so the
// photo is scoped to just the hero card, not the header/nav/pundits rail.
export function HeroBackground({ src }: { src: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Image src={src} alt="" fill priority sizes="(min-width: 1024px) 66vw, 100vw" className="object-cover object-[50%_35%]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-background" />
    </div>
  );
}
