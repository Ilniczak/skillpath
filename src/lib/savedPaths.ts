"use client";

import { supabase } from "./supabase";
import type { Path } from "./types";

/**
 * Saved-course operations. All queries run with the anon key from the browser;
 * RLS policies on `saved_paths` guarantee users only ever touch their own rows.
 * The full Path JSON is stored, so a saved course outlives the 90-day Redis TTL
 * of anonymous paths.
 */

export interface SavedPathRow {
  id: string;
  user_id: string;
  skill: string;
  summary: string;
  data: Path;
  watched: string[];
  saved_at: string;
}

export async function savePathToProfile(path: Path, watched: string[]): Promise<void> {
  if (!supabase) throw new Error("Auth not configured");
  const { error } = await supabase.from("saved_paths").upsert({
    id: path.id,
    skill: path.profile.skill,
    summary: path.summary,
    data: path,
    watched,
    // user_id is filled by the column default (auth.uid()) — see setup SQL
  });
  if (error) throw error;
}

export async function unsavePath(pathId: string): Promise<void> {
  if (!supabase) throw new Error("Auth not configured");
  const { error } = await supabase.from("saved_paths").delete().eq("id", pathId);
  if (error) throw error;
}

export async function listSavedPaths(): Promise<SavedPathRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("saved_paths")
    .select("id, skill, summary, data, watched, saved_at")
    .order("saved_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as SavedPathRow[];
}

export async function getSavedPath(pathId: string): Promise<SavedPathRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("saved_paths")
    .select("id, skill, summary, data, watched, saved_at")
    .eq("id", pathId)
    .maybeSingle();
  if (error) throw error;
  return (data as SavedPathRow) ?? null;
}

/** Fire-and-forget progress sync for a saved course. */
export function syncWatched(pathId: string, watched: string[]): void {
  if (!supabase) return;
  supabase
    .from("saved_paths")
    .update({ watched })
    .eq("id", pathId)
    .then(({ error }) => {
      if (error) console.error("Progress sync failed", error);
    });
}
