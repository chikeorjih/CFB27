import { IS_DEMO, asset } from "./demo";

const STUDIO_IMAGES = ["/img/studio.png", "/img/studio2.png", "/img/studio3.png"];

// Rotates deterministically through the available studio photos so the
// Pundits Desk hero doesn't show the same shot every week. The public demo
// build uses the empty set instead (the studio shots depict real people).
export function getStudioImage(weekNumber: number): string {
  if (IS_DEMO) return asset("/img/set.jpg");
  const index = ((weekNumber - 1) % STUDIO_IMAGES.length + STUDIO_IMAGES.length) % STUDIO_IMAGES.length;
  return STUDIO_IMAGES[index];
}
