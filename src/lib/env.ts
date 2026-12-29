/**
 * Central place for reading server-side configuration.
 * NONE of these values are ever exposed to the browser — this module
 * must only be imported from server code (API routes / server components).
 */

export const env = {
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5",
  /** interview is a simple task — a small model keeps its per-request cost low */
  anthropicInterviewModel:
    process.env.ANTHROPIC_INTERVIEW_MODEL ?? "claude-haiku-4-5-20251001",
  youtubeKey: process.env.YOUTUBE_API_KEY ?? "",

  upstashUrl: process.env.UPSTASH_REDIS_REST_URL ?? "",
  upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN ?? "",

  /** force demo data even when keys are present (handy in dev) */
  forceMock: process.env.SKILLPATH_MOCK === "1",

  /** enable the paid Claude web-search resources (websites/blogs + series).
   *  Defaults ON when an Anthropic key is present; set to "0" to disable. */
  webSearch: (process.env.SKILLPATH_WEBSEARCH ?? "1") !== "0",
};

export const hasAnthropic = env.anthropicKey.length > 0;
export const hasYouTube = env.youtubeKey.length > 0;
export const hasRedis = env.upstashUrl.length > 0 && env.upstashToken.length > 0;

/**
 * When true, the app serves the prepared paths from demo.ts: no paid APIs, no
 * accounts and no database, even when their keys are set. next.config.ts passes
 * the same answer to the browser.
 */
export const MOCK_MODE = env.forceMock || !hasAnthropic || !hasYouTube;
