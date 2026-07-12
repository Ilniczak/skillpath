import { MOCK_MODE } from "./env";
import { generateCurriculum, rerankVideos } from "./anthropic";
import { findCandidates } from "./youtube";
import { mockModules, mockSummary } from "./mock";
import { newPathId } from "./store";
import type { LearnerProfile, Module, Path, VideoItem } from "./types";

// difficulty-aware filter thresholds
function filtersFor(profile: LearnerProfile) {
  return {
    minDurationSec: 180,
    minViews: profile.level === "advanced" ? 5_000 : 10_000,
    maxAgeYears: 8,
  };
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

  const modules: Module[] = await Promise.all(
    curriculum.modules.map(async (mod, index): Promise<Module> => {
      // MVP quota guard: one search query per module
      const query = mod.searchQueries[0];
      const candidates = await findCandidates(query, filters);

      let videos: VideoItem[] = [];
      if (candidates.length > 0) {
        const picks = await rerankVideos(
          mod.learningGoal,
          profile.language,
          candidates,
          Math.min(2, candidates.length)
        );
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
              whyThisVideo: p.whyThisVideo,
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
