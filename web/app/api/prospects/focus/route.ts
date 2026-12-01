import { NextRequest } from "next/server";
import { getFocusedProspectIds, toggleFocusedProspect } from "@/lib/focusProspects";

export async function GET(request: NextRequest) {
  const dynastyId = request.nextUrl.searchParams.get("dynastyId");
  if (!dynastyId) return Response.json({ error: "dynastyId is required" }, { status: 400 });
  const recruitIds = await getFocusedProspectIds(dynastyId);
  return Response.json({ recruitIds });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { dynastyId?: string; recruitId?: number };
  if (!body.dynastyId || typeof body.recruitId !== "number") {
    return Response.json({ error: "dynastyId and recruitId are required" }, { status: 400 });
  }
  const recruitIds = await toggleFocusedProspect(body.dynastyId, body.recruitId);
  return Response.json({ recruitIds });
}
