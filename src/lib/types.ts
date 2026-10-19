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
  /** 3–5 concise takeaways that make the module read like a chapter, not just a
   *  playlist — authored alongside the curriculum so no extra Claude call */
  keyPoints: z.array(z.string()).max(6).default([]),
  searchQueries: z.array(z.string()).min(1).max(3),
  /** English fallback queries, used when the profile language is not English
   *  and the primary (localized) search finds no on-topic material */
  searchQueriesEn: z.array(z.string()).max(3).default([]),
  targetDurationMin: z.number().int().min(5).max(600).default(60),
  difficulty: z.enum(LEVELS).default("beginner"),
});
export type CurriculumModule = z.infer<typeof CurriculumModuleSchema>;

/* ------------------------------------------------------------------ *
 *  Compendium — the textual knowledge layer over the video path       *
 * ------------------------------------------------------------------ */

export const KeyConceptSchema = z.object({
  term: z.string(),
  explanation: z.string(),
});
export type KeyConcept = z.infer<typeof KeyConceptSchema>;

export const CompendiumSchema = z.object({
  /** a few sentences framing the whole topic and why it matters */
  overview: z.string(),
  /** the essential vocabulary/ideas a learner must internalise */
  keyConcepts: z.array(KeyConceptSchema).max(10).default([]),
  /** short guidance on how to approach learning this skill */
  howToLearn: z.string().default(""),
});
export type Compendium = z.infer<typeof CompendiumSchema>;

export const CurriculumSchema = z.object({
  summary: z.string(),
  /** optional richer knowledge layer — folded into this same Claude call */
  compendium: CompendiumSchema.optional(),
  modules: z.array(CurriculumModuleSchema).min(3).max(8),
});
export type Curriculum = z.infer<typeof CurriculumSchema>;

/* ------------------------------------------------------------------ *
 *  Resources — real, grounded links from free APIs + web search       *
 * ------------------------------------------------------------------ */

export const RESOURCE_KINDS = ["article", "podcast", "website", "series"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const ResourceSchema = z.object({
  kind: z.enum(RESOURCE_KINDS),
  title: z.string().min(1).max(300),
  /** MUST be a real URL from a grounded source (API result or web-search hit) */
  url: z.string().url(),
  /** publisher, host, channel or author */
  source: z.string().max(200).default(""),
  description: z.string().max(600).default(""),
  meta: z
    .object({
      year: z.number().int().optional(),
      authors: z.string().max(300).optional(),
      citations: z.number().int().optional(),
      durationLabel: z.string().max(40).optional(),
      publishedAt: z.string().max(40).optional(),
    })
    .partial()
    .default({}),
});
export type Resource = z.infer<typeof ResourceSchema>;

export const ResourceGroupSchema = z.object({
  kind: z.enum(RESOURCE_KINDS),
  items: z.array(ResourceSchema).default([]),
});
export type ResourceGroup = z.infer<typeof ResourceGroupSchema>;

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
  /** chapter-style takeaways carried over from the curriculum */
  keyPoints: z.array(z.string()).default([]),
  order: z.number().int(),
  videos: z.array(VideoItemSchema),
});
export type Module = z.infer<typeof ModuleSchema>;

export const PathSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  profile: LearnerProfileSchema,
  summary: z.string(),
  /** textual knowledge layer (optional so pre-v2 stored paths still parse) */
  compendium: CompendiumSchema.optional(),
  modules: z.array(ModuleSchema),
  /** eager resource groups (articles, podcasts); lazy ones are fetched on demand */
  resources: z.array(ResourceGroupSchema).default([]),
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
