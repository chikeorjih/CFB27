import type { HeroImageMeta, NationalStory, PlayerSpotlightData, TeamReportData } from "@/lib/types";
import { PlayerSpotlight } from "./PlayerSpotlight";
import { NationalStories } from "./NationalStories";
import { HeroImagePlaceholder } from "./HeroImagePlaceholder";
import { HeroImage } from "./HeroImage";
import { OnLogo } from "./OnLogo";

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
  snapshotId,
  teamName,
  nickname,
  colors,
  report,
  playerSpotlight,
  nationalStories,
  heroImageMeta,
}: {
  snapshotId: string;
  teamName: string;
  nickname: string | null;
  colors: { primary: string | null; secondary: string | null };
  report: TeamReportData;
  playerSpotlight: PlayerSpotlightData;
  nationalStories: NationalStory[];
  heroImageMeta: HeroImageMeta | null;
}) {
  const paragraphs = [report.article.recap, report.article.recruiting, report.article.outlook];
  const today = new Date(report.generatedAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const deskName = nickname ? `${nickname} Insider` : `${teamName} Insider`;

  // Missouri's primary color is EA's near-black, which reads poorly as the
  // top spotlight badge's fill - swap primary/secondary here only (not the
  // masthead bar above) so the badge stays legible without touching every
  // other team's correctly-matched primary color.
  const spotlightColors = teamName === "Missouri" ? { primary: colors.secondary, secondary: colors.primary } : colors;

  return (
    <section className="@container overflow-hidden border border-border bg-surface">
      <div className="h-1" style={{ background: colors.primary ?? "#333" }} />
      {/* Container query (not viewport) - matches PunditsPanel's rail/mobile
          behavior: only splits into article + stat rail when genuinely wide.
          The article column is a fixed 60% of the container, rail takes the
          remaining 40%. */}
      <div className="grid gap-8 p-6 @lg:p-8 @2xl:grid-cols-[60%_1fr]">
        <div>
          <OnLogo large className="block text-foreground" />
          <span className="eyebrow mt-3 block text-[11px] text-muted">
            {deskName} · Beat Report
          </span>
          <h2 className="font-headline mt-2 text-2xl font-semibold leading-tight @lg:text-3xl">
            {teamName}: The Recruiting Trail, The Recap, The Road Ahead
          </h2>
          <p className="mt-1 text-xs text-muted">By The Beat Desk · {today}</p>

          {playerSpotlight.spotlight && (
            <div className="mt-6">
              {heroImageMeta ? (
                <HeroImage
                  snapshotId={snapshotId}
                  playerName={playerSpotlight.spotlight.name}
                  jerseyNumber={playerSpotlight.spotlight.jerseyNumber}
                  teamColors={spotlightColors}
                />
              ) : (
                <HeroImagePlaceholder />
              )}
            </div>
          )}

          <div className="mt-6 space-y-6">
            {paragraphs.map((text, i) => (
              <div key={i}>
                <p className="eyebrow mb-1.5 text-[10px] text-muted">{SECTION_LABELS[i]}</p>
                <p className="text-[0.95rem] leading-relaxed text-foreground/95">{text}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-border pt-4">
            <PlayerSpotlight data={playerSpotlight} compact colors={spotlightColors} />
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
        </aside>
      </div>
    </section>
  );
}
