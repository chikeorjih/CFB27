import path from 'node:path';
import os from 'node:os';

export function defaultSavesDir() {
  return path.join(os.homedir(), 'Documents', 'EA SPORTS College Football 27', 'saves');
}

// Turns an arbitrary string into a filesystem/URL-safe slug - lowercased,
// non-alphanumeric runs collapsed to a single hyphen, leading/trailing
// hyphens trimmed.
export function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// The dynasty identity is the save file's own name (extension stripped,
// slugified) - not the full path, so a save file relocating on disk (a
// synced folder moving drives, the user reorganizing saves/) doesn't look
// like a new dynasty. Pure function of a string, so it's computable for a
// save file that's never been captured yet (used by the web "browse saves"
// picker to cross-reference against already-archived dynasties).
export function dynastyIdForFile(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return slugify(base);
}
