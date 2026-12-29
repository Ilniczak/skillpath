"use client";

import { useState } from "react";
import { Check, ChevronDown, Play, Sparkles } from "lucide-react";
import { cn, formatDuration, formatViews } from "@/lib/utils";
import { YouTubeIcon } from "@/components/YouTubeIcon";
import type { VideoItem } from "@/lib/types";

export function VideoRow({
  video,
  watched,
  onToggle,
}: {
  video: VideoItem;
  watched: boolean;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("rounded-lg border bg-card transition-colors", watched && "border-success/40")}>
      <div className="flex items-center gap-3 p-3">
        <button
          onClick={onToggle}
          aria-label={watched ? "Oznacz jako nieobejrzane" : "Oznacz jako obejrzane"}
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-md border transition-colors",
            watched
              ? "border-success bg-success text-success-foreground"
              : "border-input hover:border-primary"
          )}
        >
          {watched && <Check className="size-4" />}
        </button>

        <button
          onClick={() => setOpen((o) => !o)}
          className="group relative aspect-video h-10 shrink-0 sm:h-14 overflow-hidden rounded-md bg-muted"
        >
          {video.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={video.thumbnail}
              alt=""
              className="size-full object-cover"
              loading="lazy"
            />
          ) : null}
          <span className="absolute inset-0 grid place-items-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
            <Play className="size-5 fill-white text-white" />
          </span>
        </button>

        <button onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <p className={cn("line-clamp-3 text-sm font-medium sm:line-clamp-1", watched && "text-muted-foreground line-through")}>
            {video.title}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground sm:truncate">
            {video.channel} · {formatDuration(video.durationSec)}
            {video.viewCount > 0 && ` · ${formatViews(video.viewCount)} wyśw.`}
          </p>
        </button>

        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </div>

      {open && (
        <div className="border-t p-3">
          <div className="overflow-hidden rounded-lg bg-black">
            <iframe
              className="aspect-video w-full"
              src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}`}
              title={video.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          {video.whyThisVideo && (
            <p className="mt-3 flex gap-2 text-sm text-muted-foreground">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{video.whyThisVideo}</span>
            </p>
          )}
          <a
            href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <YouTubeIcon />
            Obejrzyj na YouTube
          </a>
        </div>
      )}
    </div>
  );
}
