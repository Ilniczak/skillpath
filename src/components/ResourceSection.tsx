"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResourceCard } from "@/components/ResourceCard";
import { ResourceSchema, type Resource } from "@/lib/types";

interface LazyConfig {
  pathId: string;
  skill: string;
  lang: string;
  type: "website" | "series";
}

/**
 * A titled list of resources. Eager groups pass `items`; lazy groups pass
 * `lazy` and the section fetches on first "Pokaż" click. An empty result
 * hides the section entirely (matching the pipeline's no-filler stance).
 */
export function ResourceSection({
  title,
  icon: Icon,
  items,
  lazy,
}: {
  title: string;
  icon: LucideIcon;
  items?: Resource[];
  lazy?: LazyConfig;
}) {
  const [loaded, setLoaded] = useState<Resource[] | null>(items ?? null);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(!!items);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!lazy) return;
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        type: lazy.type,
        skill: lazy.skill,
        lang: lazy.lang,
      });
      const r = await fetch(`/api/path/${lazy.pathId}/resources?${params}`);
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Nie udało się pobrać.");
      const parsed = (data.items ?? [])
        .map((it: unknown) => ResourceSchema.safeParse(it))
        .filter((res: { success: boolean }) => res.success)
        .map((res: { data: Resource }) => res.data);
      setLoaded(parsed);
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
      setTried(true);
    }
  }

  // eager section that came back empty: render nothing
  if (items && items.length === 0) return null;
  // lazy section already loaded and empty: render nothing
  if (tried && loaded && loaded.length === 0 && !error) return null;

  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <Icon className="size-4 text-primary" />
        {title}
      </h2>

      {loaded && loaded.length > 0 && (
        <div className="space-y-2">
          {loaded.map((r) => (
            <ResourceCard key={r.url} resource={r} />
          ))}
        </div>
      )}

      {lazy && !loaded && !error && (
        <Button variant="outline" size="sm" onClick={load} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Icon />}
          {busy ? "Szukam…" : "Pokaż"}
        </Button>
      )}

      {error && (
        <p className="text-sm text-destructive">
          {error}{" "}
          <button onClick={load} className="underline">
            spróbuj ponownie
          </button>
        </p>
      )}
    </section>
  );
}
