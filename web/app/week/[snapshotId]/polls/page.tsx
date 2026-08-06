import { getPolls } from "@/lib/data";
import { Top25Board } from "@/components/Top25Board";
import { Reveal } from "@/components/Reveal";

export default async function PollsPage({ params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;
  const polls = await getPolls(snapshotId);

  return (
    <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Reveal>
          <Top25Board data={{ generatedAt: polls.generatedAt, snapshotId: polls.snapshotId, poll: "media", teams: polls.media }} glow />
        </Reveal>
        <Reveal delay={0.1}>
          <Top25Board data={{ generatedAt: polls.generatedAt, snapshotId: polls.snapshotId, poll: "coaches", teams: polls.coaches }} glow />
        </Reveal>
      </div>
    </main>
  );
}
