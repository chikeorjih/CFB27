import { access } from "node:fs/promises";
import path from "node:path";

// Looks for a week-specific hero photo at public/img/week<N>.png. Drop a new
// file in there (week3.png, week4.png, ...) and it's picked up automatically -
// no code change needed. Weeks without a matching file just get the plain
// background, exactly as before.
export async function getHeroImage(weekNumber: number): Promise<string | null> {
  const relativePath = `/img/week${weekNumber}.png`;
  const absolutePath = path.join(process.cwd(), "public", "img", `week${weekNumber}.png`);
  try {
    await access(absolutePath);
    return relativePath;
  } catch {
    return null;
  }
}
