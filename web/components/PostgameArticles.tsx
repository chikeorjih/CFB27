import type { HeroImageMeta, NationalStory, PlayerSpotlightData, PostgameArticlesData, TeamReportData } from "@/lib/types";
import { PlayerSpotlight } from "./PlayerSpotlight";
import { NationalStories } from "./NationalStories";
import { HeroImagePlaceholder } from "./HeroImagePlaceholder";
import { HeroImage } from "./HeroImage";
import { OnLogo } from "./OnLogo";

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

// Rough tier read off the first character(s) of a letter grade ("A+", "B-",
// "F") - purely a visual accent color for the grade chip, not used for any
// actual grading logic (that lives in src/build/postgameArticles.js).
function gradeAccent(grade: string): string {
  const tier = grade[0];
  if (tier === "A") return "#2f855a";
  if (tier === "B") return "#2b6cb0";
  if (tier === "C") return "#b7791f";
  if (tier === "D") return "#c05621";
  return "#9b2c2c";
}

function GradeChip({ grade }: { grade: string }) {
  return (
    <span
      className="font-stat inline-flex h-9 min-w-9 shrink-0 items-center justify-center px-2 text-lg font-bold text-white"
      style={{ background: gradeAccent(grade) }}
    >
      {grade}
    </span>
  );
}

function ReportCard({ reportCard }: { reportCard: NonNullable<PostgameArticlesData["reportCard"]> }) {
  return (
    <div className="mt-6">
      <h3 className="font-headline text-[18px] font-semibold">{reportCard.title}</h3>
      <div className="mt-4 space-y-5">
        {reportCard.sections.map((section) => (
          <div key={section.unit} className="flex gap-3 border-t border-border/60 pt-4 first:border-0 first:pt-0">
            <GradeChip grade={section.grade} />
            <div className="min-w-0">
              <p className="eyebrow text-[10px] text-muted">{section.unit}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-foreground/90">{section.body}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 border-t border-border/60 pt-4">
        <p className="eyebrow mb-1 text-[9px] text-muted">Up Next</p>
        <p className="text-[13px] leading-relaxed text-foreground/90">{reportCard.upNext}</p>
      </div>
    </div>
  );
}

function Rewatch({ rewatch }: { rewatch: NonNullable<PostgameArticlesData["rewatch"]> }) {
  return (
    <div className="mt-10 border-t border-border pt-6">
      <h3 className="font-headline text-[18px] font-semibold">{rewatch.title}</h3>
      <ol className="mt-4 space-y-3">
        {rewatch.items.map((item, i) => (
          <li key={i} className="flex gap-3 text-[13px] leading-relaxed text-foreground/90">
            <span className="font-stat shrink-0 text-muted">{i + 1}.</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-[13px] italic leading-relaxed text-muted">{rewatch.closingThought}</p>
    </div>
  );
}

export function PostgameArticles({
  snapshotId,
  teamName,
  nickname,
  colors,
  postgame,
  teamReport,
  playerSpotlight,
  nationalStories,
  heroImageMeta,
}: {
  snapshotId: string;
  teamName: string;
  nickname: string | null;
  colors: { primary: string | null; secondary: string | null };
  postgame: PostgameArticlesData;
  teamReport: TeamReportData;
  playerSpotlight: PlayerSpotlightData;
  nationalStories: NationalStory[];
  heroImageMeta: HeroImageMeta | null;
}) {
  const today = new Date(postgame.generatedAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const deskName = nickname ? `${nickname} Insider` : `${teamName} Insider`;

  // Missouri's primary color is EA's near-black, which reads poorly as the
  // top spotlight badge's fill - swap primary/secondary here only (not the
  // masthead bar above) so the badge stays legible without touching every
  // other team's correctly-matched primary color.
  const spotlightColors = teamName === "Missouri" ? { primary: colors.secondary, secondary: colors.primary } : colors;

  return (
    <section className="@container overflow-hidden border border-border bg-surface">
      <div className="h-1" style={{ background: colors.primary ?? "#333" }} />
      <div className="grid gap-8 p-6 @lg:p-8 @2xl:grid-cols-[60%_1fr]">
        <div>
          <OnLogo large className="block text-foreground" />
          <span className="eyebrow mt-3 block text-[11px] text-muted">{deskName} · Postgame Desk</span>
          <h2 className="font-headline mt-2 text-2xl font-semibold leading-tight @lg:text-3xl">
            {teamName}: The Report Card &amp; The Rewatch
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

          {postgame.reportCard && postgame.rewatch ? (
            <>
              <ReportCard reportCard={postgame.reportCard} />
              <Rewatch rewatch={postgame.rewatch} />
            </>
          ) : (
            <p className="mt-6 text-base italic leading-relaxed text-muted">{postgame.note ?? `Nothing to grade or rewatch for ${teamName} this week.`}</p>
          )}

          <div className="mt-6 border-t border-border pt-4">
            <PlayerSpotlight data={playerSpotlight} compact colors={spotlightColors} />
          </div>
        </div>

        <aside className="@2xl:border-l @2xl:border-border @2xl:pl-6">
          <NationalStories stories={nationalStories} />

          <p className="eyebrow mb-1 text-[10px] text-muted">Recruiting Class</p>
          <SidebarStat
            label="National Rank"
            value={teamReport.recruiting.nationalClassRank != null ? `No. ${teamReport.recruiting.nationalClassRank}` : "—"}
          />
          <SidebarStat
            label="Conference Rank"
            value={teamReport.recruiting.conferenceClassRank != null ? `No. ${teamReport.recruiting.conferenceClassRank}` : "—"}
          />
          <SidebarStat label="Commitments" value={String(teamReport.recruiting.commits.length)} />

          {teamReport.recruiting.commits.length > 0 && (
            <div className="mt-2 space-y-2">
              {teamReport.recruiting.commits.slice(0, 5).map((c) => (
                <div key={c.playerId} className="flex items-center justify-between text-xs">
                  <span className="truncate pr-2">
                    {c.name} <span className="text-muted">{c.position}</span>
                  </span>
                  <StarRow stars={c.stars} />
                </div>
              ))}
            </div>
          )}

          {teamReport.nextGame && (
            <div className="mt-6 border-t border-border pt-4">
              <p className="eyebrow mb-1 text-[10px] text-muted">Next Game</p>
              <p className="text-sm font-semibold">
                Week {teamReport.nextGame.week + 1} {teamReport.nextGame.isHome ? "vs" : "@"} {teamReport.nextGame.opponentName}
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
