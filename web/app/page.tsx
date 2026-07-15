import { redirect } from "next/navigation";
import { getManifest } from "@/lib/data";

export default async function Home() {
  const manifest = await getManifest();
  redirect(`/week/${manifest.currentSnapshot.snapshotId}`);
}
