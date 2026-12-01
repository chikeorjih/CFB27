import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// User-generated "focus" marks on national prospects (OnE Recruiting ->
// Prospects tab) - which recruits the user wants to prioritize next time
// they play. This is NOT build.js output: it lives under data/site/state/,
// a sibling of data/site/weeks/ that `npm run build` never writes to or
// overwrites, so marking a prospect doesn't require (and survives) a
// rebuild. Scoped per dynasty, not per week, since a recruit's row id is
// stable within a dynasty's current season but the app captures a new
// weekly snapshot folder every time.
const STATE_DIR = path.join(process.env.CFB27_SITE_DATA_DIR ?? path.join(process.cwd(), '..', 'data', 'site'), 'state');

function focusFilePath(dynastyId: string): string {
  return path.join(STATE_DIR, `${dynastyId}-focus-prospects.json`);
}

// snapshotId is always `${dynastyId}__y${year}-wk${week}` (see
// formatSnapshotId in src/lib/franchise.js) - dynastyId itself is a
// slugified string (lowercase, non-alnum collapsed to single hyphens), so
// it can never itself contain "__y", making the split unambiguous.
export function dynastyIdFromSnapshotId(snapshotId: string): string {
  return snapshotId.split('__y')[0];
}

export async function getFocusedProspectIds(dynastyId: string): Promise<number[]> {
  try {
    const raw = await readFile(focusFilePath(dynastyId), 'utf8');
    const data = JSON.parse(raw) as { recruitIds: number[] };
    return data.recruitIds ?? [];
  } catch {
    return [];
  }
}

async function saveFocusedProspectIds(dynastyId: string, recruitIds: number[]): Promise<void> {
  await mkdir(STATE_DIR, { recursive: true });
  await writeFile(focusFilePath(dynastyId), JSON.stringify({ recruitIds }), 'utf8');
}

export async function toggleFocusedProspect(dynastyId: string, recruitId: number): Promise<number[]> {
  const current = await getFocusedProspectIds(dynastyId);
  const next = current.includes(recruitId) ? current.filter((id) => id !== recruitId) : [...current, recruitId];
  await saveFocusedProspectIds(dynastyId, next);
  return next;
}
