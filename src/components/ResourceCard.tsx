import { ExternalLink } from "lucide-react";
import type { Resource } from "@/lib/types";

/** One grounded resource, rendered as an external link with its metadata. */
export function ResourceCard({ resource }: { resource: Resource }) {
  const { meta } = resource;
  const bits = [
    resource.source,
    meta.authors,
    meta.year ? String(meta.year) : null,
    typeof meta.citations === "number" ? `${meta.citations} cytowań` : null,
    meta.durationLabel,
    meta.publishedAt,
  ].filter(Boolean);

  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-primary/50"
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{resource.title}</span>
          <ExternalLink className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
        </p>
        {bits.length > 0 && (
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {bits.join(" · ")}
          </p>
        )}
        {resource.description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {resource.description}
          </p>
        )}
      </div>
    </a>
  );
}
