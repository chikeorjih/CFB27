"use client";

import { useEffect, useState } from "react";

interface SaveFile {
  fileName: string;
  dynastyId: string;
  captured: boolean;
  weekCount: number;
  dynastyName: string | null;
}

type RebuildState = { status: "idle" } | { status: "running" } | { status: "done"; ok: boolean; message: string };

export function DynastyManager() {
  const [files, setFiles] = useState<SaveFile[] | null>(null);
  const [savesDir, setSavesDir] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rebuildState, setRebuildState] = useState<Record<string, RebuildState>>({});

  useEffect(() => {
    fetch("/api/saves")
      .then((res) => res.json())
      .then((data) => {
        setSavesDir(data.savesDir ?? null);
        if (data.error) {
          setLoadError(data.error);
          return;
        }
        setFiles(data.files ?? []);
      })
      .catch((err) => setLoadError(err.message ?? "Failed to load save files"));
  }, []);

  async function handleRebuild(dynastyId: string) {
    setRebuildState((s) => ({ ...s, [dynastyId]: { status: "running" } }));
    try {
      const res = await fetch("/api/dynasties/rebuild", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dynastyId }),
      });
      const data = await res.json();
      setRebuildState((s) => ({
        ...s,
        [dynastyId]: { status: "done", ok: !!data.ok, message: data.ok ? "Rebuilt successfully." : data.stderr || data.error || "Rebuild failed." },
      }));
    } catch (err) {
      setRebuildState((s) => ({
        ...s,
        [dynastyId]: { status: "done", ok: false, message: err instanceof Error ? err.message : "Rebuild failed." },
      }));
    }
  }

  return (
    <div className="border border-border bg-surface">
      {savesDir && (
        <p className="border-b border-border px-4 py-2 font-stat text-[11px] text-muted">
          Watching <span className="text-foreground/80">{savesDir}</span>
        </p>
      )}

      {loadError && <p className="p-4 text-sm text-bad">{loadError}</p>}

      {!files && !loadError && <p className="p-4 text-sm text-muted">Loading save files...</p>}

      {files && files.length === 0 && !loadError && <p className="p-4 text-sm text-muted">No save files found.</p>}

      {files && files.length > 0 && (
        <ul>
          {files.map((file) => {
            const state = rebuildState[file.dynastyId] ?? { status: "idle" as const };
            return (
              <li key={file.fileName} className="flex flex-col gap-2 border-b border-border/60 px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{file.fileName}</p>
                  <p className="text-xs text-muted">
                    {file.captured
                      ? `${file.dynastyName ?? file.dynastyId} · ${file.weekCount} week${file.weekCount === 1 ? "" : "s"} archived`
                      : "Not yet captured - nothing to rerun"}
                  </p>
                  {state.status === "done" && <p className={`mt-1 text-xs ${state.ok ? "text-good" : "text-bad"}`}>{state.message}</p>}
                </div>

                {file.captured && (
                  <button
                    type="button"
                    onClick={() => handleRebuild(file.dynastyId)}
                    disabled={state.status === "running"}
                    className="shrink-0 cursor-pointer border border-border px-3 py-1.5 font-stat text-xs font-semibold text-foreground transition-colors hover:border-foreground/40 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {state.status === "running" ? "Rebuilding..." : "Rerun weeks"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
