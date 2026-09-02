import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.join(process.cwd(), "..");

function tail(text: string) {
  return text.trim().split("\n").slice(-20).join("\n");
}

// Triggers a scoped `node src/build.js --dynasty <id>` run - the same
// child-process-spawning pattern src/watch.js already uses for the CLI
// pipeline (execFile + cwd: REPO_ROOT), just invoked from a single explicit
// user click instead of a long-lived file watcher. No server-side queue:
// watch.js's queue exists because chokidar fires unattended async events;
// this is a one-shot request, so the double-click race is handled by
// disabling the trigger button client-side while the request is in flight.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const dynastyId = body?.dynastyId;
  if (!dynastyId || typeof dynastyId !== "string") {
    return Response.json({ ok: false, error: "dynastyId is required" }, { status: 400 });
  }

  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [path.join(REPO_ROOT, "src", "build.js"), "--dynasty", dynastyId],
      { cwd: REPO_ROOT, timeout: 5 * 60 * 1000 }
    );
    return Response.json({ ok: true, stdout: tail(stdout), stderr: tail(stderr) });
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return Response.json({ ok: false, stdout: tail(e.stdout ?? ""), stderr: tail(e.stderr ?? e.message ?? "Unknown error") }, { status: 500 });
  }
}
