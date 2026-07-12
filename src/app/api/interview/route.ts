import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MOCK_MODE } from "@/lib/env";
import { generateInterview } from "@/lib/anthropic";
import { mockInterview } from "@/lib/mock";
import { cacheGet, cacheSet, hashKey, rateLimit } from "@/lib/cache";
import { clientIp } from "@/lib/request";
import type { Interview } from "@/lib/types";

export const runtime = "nodejs";

const Body = z.object({
  skill: z.string().min(1).max(120),
  language: z.string().min(2).max(10).default("pl"),
});

const INTERVIEWS_PER_DAY = Number(process.env.INTERVIEWS_PER_DAY ?? 10);
const INTERVIEW_CACHE_TTL = 7 * 24 * 60 * 60;

export async function POST(req: NextRequest) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Nieprawidłowe dane wejściowe." }, { status: 400 });
  }

  if (MOCK_MODE) {
    return NextResponse.json({ ...mockInterview(body.skill), mock: true });
  }

  // the same skill yields the same questions for everyone — serve popular
  // skills from cache so they cost zero tokens (and don't count against limits)
  const skillNorm = body.skill.trim().toLowerCase().replace(/\s+/g, " ");
  const cacheKey = `interview:${hashKey(skillNorm, body.language)}`;
  const hit = await cacheGet<Interview>(cacheKey);
  if (hit) {
    return NextResponse.json({ ...hit, mock: false });
  }

  const limit = await rateLimit(`interview:${clientIp(req)}`, {
    limit: INTERVIEWS_PER_DAY,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Zbyt wiele wywiadów na dziś. Spróbuj ponownie jutro." },
      { status: 429 }
    );
  }

  try {
    const interview = await generateInterview(body.skill, body.language);
    await cacheSet(cacheKey, interview, INTERVIEW_CACHE_TTL);
    return NextResponse.json({ ...interview, mock: false });
  } catch (err) {
    console.error("interview error", err);
    return NextResponse.json(
      { error: "Nie udało się wygenerować wywiadu. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
