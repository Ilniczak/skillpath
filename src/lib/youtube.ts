import { env } from "./env";
import { cached, hashKey } from "./cache";
import type { VideoCandidate } from "./types";

const SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos";
const SEARCH_TTL = 60 * 60 * 24 * 7; // 7 days — YT ToS allows metadata caching up to 30d

/** Thrown when the daily YouTube API quota is exhausted (resets midnight PT). */
export class YouTubeQuotaError extends Error {
  constructor() {
    super("YouTube daily quota exceeded");
    this.name = "YouTubeQuotaError";
  }
}

/** Seconds until the next YouTube quota reset (midnight PT ≈ 07:00 UTC), +10 min buffer. */
export function secondsUntilQuotaReset(): number {
  const now = new Date();
  const reset = new Date(now);
  reset.setUTCHours(7, 10, 0, 0);
  if (reset <= now) reset.setUTCDate(reset.getUTCDate() + 1);
  return Math.ceil((reset.getTime() - now.getTime()) / 1000);
}

function throwYouTubeError(kind: string, status: number, body: string): never {
  if ((status === 403 || status === 429) && /quota|rate.?limit/i.test(body)) {
    throw new YouTubeQuotaError();
  }
  throw new Error(`YouTube ${kind} failed: ${status} ${body}`);
}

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
    if (!res.ok) throwYouTubeError("search", res.status, await res.text());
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
    if (!res.ok) throwYouTubeError("videos", res.status, await res.text());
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

/** Absolute credibility floor — never surface videos below this, even as a last resort. */
const MIN_CREDIBLE_VIEWS = 1000;

/* ------------------------------- scoring ------------------------------- */
/*
 * search.list's own ranking mixes relevance signals we can't see, so once we
 * have full details we re-rank candidates ourselves before capping the list
 * that gets sent to the (paid, token-limited) AI re-ranker. Sorting by view
 * count alone previously meant a genuinely relevant video with modest views
 * could be cut before Claude ever saw it, and foreign-language filler with
 * a big view count could crowd out better-fitting Polish content.
 */

const POLISH_STOPWORDS = new Set([
  "i", "w", "na", "do", "jest", "się", "nie", "to", "dla", "oraz", "żeby",
  "może", "jak", "co", "po", "od", "za", "już", "tylko", "bardzo", "tego",
  "tej", "tym", "aby", "przez", "też", "będzie", "czy", "ale", "jego", "są",
]);

/** Soft 0–1 signal that a title/description is Polish (diacritics or stopword density). */
function polishness(text: string): number {
  const lower = text.toLowerCase();
  if (/[ąćęłńóśźż]/.test(lower)) return 1;
  const words = lower.match(/\p{L}+/gu) ?? [];
  if (words.length === 0) return 0;
  const hits = words.filter((w) => POLISH_STOPWORDS.has(w)).length;
  return hits / words.length > 0.08 ? 1 : 0;
}

/** 0–1 relevance: how many significant query terms appear in title (weighted) / description. */
function relevance(candidate: VideoCandidate, queryTerms: string[]): number {
  if (queryTerms.length === 0) return 0.5;
  const title = candidate.title.toLowerCase();
  const desc = candidate.description.toLowerCase();
  let hits = 0;
  for (const term of queryTerms) {
    if (title.includes(term)) hits += 2;
    else if (desc.includes(term)) hits += 1;
  }
  return Math.min(1, hits / (queryTerms.length * 2));
}

/** 0–1 duration fit: 1 when close to the module's target length, decays gently past ~2–4x off. */
function durationFit(durationSec: number, targetMinutes?: number): number {
  if (!targetMinutes || targetMinutes <= 0) return 0.5;
  const ratio = Math.max(durationSec / 60, 0.5) / targetMinutes;
  const logRatio = Math.log2(ratio);
  return Math.max(0, 1 - Math.abs(logRatio) / 2.5);
}

/** 0–1 popularity signal, log-scaled against the strongest candidate in this batch. */
function viewScore(viewCount: number, maxViews: number): number {
  if (maxViews <= 0) return 0;
  return Math.log10(viewCount + 1) / Math.log10(maxViews + 1);
}

function significantTerms(query: string): string[] {
  return query
    .toLowerCase()
    .match(/\p{L}+/gu)
    ?.filter((w) => w.length > 2) ?? [];
}

function rankByScore(
  candidates: VideoCandidate[],
  query: string,
  targetDurationMin?: number
): VideoCandidate[] {
  const queryTerms = significantTerms(query);
  const maxViews = Math.max(0, ...candidates.map((c) => c.viewCount));
  return [...candidates]
    .map((c) => ({
      candidate: c,
      score:
        relevance(c, queryTerms) * 0.4 +
        durationFit(c.durationSec, targetDurationMin) * 0.25 +
        polishness(`${c.title} ${c.description}`) * 0.15 +
        viewScore(c.viewCount, maxViews) * 0.2,
    }))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.candidate);
}

/* ------------------------- duration-role thresholds ------------------------- */
/*
 * Each module ideally pairs a MAIN video (long, comprehensive — a full
 * course/lecture) with a COMPLEMENT (short summary/exercise). These bounds
 * classify candidates into those roles; the exports are reused by the
 * pipeline's no-AI fallback so both selection paths share one definition.
 */
export const LONG_VIDEO_MIN_SEC = 45 * 60;
export const SHORT_VIDEO_MAX_SEC = 30 * 60;

export const isLongVideo = (c: VideoCandidate) => c.durationSec >= LONG_VIDEO_MIN_SEC;
export const isShortVideo = (c: VideoCandidate) => c.durationSec <= SHORT_VIDEO_MAX_SEC;

/**
 * Cap the ranked list while guaranteeing duration diversity: at least two
 * long (comprehensive) and two short (summary/exercise) candidates survive
 * whenever they exist at all, so the AI re-ranker always has material to
 * build a complementary long+short pair instead of two near-duplicates.
 */
function capWithDurationMix(ranked: VideoCandidate[], cap = 10): VideoCandidate[] {
  if (ranked.length <= cap) return ranked;
  const head = ranked.slice(0, cap);
  const tail = ranked.slice(cap);

  for (const [pred, other] of [
    [isLongVideo, isShortVideo],
    [isShortVideo, isLongVideo],
  ] as const) {
    let have = head.filter(pred).length;
    for (const c of tail) {
      if (have >= 2) break;
      if (!pred(c)) continue;
      // evict the lowest-ranked head item that is neither the kind we're
      // adding nor one of the other bucket's protected minimum
      for (let i = head.length - 1; i >= 0; i--) {
        const h = head[i];
        if (pred(h)) continue;
        if (other(h) && head.filter(other).length <= 2) continue;
        head.splice(i, 1);
        head.push(c);
        have++;
        break;
      }
    }
  }
  return head;
}

/**
 * Full search → details → tiered filter for a single query.
 * Candidates are scored (relevance + duration fit + soft PL preference +
 * popularity) rather than sorted by views alone, so the AI re-ranker sees
 * the best-fitting videos first instead of just the most-viewed ones.
 */
export async function findCandidates(
  query: string,
  filters?: FilterOptions,
  targetDurationMin?: number
): Promise<VideoCandidate[]> {
  const ids = await searchIds(query);
  const details = await videoDetails(ids);
  const rank = (list: VideoCandidate[]) => rankByScore(list, query, targetDurationMin);

  // 1. strict filters (preferred)
  const strict = rank(hardFilter(details, filters));
  if (strict.length >= 3) return capWithDurationMix(strict);

  // 2. relaxed, but still enforcing a real quality floor (drops tiny-view /
  //    off-topic foreign clips that slip past a thin Polish result set)
  const relaxed = rank(
    hardFilter(details, {
      minDurationSec: 120,
      minViews: 2000,
      maxAgeYears: (filters?.maxAgeYears ?? 8) + 4,
    })
  );
  if (relaxed.length > 0) return capWithDurationMix(relaxed);

  // 3. last resort: best embeddable videos above the credibility floor
  return capWithDurationMix(
    rank(details.filter((c) => c.embeddable && c.viewCount >= MIN_CREDIBLE_VIEWS))
  );
}

/**
 * Module-level candidate search. Query 1 is topic-specific; query 2 (authored
 * by the curriculum step as a "full course" query) fires ONLY when the first
 * pool has no long comprehensive video — so a module whose niche lacks long
 * courses gets a second chance at a proper MAIN video, while modules already
 * covered pay no extra quota (search.list costs 100 units).
 */
export async function findCandidatesForModule(
  queries: string[],
  filters?: FilterOptions,
  targetDurationMin?: number
): Promise<VideoCandidate[]> {
  const primary = await findCandidates(queries[0], filters, targetDurationMin);
  if (queries.length < 2 || primary.some(isLongVideo)) return primary;

  let secondary: VideoCandidate[] = [];
  try {
    secondary = await findCandidates(queries[1], filters, targetDurationMin);
  } catch (err) {
    // a failed follow-up search must never cost us the module
    console.error(`Course-query search failed for "${queries[1]}"`, err);
  }
  if (secondary.length === 0) return primary;

  const seen = new Set(primary.map((c) => c.youtubeId));
  const merged = [...primary, ...secondary.filter((c) => !seen.has(c.youtubeId))];
  return capWithDurationMix(rankByScore(merged, queries.join(" "), targetDurationMin));
}
