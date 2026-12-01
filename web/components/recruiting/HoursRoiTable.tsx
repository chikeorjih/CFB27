import type { HoursRoiEntry } from "@/lib/types";

const FLAG_LABEL: Record<HoursRoiEntry["flag"], string> = {
  "lost-cause": "Wasting Hours",
  strong: "Strong ROI",
  normal: "",
};

const FLAG_COLOR: Record<HoursRoiEntry["flag"], string> = {
  "lost-cause": "text-red-500",
  strong: "text-emerald-500",
  normal: "text-muted",
};

export function HoursRoiTable({ entries }: { entries: HoursRoiEntry[] }) {
  const withHours = entries.filter((e) => e.hoursSpentCurrent > 0);
  const rows = withHours.length > 0 ? withHours : entries;

  if (rows.length === 0) {
    return <p className="text-sm text-muted">No recruiting targets to rank.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="eyebrow border-b border-border/60 text-[10px] text-muted">
            <th className="py-2 pr-3 font-semibold">Recruit</th>
            <th className="py-2 pr-3 font-semibold">Stage</th>
            <th className="py-2 pr-3 font-semibold">Hours</th>
            <th className="py-2 pr-3 font-semibold">Points Gained</th>
            <th className="py-2 pr-3 font-semibold">Points/Hour</th>
            <th className="py-2 pr-3 font-semibold" title="Positive = top rival is ahead by this much; negative = you're ahead">
              Interest Gap
            </th>
            <th className="py-2 font-semibold">Flag</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.recruitId} className="border-b border-border/40 last:border-0">
              <td className="py-2 pr-3 font-semibold">{e.name}</td>
              <td className="py-2 pr-3 text-muted">{e.stage}</td>
              <td className="py-2 pr-3 font-stat">{e.hoursSpentCurrent}</td>
              <td className="py-2 pr-3 font-stat">{e.influenceDelta ?? "—"}</td>
              <td className="py-2 pr-3 font-stat">{e.roiPerHour ?? "—"}</td>
              <td className={`py-2 pr-3 font-stat ${e.interestGap > 0 ? "text-red-500" : "text-emerald-500"}`}>
                {e.interestGap > 0 ? `+${e.interestGap}` : e.interestGap}
              </td>
              <td className={`py-2 font-semibold ${FLAG_COLOR[e.flag]}`}>{FLAG_LABEL[e.flag]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
