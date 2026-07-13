import { createHash } from "crypto";
import { redis, memoryStore } from "./redis";

const DAY = 60 * 60 * 24;

export function hashKey(...parts: (string | number)[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 24);
}

/* ----------------------------- generic cache ----------------------------- */

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (redis) {
    return (await redis.get<T>(key)) ?? null;
  }
  return memoryStore.get<T>(key);
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number = 7 * DAY
): Promise<void> {
  if (redis) {
    await redis.set(key, value, { ex: ttlSeconds });
    return;
  }
  memoryStore.set(key, value, ttlSeconds);
}

/** get-or-compute helper used across the pipeline */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  compute: () => Promise<T>
): Promise<T> {
  const hit = await cacheGet<T>(key);
  if (hit !== null) return hit;
  const value = await compute();
  await cacheSet(key, value, ttlSeconds);
  return value;
}

/* ------------------------------ rate limiting ----------------------------- */

export interface RateResult {
  ok: boolean;
  remaining: number;
  limit: number;
}

/**
 * Fixed-window limiter keyed by identifier (e.g. IP). Defaults to the MVP
 * paywall proxy: a handful of generations per rolling window.
 */
export async function rateLimit(
  identifier: string,
  { limit = 5, windowSeconds = DAY }: { limit?: number; windowSeconds?: number } = {}
): Promise<RateResult> {
  const key = `rl:${identifier}`;
  let count: number;
  if (redis) {
    count = await redis.incr(key);
    if (count === 1) await redis.expire(key, windowSeconds);
  } else {
    count = memoryStore.incr(key, windowSeconds);
  }
  return { ok: count <= limit, remaining: Math.max(0, limit - count), limit };
}

/**
 * Read the current usage without consuming a slot — used to gate an earlier,
 * token-spending step (the interview) on a limit only enforced later (path
 * generation), so an out-of-quota user never triggers the AI call.
 */
export async function rateLimitPeek(
  identifier: string,
  { limit = 5 }: { limit?: number } = {}
): Promise<RateResult> {
  const key = `rl:${identifier}`;
  const count = (redis ? await redis.get<number>(key) : memoryStore.get<number>(key)) ?? 0;
  return { ok: count < limit, remaining: Math.max(0, limit - count), limit };
}

/**
 * Give back one slot consumed by rateLimit — used when a later, unrelated
 * check rejects the request (e.g. the global circuit breaker) so the user's
 * own quota isn't charged for an attempt that never ran.
 */
export async function rateLimitRefund(identifier: string): Promise<void> {
  const key = `rl:${identifier}`;
  if (redis) {
    await redis.decr(key);
    return;
  }
  memoryStore.decr(key);
}
