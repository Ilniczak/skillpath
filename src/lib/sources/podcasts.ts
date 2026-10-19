import { cached, hashKey } from "../cache";
import type { Resource } from "../types";

/**
 * Podcast source — the iTunes Search API is free, keyless, and returns real
 * show pages (collectionViewUrl) with genuine artwork and metadata. No links
 * are ever invented; on failure or no hit we return [].
 */

const TTL = 60 * 60 * 24 * 7; // 7 days

interface iTunesPodcast {
  collectionName?: string;
  collectionViewUrl?: string;
  feedUrl?: string;
  artistName?: string;
  primaryGenreName?: string;
  trackCount?: number;
}

/** ISO-639-1 language → iTunes storefront country, so results match the learner. */
function countryFor(language: string): string {
  const map: Record<string, string> = {
    pl: "PL",
    en: "US",
    de: "DE",
    es: "ES",
    fr: "FR",
    it: "IT",
    pt: "PT",
    nl: "NL",
    cs: "CZ",
    uk: "UA",
  };
  return map[language.slice(0, 2).toLowerCase()] ?? "US";
}

export async function findPodcasts(
  query: string,
  language = "en",
  limit = 6
): Promise<Resource[]> {
  const country = countryFor(language);
  const key = `res:podcasts:${hashKey(query, country, limit)}`;
  return cached(key, TTL, async () => {
    const params = new URLSearchParams({
      term: query,
      media: "podcast",
      entity: "podcast",
      limit: String(limit),
      country,
    });
    const res = await fetch(`https://itunes.apple.com/search?${params}`);
    if (!res.ok) throw new Error(`iTunes ${res.status}`);
    const data = (await res.json()) as { results?: iTunesPodcast[] };
    const out: Resource[] = [];
    const seen = new Set<string>();
    for (const p of data.results ?? []) {
      const title = p.collectionName?.trim();
      const url = p.collectionViewUrl || p.feedUrl;
      if (!title || !url) continue;
      const k = url.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        kind: "podcast",
        title,
        url,
        source: p.artistName ?? "Podcast",
        description: p.primaryGenreName ?? "",
        meta: {
          ...(typeof p.trackCount === "number"
            ? { durationLabel: `${p.trackCount} odcinków` }
            : {}),
        },
      });
    }
    return out.slice(0, limit);
  });
}
