"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser-side Supabase client. Uses ONLY the public URL + anon key — safe to
 * expose; row-level security (RLS) policies in Postgres are what protect the
 * data. When the env vars are absent (local dev before setup), the client is
 * null and every account feature hides itself gracefully.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey) : null;

export const authEnabled = Boolean(supabase);
