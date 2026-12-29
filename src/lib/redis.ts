import { Redis } from "@upstash/redis";
import { env, hasRedis, MOCK_MODE } from "./env";

/**
 * Shared Upstash Redis client (null when not configured, and in demo mode).
 * When null, callers fall back to an in-process store — fine for local
 * dev and a single serverless instance, but NOT durable across restarts.
 */
export const redis: Redis | null = hasRedis && !MOCK_MODE
  ? new Redis({ url: env.upstashUrl, token: env.upstashToken })
  : null;

/** Process-local fallback store shared by cache + path storage. */
type Entry = { value: unknown; expiresAt: number | null };
const mem = new Map<string, Entry>();

export const memoryStore = {
  get<T>(key: string): T | null {
    const e = mem.get(key);
    if (!e) return null;
    if (e.expiresAt !== null && e.expiresAt < Date.now()) {
      mem.delete(key);
      return null;
    }
    return e.value as T;
  },
  set(key: string, value: unknown, ttlSeconds?: number) {
    mem.set(key, {
      value,
      expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
    });
  },
  incr(key: string, ttlSeconds: number): number {
    const current = this.get<number>(key) ?? 0;
    const next = current + 1;
    // preserve existing window expiry if present
    const existing = mem.get(key);
    const expiresAt =
      existing?.expiresAt && existing.expiresAt > Date.now()
        ? existing.expiresAt
        : Date.now() + ttlSeconds * 1000;
    mem.set(key, { value: next, expiresAt });
    return next;
  },
  decr(key: string) {
    const existing = mem.get(key);
    const current = this.get<number>(key);
    if (current === null) return;
    mem.set(key, { value: current - 1, expiresAt: existing?.expiresAt ?? null });
  },
};
