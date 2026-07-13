import { z } from "zod";

/* ------------------------------------------------------------------ *
 *  Learner profile — the output of the AI interview                   *
 * ------------------------------------------------------------------ */

export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

/** one answered interview question, kept verbatim so the curriculum and
 *  re-ranker can interpret answers in the context of what was asked */
export const InterviewResponseSchema = z.object({
  question: z.string().max(300),
  answer: z.string().max(500),
});
export type InterviewResponse = z.infer<typeof InterviewResponseSchema>;

export const LearnerProfileSchema = z.object({
  skill: z.string().min(1).max(120),
  level: z.enum(LEVELS),
  goal: z.string().max(500).default(""),
  hoursPerWeek: z.number().int().min(1).max(80).default(5),
  language: z.string().min(2).max(10).default("pl"),
  preferences: z.array(z.string()).default([]),
  /** full transcript of answered questions (skipped ones are omitted) */
  responses: z.array(InterviewResponseSchema).default([]),
});
export type LearnerProfile = z.infer<typeof LearnerProfileSchema>;

/* ------------------------------------------------------------------ *
 *  Interview                                                          *
 * ------------------------------------------------------------------ */

export const InterviewQuestionSchema = z.object({
  id: z.string(),
  text: z.string(),
  type: z.enum(["single_select", "text"]),
  options: z.array(z.string()).default([]),
  /** which profile field this answer maps to */
  maps: z.enum(["level", "goal", "hoursPerWeek", "preferences"]),
});
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;

/** cache-key version for interview verdicts — bump to invalidate all cached
 *  interviews when validation/prompt logic changes (e.g. a new safety gate) */
export const INTERVIEW_LOGIC_VERSION = "v2-safety";

export const InterviewSchema = z.object({
  /** true when the input isn't a sensible, learnable topic (gibberish etc.) */
  unclear: z.boolean().default(false),
  /** true when the topic is harmful / illegal / dangerous and must be refused */
  blocked: z.boolean().default(false),
  /** rephrase prompt (unclear) or polite refusal (blocked) shown to the user */
  message: z.string().default(""),
  questions: z.array(InterviewQuestionSchema).max(8).default([]),
});
export type Interview = z.infer<typeof InterviewSchema>;

/* ------------------------------------------------------------------ *
 *  Curriculum — Claude produces search QUERIES, never links           *
 * ------------------------------------------------------------------ */

export const CurriculumModuleSchema = z.object({
  title: z.string(),
  learningGoal: z.string(),
  searchQueries: z.array(z.string()).min(1).max(3),
  /** English fallback queries, used when the profile language is not English
   *  and the primary (localized) search finds no on-topic material */
  searchQueriesEn: z.array(z.string()).max(3).default([]),
  targetDurationMin: z.number().int().min(5).max(600).default(60),
  difficulty: z.enum(LEVELS).default("beginner"),
});
export type CurriculumModule = z.infer<typeof CurriculumModuleSchema>;

export const CurriculumSchema = z.object({
  summary: z.string(),
  modules: z.array(CurriculumModuleSchema).min(3).max(8),
});
export type Curriculum = z.infer<typeof CurriculumSchema>;

/* ------------------------------------------------------------------ *
 *  Final path (curriculum + verified videos)                          *
 * ------------------------------------------------------------------ */

export const VideoItemSchema = z.object({
  youtubeId: z.string(),
  title: z.string(),
  channel: z.string(),
  durationSec: z.number().int().nonnegative(),
  viewCount: z.number().int().nonnegative(),
  publishedAt: z.string(),
  thumbnail: z.string().url().or(z.literal("")),
  whyThisVideo: z.string(),
});
export type VideoItem = z.infer<typeof VideoItemSchema>;

export const ModuleSchema = z.object({
  id: z.string(),
  title: z.string(),
  learningGoal: z.string(),
  order: z.number().int(),
  videos: z.array(VideoItemSchema),
});
export type Module = z.infer<typeof ModuleSchema>;

export const PathSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  profile: LearnerProfileSchema,
  summary: z.string(),
  modules: z.array(ModuleSchema),
  status: z.enum(["generating", "ready"]).default("ready"),
  mock: z.boolean().default(false),
});
export type Path = z.infer<typeof PathSchema>;

/* ------------------------------------------------------------------ *
 *  Candidate video coming back from the YouTube API (internal)        *
 * ------------------------------------------------------------------ */

export interface VideoCandidate {
  youtubeId: string;
  title: string;
  channel: string;
  description: string;
  durationSec: number;
  viewCount: number;
  publishedAt: string;
  thumbnail: string;
  embeddable: boolean;
}
