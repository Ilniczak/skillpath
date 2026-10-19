import { MOCK_MODE } from "./env";
import { generateCompendium, generateCurriculum, rerankVideos } from "./anthropic";
import { findCandidatesForModule, isLongVideo, isShortVideo } from "./youtube";
import { mockCompendium, mockModules, mockResources, mockSummary } from "./mock";
import { findArticles } from "./sources/scholar";
import { findPodcasts } from "./sources/podcasts";
import { newPathId } from "./store";
import type {
  LearnerProfile,
  Module,
  Path,
  Resource,
  ResourceGroup,
  VideoCandidate,
  VideoItem,
} from "./types";

/**
 * Eager resource groups fetched at generation time: only the free, fast,
 * keyless APIs (scholarly articles, podcasts). Web-search categories
 * (websites/series) are paid and fetched lazily on demand. A source throwing
 * must never sink the whole path — degrade that group to empty.
 */
async function buildEagerResources(profile: LearnerProfile): Promise<ResourceGroup[]> {
  const settle = async (p: Promise<Resource[]>): Promise<Resource[]> => {
    try {
      return await p;
    } catch (err) {
      console.error("Eager resource source failed", err);
      return [];
    }
  };
  const [articles, podcasts] = await Promise.all([
    settle(findArticles(profile.skill)),
    settle(findPodcasts(profile.skill, profile.language)),
  ]);
  const groups: ResourceGroup[] = [];
  if (articles.length) groups.push({ kind: "article", items: articles });
  if (podcasts.length) groups.push({ kind: "podcast", items: podcasts });
  return groups;
}

/** thrown when the finished path has too few on-topic videos to be useful —
 *  better to fail with guidance than hand the user an empty/off-topic path */
export class SparsePathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SparsePathError";
  }
}

// difficulty-aware filter thresholds
function filtersFor(profile: LearnerProfile) {
  return {
    minDurationSec: 180,
    minViews: profile.level === "advanced" ? 5_000 : 10_000,
    maxAgeYears: 8,
  };
}

/**
 * No-AI substitute for the re-ranker, mirroring its pairing rules: MAIN =
 * best-ranked long comprehensive video, COMPLEMENT = best-ranked clearly
 * shorter one. Candidates arrive ranked best-first from findCandidates.
 */
function fallbackPair(candidates: VideoCandidate[], count: number): VideoCandidate[] {
  if (count < 2 || candidates.length < 2) return candidates.slice(0, count);
  const main = candidates.find(isLongVideo) ?? candidates[0];
  const complement =
    candidates.find((c) => c !== main && isShortVideo(c) && c.durationSec < main.durationSec) ??
    candidates.find((c) => c !== main && c.durationSec <= main.durationSec * 0.5);
  return complement ? [main, complement] : [main];
}

/**
 * Orchestrates curriculum → YouTube search → hard filter → AI re-rank.
 * Modules are processed in parallel; each caps at 1 search query in MVP to
 * protect YouTube quota (see plan §5).
 */
export async function generatePath(profile: LearnerProfile): Promise<Path> {
  const id = newPathId();
  const createdAt = new Date().toISOString();

  if (MOCK_MODE) {
    return {
      id,
      createdAt,
      profile,
      summary: mockSummary(profile.skill),
      compendium: mockCompendium(profile.skill),
      modules: mockModules(profile.skill),
      resources: mockResources(profile.skill),
      status: "ready",
      mock: true,
    };
  }

  // curriculum, compendium and the free resource lookups are independent;
  // the compendium is an extra — its failure must not sink the path
  const [curriculum, compendium, eagerResources] = await Promise.all([
    generateCurriculum(profile),
    generateCompendium(profile).catch((err) => {
      console.error("Compendium generation failed", err);
      return undefined;
    }),
    buildEagerResources(profile),
  ]);
  const filters = filtersFor(profile);
  // soft signals reused for every module's video re-ranking
  const learnerGoal = profile.goal || undefined;
  const learnerContext = profile.preferences.length
    ? profile.preferences.join("; ")
    : undefined;

  // find + re-rank videos for one set of queries; returns [] when nothing fits
  const pickVideosFor = async (
    queries: string[],
    mod: (typeof curriculum.modules)[number]
  ): Promise<VideoItem[]> => {
    if (queries.length === 0) return [];
    // quota guard: query 2 ("full course") fires only when query 1 yields no long video
    const candidates = await findCandidatesForModule(queries, filters, mod.targetDurationMin);
    const pickCount = Math.min(2, candidates.length);
    if (pickCount === 0) return [];

    // findCandidates already returns candidates ranked best-first, so if the AI
    // re-rank hiccups (occasionally returns non-JSON prose) we still ship the
    // top-scored videos rather than failing the whole path over one module.
    let picks: { youtubeId: string; whyThisVideo: string }[];
    try {
      picks = await rerankVideos(mod.learningGoal, profile.language, candidates, pickCount, {
        skill: profile.skill,
        difficulty: mod.difficulty,
        targetDurationMin: mod.targetDurationMin,
        learnerGoal,
        learnerContext,
      });
    } catch (err) {
      console.error(`Re-ranking failed for module "${mod.title}", falling back to top-ranked candidates`, err);
      picks = fallbackPair(candidates, pickCount).map((c) => ({
        youtubeId: c.youtubeId,
        whyThisVideo: "",
      }));
    }

    const byId = new Map(candidates.map((c) => [c.youtubeId, c]));
    return picks
      .map((p) => {
        const c = byId.get(p.youtubeId);
        if (!c) return null;
        return {
          youtubeId: c.youtubeId,
          title: c.title,
          channel: c.channel,
          durationSec: c.durationSec,
          viewCount: c.viewCount,
          publishedAt: c.publishedAt,
          thumbnail: c.thumbnail,
          whyThisVideo:
            p.whyThisVideo || "Dobrany na podstawie trafności, popularności i dopasowania długości.",
        } satisfies VideoItem;
      })
      .filter((v): v is VideoItem => v !== null);
  };

  const rawModules: Module[] = await Promise.all(
    curriculum.modules.map(async (mod, index): Promise<Module> => {
      let videos = await pickVideosFor(mod.searchQueries, mod);
      // English fallback: niche non-English topics often have material only in
      // English — retry with the English queries before giving up on the module
      if (videos.length === 0 && profile.language !== "en" && mod.searchQueriesEn.length > 0) {
        videos = await pickVideosFor(mod.searchQueriesEn, mod);
      }
      return {
        id: `m${index + 1}`,
        title: mod.title,
        learningGoal: mod.learningGoal,
        keyPoints: mod.keyPoints,
        order: index,
        videos,
      };
    })
  );

  // drop videos that already appeared in an earlier module (dedupe across path)
  const seen = new Set<string>();
  for (const mod of rawModules) {
    mod.videos = mod.videos.filter((v) => {
      if (seen.has(v.youtubeId)) return false;
      seen.add(v.youtubeId);
      return true;
    });
  }

  // hide empty modules entirely, and refuse to ship a path that ended up mostly
  // empty (niche/untraceable topic) — fewer than 60% of modules filled fails
  const modules = rawModules.filter((m) => m.videos.length > 0);
  const required = Math.ceil(curriculum.modules.length * 0.6);
  if (modules.length < required) {
    throw new SparsePathError(
      `Nie udało się zebrać wystarczająco dobrych materiałów wideo dla „${profile.skill}”. Ten temat może być zbyt niszowy — spróbuj ogólniejszego lub bardziej popularnego sformułowania${
        profile.language === "en" ? "" : " (np. po angielsku)"
      }.`
    );
  }
  // renumber the surviving modules so the user sees a clean 1..n sequence
  modules.forEach((m, i) => {
    m.id = `m${i + 1}`;
    m.order = i;
  });

  return {
    id,
    createdAt,
    profile,
    summary: curriculum.summary,
    compendium,
    modules,
    resources: eagerResources,
    status: "ready",
    mock: false,
  };
}
