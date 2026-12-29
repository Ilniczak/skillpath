import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MOCK_MODE } from "@/lib/env";
import { generateInterview } from "@/lib/anthropic";
import { DEMO_TOPIC_MISSING, demoInterview } from "@/lib/demo";
import { findDemoTopic } from "@/lib/demoTopics";
import { cacheGet, cacheSet, hashKey, rateLimit } from "@/lib/cache";
import { isUnlimited, peekMonthlyPaths } from "@/lib/quota";
import { getUserFromRequest, serverAuthEnabled } from "@/lib/authServer";
import { clientIp } from "@/lib/request";
import { INTERVIEW_LOGIC_VERSION, type Interview } from "@/lib/types";

export const runtime = "nodejs";

const Body = z.object({
  skill: z.string().min(1).max(120),
  language: z.string().min(2).max(10).default("pl"),
});

const INTERVIEWS_PER_DAY = Number(process.env.INTERVIEWS_PER_DAY ?? 10);
const INTERVIEW_CACHE_TTL = 7 * 24 * 60 * 60;

const UNCLEAR_MSG =
  "Nie rozumiem tego tematu. Wpisz konkretną umiejętność, której chcesz się nauczyć — np. „montaż wideo w DaVinci Resolve” albo „podstawy Pythona”.";
const BLOCKED_MSG =
  "Nie mogę pomóc w tym temacie. Wybierz umiejętność, której chcesz się bezpiecznie nauczyć.";
const QUOTA_MSG =
  "Wykorzystałeś limit ścieżek w tym miesiącu. Wywiad nie ruszy, bo i tak nie dałoby się zbudować ścieżki — limit odnowi się na początku kolejnego miesiąca.";

/** cheap first pass for obvious junk so we never spend a token on it */
function looksLikeJunk(s: string): boolean {
  const t = s.trim();
  if (t.length < 2) return true;
  if (!/\p{L}/u.test(t)) return true; // no letters at all (only digits/symbols)
  if (/^(.)\1+$/u.test(t.replace(/\s/g, ""))) return true; // one repeated char
  return false;
}

export async function POST(req: NextRequest) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Nieprawidłowe dane wejściowe." }, { status: 400 });
  }

  // reject obvious gibberish immediately — no AI call, no cache, no limit spent
  if (looksLikeJunk(body.skill)) {
    return NextResponse.json({ error: UNCLEAR_MSG, unclear: true }, { status: 422 });
  }

  // don't burn tokens on the interview if the logged-in user has already used
  // up their monthly path quota — they couldn't generate a path anyway. Peek
  // only (no slot consumed); unlimited/test accounts and demo mode skip this.
  if (!MOCK_MODE && serverAuthEnabled) {
    const user = await getUserFromRequest(req);
    if (user && !isUnlimited(user.email)) {
      const monthly = await peekMonthlyPaths(user.id);
      if (!monthly.ok) {
        return NextResponse.json({ error: QUOTA_MSG, quotaExhausted: true }, { status: 429 });
      }
    }
  }

  if (MOCK_MODE) {
    const topic = findDemoTopic(body.skill);
    if (!topic) {
      return NextResponse.json({ error: DEMO_TOPIC_MISSING, unclear: true }, { status: 422 });
    }
    return NextResponse.json({ ...demoInterview(topic.label), mock: true });
  }

  // the same skill yields the same questions for everyone — serve popular
  // skills from cache so they cost zero tokens (and don't count against limits)
  const skillNorm = body.skill.trim().toLowerCase().replace(/\s+/g, " ");
  // bump the version tag whenever validation/prompt logic changes so stale
  // verdicts (e.g. cached before the safety gate existed) don't slip through —
  // KEEP IN SYNC with /api/generate
  const cacheKey = `interview:${hashKey(INTERVIEW_LOGIC_VERSION, skillNorm, body.language)}`;
  const hit = await cacheGet<Interview>(cacheKey);
  if (hit) {
    if (hit.blocked) {
      return NextResponse.json(
        { error: hit.message || BLOCKED_MSG, blocked: true },
        { status: 422 }
      );
    }
    if (hit.unclear) {
      return NextResponse.json(
        { error: hit.message || UNCLEAR_MSG, unclear: true },
        { status: 422 }
      );
    }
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

    // cache every verdict (a repeated blocked/gibberish query then costs nothing)
    await cacheSet(cacheKey, interview, INTERVIEW_CACHE_TTL);

    if (interview.blocked) {
      return NextResponse.json(
        { error: interview.message || BLOCKED_MSG, blocked: true },
        { status: 422 }
      );
    }
    if (interview.unclear) {
      return NextResponse.json(
        { error: interview.message || UNCLEAR_MSG, unclear: true },
        { status: 422 }
      );
    }
    if (interview.questions.length === 0) {
      // model returned neither a rejection nor questions — treat as a soft error
      return NextResponse.json(
        { error: "Nie udało się przygotować pytań. Spróbuj ponownie." },
        { status: 500 }
      );
    }
    return NextResponse.json({ ...interview, mock: false });
  } catch (err) {
    console.error("interview error", err);
    return NextResponse.json(
      { error: "Nie udało się wygenerować wywiadu. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
