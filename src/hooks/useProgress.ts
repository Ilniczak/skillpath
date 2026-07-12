"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Per-path watched state persisted in localStorage; when the course is saved
 * to a profile, the page layers remote sync on top via `onChange` + `merge`.
 */
export function useProgress(
  pathId: string,
  onChange?: (watchedIds: string[]) => void
) {
  const key = `skillpath:progress:${pathId}`;
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setWatched(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, [key]);

  const persist = useCallback(
    (next: Set<string>, notify = true) => {
      setWatched(next);
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      if (notify) onChangeRef.current?.([...next]);
    },
    [key]
  );

  const toggle = useCallback(
    (videoId: string) => {
      const next = new Set(watched);
      if (next.has(videoId)) next.delete(videoId);
      else next.add(videoId);
      persist(next);
    },
    [watched, persist]
  );

  /** Union remote watched-ids into local state (no onChange echo). */
  const merge = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const next = new Set(watched);
      let changed = false;
      for (const id of ids) {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      }
      if (changed) persist(next, false);
    },
    [watched, persist]
  );

  const isWatched = useCallback((id: string) => watched.has(id), [watched]);

  return { watched, isWatched, toggle, merge, loaded, count: watched.size };
}
