import { MOCK_MODE } from "./env";
import { generateCurriculum, rerankVideos } from "./anthropic";
import { findCandidatesForModule, isLongVideo, isShortVideo } from "./youtube";
import { mockModules, mockSummary } from "./mock";
import { newPathId } from "./store";
import type { LearnerProfile, Module, Path, VideoCandidate, VideoItem } from "./types";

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
      modules: mockModules(profile.skill),
      status: "ready",
      mock: true,
    };
  }

  const curriculum = await generateCurriculum(profile);
  const filters = filtersFor(profile);
  // soft signals reused for every module's video re-ranking
  const learnerGoal = profile.goal || undefined;
  const learnerContext = profile.preferences.length
    ? profile.preferences.join("; ")
    : undefined;

  const modules: Module[] = await Promise.all(
    curriculum.modules.map(async (mod, index): Promise<Module> => {
      // quota guard: query 2 ("full course") fires only when query 1 yields no long video
      const candidates = await findCandidatesForModule(
        mod.searchQueries,
        filters,
        mod.targetDurationMin
      );
      const pickCount = Math.min(2, candidates.length);

      let videos: VideoItem[] = [];
      if (pickCount > 0) {
        // findCandidates already returns candidates ranked best-first, so if
        // the AI re-rank hiccups (occasionally returns non-JSON prose instead
        // of the requested object) we still ship the top-scored videos rather
        // than failing the whole path generation over one module.
        let picks: { youtubeId: string; whyThisVideo: string }[];
        try {
          picks = await rerankVideos(
            mod.learningGoal,
            profile.language,
            candidates,
            pickCount,
            {
              skill: profile.skill,
              difficulty: mod.difficulty,
              targetDurationMin: mod.targetDurationMin,
              learnerGoal,
              learnerContext,
            }
          );
        } catch (err) {
          console.error(`Re-ranking failed for module "${mod.title}", falling back to top-ranked candidates`, err);
          picks = fallbackPair(candidates, pickCount).map((c) => ({
            youtubeId: c.youtubeId,
            whyThisVideo: "",
          }));
        }

        const byId = new Map(candidates.map((c) => [c.youtubeId, c]));
        videos = picks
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
      }

      return {
        id: `m${index + 1}`,
        title: mod.title,
        learningGoal: mod.learningGoal,
        order: index,
        videos,
      };
    })
  );

  // drop videos that already appeared in an earlier module (dedupe across path)
  const seen = new Set<string>();
  for (const mod of modules) {
    mod.videos = mod.videos.filter((v) => {
      if (seen.has(v.youtubeId)) return false;
      seen.add(v.youtubeId);
      return true;
    });
  }

  return {
    id,
    createdAt,
    profile,
    summary: curriculum.summary,
    modules,
    status: "ready",
    mock: false,
  };
}
