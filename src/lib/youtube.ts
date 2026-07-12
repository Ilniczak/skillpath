import { env } from "./env";
import { cached, hashKey } from "./cache";
import type { VideoCandidate } from "./types";

const SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos";
const SEARCH_TTL = 60 * 60 * 24 * 7; // 7 days — YT ToS allows metadata caching up to 30d

/** Parse ISO-8601 (PT#H#M#S) duration into seconds. */
export function parseDuration(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  const [, h, min, s] = m;
  return (Number(h) || 0) * 3600 + (Number(min) || 0) * 60 + (Number(s) || 0);
}

/** search.list → array of video IDs (cached: costs 100 quota units). */
async function searchIds(query: string, max = 12): Promise<string[]> {
  const key = `yt:search:${hashKey(query, max)}`;
  return cached(key, SEARCH_TTL, async () => {
    const params = new URLSearchParams({
      key: env.youtubeKey,
      part: "id",
      q: query,
      type: "video",
      maxResults: String(max),
      videoEmbeddable: "true",
      relevanceLanguage: "pl",
      regionCode: "PL",
      safeSearch: "moderate",
    });
    const res = await fetch(`${SEARCH_URL}?${params}`);
    if (!res.ok) throw new Error(`YouTube search failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return (data.items ?? [])
      .map((it: { id?: { videoId?: string } }) => it.id?.videoId)
      .filter(Boolean) as string[];
  });
}

/** videos.list → full details (batched up to 50 IDs for 1 quota unit). */
async function videoDetails(ids: string[]): Promise<VideoCandidate[]> {
  if (ids.length === 0) return [];
  const key = `yt:videos:${hashKey(ids.join(","))}`;
  return cached(key, SEARCH_TTL, async () => {
    const params = new URLSearchParams({
      key: env.youtubeKey,
      part: "snippet,contentDetails,statistics,status",
      id: ids.slice(0, 50).join(","),
      maxResults: "50",
    });
    const res = await fetch(`${VIDEOS_URL}?${params}`);
    if (!res.ok) throw new Error(`YouTube videos failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    return (data.items ?? []).map(
      (v: {
        id: string;
        snippet: { title: string; channelTitle: string; description: string; publishedAt: string; thumbnails?: Record<string, { url: string }> };
        contentDetails: { duration: string };
        statistics: { viewCount?: string };
        status: { embeddable?: boolean };
      }): VideoCandidate => ({
        youtubeId: v.id,
        title: v.snippet.title,
        channel: v.snippet.channelTitle,
        description: v.snippet.description ?? "",
        durationSec: parseDuration(v.contentDetails.duration),
        viewCount: Number(v.statistics.viewCount ?? 0),
        publishedAt: v.snippet.publishedAt,
        thumbnail:
          v.snippet.thumbnails?.high?.url ??
          v.snippet.thumbnails?.medium?.url ??
          v.snippet.thumbnails?.default?.url ??
          "",
        embeddable: v.status.embeddable !== false,
      })
    );
  });
}

export interface FilterOptions {
  minDurationSec?: number;
  minViews?: number;
  maxAgeYears?: number;
}

/** Hard, code-based filters (step 4 of the pipeline — no AI). */
export function hardFilter(
  candidates: VideoCandidate[],
  { minDurationSec = 180, minViews = 10_000, maxAgeYears = 8 }: FilterOptions = {}
): VideoCandidate[] {
  const cutoff = Date.now() - maxAgeYears * 365 * 24 * 60 * 60 * 1000;
  return candidates.filter(
    (c) =>
      c.embeddable &&
      c.durationSec >= minDurationSec &&
      c.viewCount >= minViews &&
      new Date(c.publishedAt).getTime() >= cutoff
  );
}

const byViews = (a: VideoCandidate, b: VideoCandidate) => b.viewCount - a.viewCount;

/** Absolute credibility floor — never surface videos below this, even as a last resort. */
const MIN_CREDIBLE_VIEWS = 1000;

/**
 * Full search → details → tiered filter for a single query.
 * Results are always sorted by view count (quality proxy) and capped, so the
 * re-ranker sees the strongest candidates first and never plain junk.
 */
export async function findCandidates(
  query: string,
  filters?: FilterOptions
): Promise<VideoCandidate[]> {
  const ids = await searchIds(query);
  const details = await videoDetails(ids);

  // 1. strict filters (preferred)
  const strict = hardFilter(details, filters).sort(byViews);
  if (strict.length >= 3) return strict.slice(0, 10);

  // 2. relaxed, but still enforcing a real quality floor (drops tiny-view /
  //    off-topic foreign clips that slip past a thin Polish result set)
  const relaxed = hardFilter(details, {
    minDurationSec: 120,
    minViews: 2000,
    maxAgeYears: (filters?.maxAgeYears ?? 8) + 4,
  }).sort(byViews);
  if (relaxed.length > 0) return relaxed.slice(0, 10);

  // 3. last resort: best embeddable videos above the credibility floor
  return details
    .filter((c) => c.embeddable && c.viewCount >= MIN_CREDIBLE_VIEWS)
    .sort(byViews)
    .slice(0, 10);
}
