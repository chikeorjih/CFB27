import { readdir } from "node:fs/promises";
import { getManifest } from "@/lib/data";
import { defaultSavesDir, dynastyIdForFile } from "@/lib/dynasty";

// Lists EA save files found on disk (CFB27_SAVES_DIR, or the same default
// Documents path src/watch.js falls back to) and cross-references each
// against the manifest's already-archived dynasties, so the /dynasties page
// can show "N weeks captured, rerun available" vs "not yet captured" per
// file without needing to open/parse any save file itself.
export async function GET() {
  const savesDir = process.env.CFB27_SAVES_DIR || defaultSavesDir();

  let fileNames: string[] = [];
  try {
    const entries = await readdir(savesDir, { withFileTypes: true });
    fileNames = entries.filter((e) => e.isFile()).map((e) => e.name);
  } catch {
    return Response.json({ savesDir, files: [], error: "Could not read saves directory" });
  }

  const manifest = await getManifest().catch(() => null);
  const dynasties = manifest?.dynasties ?? [];

  const files = fileNames.map((fileName) => {
    const dynastyId = dynastyIdForFile(fileName);
    const known = dynasties.find((d) => d.id === dynastyId) ?? null;
    return {
      fileName,
      dynastyId,
      captured: !!known,
      weekCount: known?.weekCount ?? 0,
      dynastyName: known?.name ?? null,
    };
  });

  return Response.json({ savesDir, files });
}
