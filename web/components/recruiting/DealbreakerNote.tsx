import type { DealbreakerCheck } from "@/lib/types";

export function DealbreakerNote({ dealbreakerCheck }: { dealbreakerCheck: DealbreakerCheck }) {
  if (!dealbreakerCheck.dealbreaker) return <span className="text-muted">No stated dealbreaker.</span>;
  if (!dealbreakerCheck.gradeAvailable) {
    return <span className="text-muted">Dealbreaker: {dealbreakerCheck.dealbreaker} (no program grade to check yet)</span>;
  }
  const color = dealbreakerCheck.satisfied ? "text-emerald-500" : "text-red-500";
  return (
    <span className={color}>
      Dealbreaker: {dealbreakerCheck.dealbreaker} {dealbreakerCheck.satisfied ? "— satisfied" : "— at risk"}
      {dealbreakerCheck.grade ? ` (program grade: ${dealbreakerCheck.grade.replace("plus", "+").replace("minus", "-")})` : ""}
    </span>
  );
}
