"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO } from "./demoTopics";

/**
 * Browser-side Supabase client. Uses ONLY the public URL + anon key — safe to
 * expose; row-level security (RLS) policies in Postgres are what protect the
 * data. When the env vars are absent or the site runs as a demo, the client is
 * null and every account feature hides itself gracefully.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Supabase migrated key naming: older projects expose an "anon" JWT, newer
// dashboards a "publishable" key (sb_publishable_…). Both are public
// browser-safe keys and supabase-js accepts either — support both names.
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey && !DEMO ? createClient(url, anonKey) : null;

export const authEnabled = Boolean(supabase);
