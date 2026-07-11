"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Per-path watched state persisted in localStorage (MVP).
 * v1 will sync this to Supabase behind an account.
 */
export function useProgress(pathId: string) {
  const key = `skillpath:progress:${pathId}`;
  const [watched, setWatched] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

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
    (next: Set<string>) => {
      setWatched(next);
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
    },
    [key]
  );

  const toggle = useCallback(
    (videoId: string) => {
      persist(
        (() => {
          const next = new Set(watched);
          if (next.has(videoId)) next.delete(videoId);
          else next.add(videoId);
          return next;
        })()
      );
    },
    [watched, persist]
  );

  const isWatched = useCallback((id: string) => watched.has(id), [watched]);

  return { watched, isWatched, toggle, loaded, count: watched.size };
}
