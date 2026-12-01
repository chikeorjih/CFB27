// Fog-of-war meter: a coarse "N of 14 scouted" popcount of
// unlockedIntelBits, deliberately never decoded bit-by-bit (which bit maps
// to which specific attribute is not something this app tries to know -
// see the plan doc's fog-of-war section). This is the ONLY place
// unlockedIntelBits is used anywhere in the app.
const TOTAL_INTEL_BITS = 14;

function popcount(n: number): number {
  let count = 0;
  let x = n;
  while (x > 0) {
    count += x & 1;
    x >>= 1;
  }
  return count;
}

export function IntelMeter({ bits }: { bits: number }) {
  const unlocked = Math.min(popcount(bits), TOTAL_INTEL_BITS);
  const pct = Math.round((unlocked / TOTAL_INTEL_BITS) * 100);

  return (
    <div className="flex items-center gap-1.5" title={`${unlocked} of ${TOTAL_INTEL_BITS} scouted`}>
      <div className="h-1.5 w-14 overflow-hidden bg-border/60">
        <div className="h-full bg-foreground/60" style={{ width: `${pct}%` }} />
      </div>
      <span className="font-stat text-[11px] text-muted">
        {unlocked}/{TOTAL_INTEL_BITS} scouted
      </span>
    </div>
  );
}
