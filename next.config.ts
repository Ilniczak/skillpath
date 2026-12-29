import type { NextConfig } from "next";

// Demo mode, the same rule as MOCK_MODE in src/lib/env.ts. The browser needs to
// know it too, so the answer (never the keys) is built into the client bundle.
const demo =
  process.env.SKILLPATH_MOCK === "1" ||
  !process.env.ANTHROPIC_API_KEY ||
  !process.env.YOUTUBE_API_KEY;

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_DEMO: demo ? "1" : "" },
};

export default nextConfig;
