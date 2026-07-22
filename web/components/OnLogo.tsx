// The "On10" brand mark - shared here so the secondary nav tab and any
// other place the logo appears (e.g. the RivalsSports/On10 article masthead)
// can never drift out of sync with each other. `large` doubles every size
// as real font-size/padding steps (not a CSS transform), so layout reserves
// the correct space instead of the scaled mark overlapping what's below it.
export function OnLogo({ className, large = false }: { className?: string; large?: boolean }) {
  return (
    <span className={`font-stat font-semibold uppercase tracking-wide ${large ? "text-2xl" : "text-xs"} ${className ?? ""}`}>
      On
      <span className={`bg-gray-300 normal-case text-black ${large ? "px-1 py-0 text-xl" : "px-0.5 py-0 text-[10px]"}`}>E</span>
    </span>
  );
}
