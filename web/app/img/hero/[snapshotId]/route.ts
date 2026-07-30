import { readFile } from "node:fs/promises";
import path from "node:path";

// Serves the per-week AI-generated hero image (see ../../../../../src/
// generateHeroImage.js) straight off disk from the same data/site/ output
// directory web/lib/data.ts already reads JSON from - the file isn't a
// static asset checked into web/public/ since it's generated per-week,
// not part of the repo.
const SITE_DATA_DIR = path.join(process.cwd(), "..", "data", "site");

export async function GET(_request: Request, { params }: { params: Promise<{ snapshotId: string }> }) {
  const { snapshotId } = await params;

  try {
    const bytes = await readFile(path.join(SITE_DATA_DIR, "weeks", snapshotId, "hero.jpg"));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
