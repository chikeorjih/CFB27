import { IS_DEMO } from "./demo";

// Photo pools for the four fixed personas, keyed by their persona id
// (PunditTake.id / RecapShowLine.personaId - same id space in both). More
// than one photo per persona rotates weekly (see getPunditPhoto) rather
// than showing the same shot every week; a persona with only one photo just
// always resolves to that one.
const PUNDIT_PHOTOS: Record<string, string[]> = {
  analyst: ["/img/rece1.jpg", "/img/rece2.jpg", "/img/rece3.jpg"],
  trenches: ["/img/marcus1.jpg", "/img/marcus2.jpg", "/img/marcus3.jpg"],
  skeptic: ["/img/paul1.jpg", "/img/paul2.jpg", "/img/paul3.jpg"],
  insider: ["/img/desmond1.jpg", "/img/desmond2.jpg", "/img/desmond3.jpg"],
};

// Deterministically rotates through a persona's photo pool by week number -
// same shape as getStudioImage in studioImage.ts - so the same week always
// renders the same photo (stable across re-renders/reloads) but consecutive
// weeks don't repeat the same shot back to back when more than one exists.
export function getPunditPhoto(personaId: string, weekNumber: number): string | null {
  // The public demo build renders fictional personas, so no headshots -
  // every caller already falls back to an initials badge on null.
  if (IS_DEMO) return null;
  const pool = PUNDIT_PHOTOS[personaId];
  if (!pool || pool.length === 0) return null;
  const index = (((weekNumber - 1) % pool.length) + pool.length) % pool.length;
  return pool[index];
}
