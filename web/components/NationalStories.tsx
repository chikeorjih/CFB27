"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { NationalStory } from "@/lib/types";

function StoryCard({ story, onOpen }: { story: NationalStory; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full cursor-pointer flex-col border border-border bg-surface-raised p-3 text-left transition-colors hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
    >
      <p className="eyebrow text-[10px] text-muted">{story.category}</p>
      <p className="mt-1 text-sm font-semibold leading-snug text-foreground group-hover:text-foreground/80">{story.headline}</p>
      <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted">{story.teaser}</p>
    </button>
  );
}

function StoryModal({ story, onClose }: { story: NationalStory; onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 py-10 sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="max-h-[80vh] overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-[10px] text-muted">{story.category}</p>
              <h3 className="font-headline mt-1 text-xl font-semibold leading-tight">{story.headline}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 cursor-pointer border border-border px-2.5 py-1 text-xs text-muted transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
            >
              Close
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {story.body.map((para, i) => (
              <p key={i} className="text-sm leading-relaxed text-foreground/90">
                {para}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Three national story cards at the top of the On10 page's right rail -
// each opens the full story in a modal on click. Lives here (not inline in
// TeamReportArticle) since the open/close state needs a client component.
export function NationalStories({ stories }: { stories: NationalStory[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const selected = stories.find((s) => s.id === openId) ?? null;

  if (stories.length === 0) return null;

  return (
    <div className="mb-6 space-y-2">
      <p className="eyebrow mb-1 text-[10px] text-muted">National Stories</p>
      {stories.map((story) => (
        <StoryCard key={story.id} story={story} onOpen={() => setOpenId(story.id)} />
      ))}
      {selected && createPortal(<StoryModal story={selected} onClose={() => setOpenId(null)} />, document.body)}
    </div>
  );
}
