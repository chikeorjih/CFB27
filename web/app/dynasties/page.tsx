import Link from "next/link";
import { getManifest } from "@/lib/data";
import { DynastyManager } from "@/components/DynastyManager";
import { IS_DEMO } from "@/lib/demo";

export default async function DynastiesPage() {
  const manifest = await getManifest();

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-border bg-surface/80 px-6 py-3 lg:px-10">
        <div className="flex items-center justify-between">
          <h1 className="font-headline text-lg font-bold italic sm:text-xl">Dynasties</h1>
          <Link
            href={`/week/${manifest.currentSnapshot.snapshotId}`}
            className="font-stat text-xs font-semibold text-muted transition-colors hover:text-foreground"
          >
            ← Back
          </Link>
        </div>
      </header>
      <main className="flex w-full flex-1 flex-col gap-6 px-6 py-6 lg:px-10">
        <p className="max-w-2xl text-sm text-muted">
          Save files found in your EA Sports College Football 27 saves folder. Dynasties already archived here can be
          regenerated from their already-captured weeks - useful after a narrative/prompt change - without needing
          the live save file. Dynasties with no captured weeks yet need <code className="font-stat text-xs">npm run snapshot</code> or{" "}
          <code className="font-stat text-xs">npm run watch</code> run against them first.
        </p>
        {IS_DEMO ? (
          <p className="border border-border bg-surface p-4 text-sm text-muted">
            Save-file management runs against your local EA saves folder, so it is disabled in this static demo.
          </p>
        ) : (
          <DynastyManager />
        )}
      </main>
    </div>
  );
}
