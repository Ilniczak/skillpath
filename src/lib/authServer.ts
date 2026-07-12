import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

/**
 * Server-side Supabase auth verification. The browser attaches the user's
 * access token as `Authorization: Bearer <jwt>`; API routes call
 * getUserFromRequest to turn it into a trusted user id. Uses the same public
 * URL + anon/publishable key as the browser client — getUser() validates the
 * token against Supabase Auth, so no service-role key is needed.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const client: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

/** True when Supabase is configured and API routes can require login. */
export const serverAuthEnabled = Boolean(client);

export interface AuthedUser {
  id: string;
  email: string | null;
}

/** Resolve the request's bearer token to a verified user, or null. */
export async function getUserFromRequest(
  req: NextRequest
): Promise<AuthedUser | null> {
  if (!client) return null;
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}
