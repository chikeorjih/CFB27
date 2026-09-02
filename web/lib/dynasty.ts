import path from "node:path";
import os from "node:os";

// Duplicated from ../../src/lib/paths.js rather than imported - web/ is a
// self-contained Next project that never reaches outside its own directory
// for source (see SITE_DATA_DIR in data.ts and the hero image route, both
// of which duplicate their own path constant rather than importing from
// src/). Keep these in sync by hand if the slug rules ever change.
export function defaultSavesDir() {
  return path.join(os.homedir(), "Documents", "EA SPORTS College Football 27", "saves");
}

export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function dynastyIdForFile(filePath: string) {
  const base = path.basename(filePath, path.extname(filePath));
  return slugify(base);
}
