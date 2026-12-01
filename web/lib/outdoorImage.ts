import { IS_DEMO, asset } from "./demo";

const OUTDOOR_IMAGES = ["/img/outdoor1.png", "/img/outdoor2.png"];

// Rotates deterministically through the available outdoor set photos so the
// Gameday Preview hero doesn't show the same shot every week. The public
// demo build uses the empty set instead (the outdoor shots depict real people).
export function getOutdoorImage(weekNumber: number): string {
  if (IS_DEMO) return asset("/img/set.jpg");
  const index = ((weekNumber - 1) % OUTDOOR_IMAGES.length + OUTDOOR_IMAGES.length) % OUTDOOR_IMAGES.length;
  return OUTDOOR_IMAGES[index];
}
