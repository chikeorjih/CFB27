// Shared with web/components/recruiting/IntelMeter.tsx's popcount (that one
// stays duplicated client-side since it's presentational only - this
// server-side copy is what backs an actual fog-of-war gating decision, see
// board.js/prospects.js's revealedQuality).
export const TOTAL_INTEL_BITS = 14;

export function intelPopcount(bits) {
  let count = 0;
  let x = bits ?? 0;
  while (x > 0) {
    count += x & 1;
    x >>= 1;
  }
  return count;
}

export function isFullyScouted(bits) {
  return bits != null && intelPopcount(bits) >= TOTAL_INTEL_BITS;
}
