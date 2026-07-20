import type { NationalStory, PlayerSpotlightData, TeamReportData } from "@/lib/types";
import type { TeamReportProse } from "@/lib/teamReport";
import { PlayerSpotlight } from "./PlayerSpotlight";
import { NationalStories } from "./NationalStories";

const SECTION_LABELS = ["The Recap", "On The Trail", "Looking Ahead"] as const;

function StarRow({ stars }: { stars: number | null }) {
  if (stars == null) return null;
  return <span className="font-stat text-amber-400">{"★".repeat(Math.round(stars))}</span>;
}

function SidebarStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border-b border-border/60 py-3 last:border-0">
      <p className="eyebrow text-[10px] text-muted">{label}</p>
      <p className="font-stat text-lg font-bold">{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

export function TeamReportArticle({
  teamName,
  nickname,
  colors,
  prose,
  report,
  playerSpotlight,
  nationalStories,
}: {
  teamName: string;
  nickname: string | null;
  colors: { primary: string | null; secondary: string | null };
  prose: TeamReportProse;
  report: TeamReportData;
  playerSpotlight: PlayerSpotlightData;
  nationalStories: NationalStory[];
}) {
  const paragraphs = [prose.recap, prose.recruiting, prose.outlook];
  const today = new Date(report.generatedAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const deskName = nickname ? `${nickname} Insider` : `${teamName} Insider`;

  return (
    <section className="@container overflow-hidden border border-border bg-surface">
      <div className="h-1" style={{ background: colors.primary ?? "#333" }} />
      {/* Container query (not viewport) - matches PunditsPanel's rail/mobile
          behavior: only splits into article + stat rail when genuinely wide.
          The rail is a flexible 1fr (not a fixed 15rem) so it fills whatever
          room is left next to the capped-width article instead of leaving
          dead space on wide screens. */}
      <div className="grid gap-8 p-6 @lg:p-8 @2xl:grid-cols-[minmax(0,42rem)_minmax(15rem,1fr)]">
        <div>
          <span className="eyebrow text-[11px]" style={{ color: colors.primary ?? undefined }}>
            {deskName} · Beat Report
          </span>
          <h2 className="font-headline mt-2 text-2xl font-semibold leading-tight @lg:text-3xl">
            {teamName}: The Recruiting Trail, The Recap, The Road Ahead
          </h2>
          <p className="mt-1 text-xs text-muted">By The Beat Desk · {today}</p>

          <div className="mt-6 space-y-6">
            {paragraphs.map((text, i) => (
              <div key={i}>
                <p className="eyebrow mb-1.5 text-[10px]" style={{ color: colors.primary ?? undefined }}>
                  {SECTION_LABELS[i]}
                </p>
                <p className="text-[1.05rem] leading-relaxed text-foreground/95">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="@2xl:border-l @2xl:border-border @2xl:pl-6">
          <NationalStories stories={nationalStories} />

          <p className="eyebrow mb-1 text-[10px] text-muted">Recruiting Class</p>
          <SidebarStat
            label="National Rank"
            value={report.recruiting.nationalClassRank != null ? `No. ${report.recruiting.nationalClassRank}` : "—"}
          />
          <SidebarStat
            label="Conference Rank"
            value={report.recruiting.conferenceClassRank != null ? `No. ${report.recruiting.conferenceClassRank}` : "—"}
          />
          <SidebarStat label="Commitments" value={String(report.recruiting.commits.length)} />

          {report.recruiting.commits.length > 0 && (
            <div className="mt-2 space-y-2">
              {report.recruiting.commits.slice(0, 5).map((c) => (
                <div key={c.playerId} className="flex items-center justify-between text-xs">
                  <span className="truncate pr-2">
                    {c.name} <span className="text-muted">{c.position}</span>
                  </span>
                  <StarRow stars={c.stars} />
                </div>
              ))}
            </div>
          )}

          {report.nextGame && (
            <div className="mt-6 border-t border-border pt-4">
              <p className="eyebrow mb-1 text-[10px] text-muted">Next Game</p>
              <p className="text-sm font-semibold">
                Week {report.nextGame.week + 1} {report.nextGame.isHome ? "vs" : "@"} {report.nextGame.opponentName}
              </p>
            </div>
          )}

          <div className="mt-6 border-t border-border pt-4">
            <PlayerSpotlight data={playerSpotlight} compact />
          </div>
        </aside>
      </div>
    </section>
  );
}
