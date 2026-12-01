import { redirect } from "next/navigation";
import { getManifest } from "@/lib/data";
import { IS_DEMO, asset } from "@/lib/demo";

export default async function Home() {
  const manifest = await getManifest();
  const target = `/week/${manifest.currentSnapshot.snapshotId}`;

  // A static export has no server to issue a redirect, so the demo build
  // ships a tiny page that forwards in the browser instead.
  if (IS_DEMO) {
    const href = asset(`${target}/`);
    return (
      <main className="flex flex-1 items-center justify-center p-10 text-sm text-muted">
        <meta httpEquiv="refresh" content={`0;url=${href}`} />
        <a href={href} className="underline">
          Open the latest week →
        </a>
      </main>
    );
  }

  redirect(target);
}
