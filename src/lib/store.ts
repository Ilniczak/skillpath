import { customAlphabet } from "nanoid";
import { redis, memoryStore } from "./redis";
import { PathSchema, type Path } from "./types";

// URL-friendly, unambiguous alphabet for short shareable IDs
const nanoid = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 10);

const PATH_TTL = 60 * 60 * 24 * 90; // 90 days

export function newPathId(): string {
  return nanoid();
}

export async function savePath(path: Path): Promise<void> {
  const key = `path:${path.id}`;
  if (redis) {
    await redis.set(key, path, { ex: PATH_TTL });
  } else {
    memoryStore.set(key, path, PATH_TTL);
  }
}

export async function getPath(id: string): Promise<Path | null> {
  const key = `path:${id}`;
  const raw = redis ? await redis.get(key) : memoryStore.get(key);
  if (!raw) return null;
  const parsed = PathSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
