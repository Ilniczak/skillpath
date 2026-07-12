import type { NextRequest } from "next/server";

/** Best-effort client IP for rate limiting (trustworthy behind Vercel/proxy). */
export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0].trim() || req.headers.get("x-real-ip") || "anon";
}
