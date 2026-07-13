import { rateLimit, rateLimitPeek, type RateResult } from "./cache";

/**
 * Monthly path-generation quota, shared by the generate route (which consumes a
 * slot) and the interview route (which only peeks, to avoid spending tokens on
 * a user who can't generate anyway). Keep the key format in one place so the
 * two routes never drift apart.
 */

export const PATHS_PER_MONTH = Number(process.env.PATHS_PER_MONTH ?? 3);

/** fixed calendar-month window; TTL just cleans up stale counters */
const WINDOW_SECONDS = 32 * 24 * 60 * 60;

/** e-mails exempt from all generation limits (comma-separated, e.g. test accounts) */
const UNLIMITED_USERS = (process.env.UNLIMITED_USERS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export function isUnlimited(email: string | null): boolean {
  return email ? UNLIMITED_USERS.includes(email.toLowerCase()) : false;
}

/** monthly rate-limit key for a user; the month tag makes it self-expiring */
export function monthlyPathsKey(userId: string): string {
  const month = new Date().toISOString().slice(0, 7);
  return `paths:${userId}:${month}`;
}

/** consume one monthly slot (called when a path is actually generated) */
export function consumeMonthlyPath(userId: string): Promise<RateResult> {
  return rateLimit(monthlyPathsKey(userId), {
    limit: PATHS_PER_MONTH,
    windowSeconds: WINDOW_SECONDS,
  });
}

/** check remaining monthly slots WITHOUT consuming one */
export function peekMonthlyPaths(userId: string): Promise<RateResult> {
  return rateLimitPeek(monthlyPathsKey(userId), { limit: PATHS_PER_MONTH });
}
