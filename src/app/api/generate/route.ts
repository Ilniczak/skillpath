import { NextRequest, NextResponse } from "next/server";
import {
  INTERVIEW_LOGIC_VERSION,
  LearnerProfileSchema,
  type Interview,
  type LearnerProfile,
} from "@/lib/types";
import { generatePath, SparsePathError } from "@/lib/pipeline";
import { savePath } from "@/lib/store";
import { cacheGet, cacheSet, hashKey, rateLimit, rateLimitRefund } from "@/lib/cache";
import { getUserFromRequest, serverAuthEnabled } from "@/lib/authServer";
import { clientIp } from "@/lib/request";
import { MOCK_MODE } from "@/lib/env";
import { YouTubeQuotaError, secondsUntilQuotaReset } from "@/lib/youtube";

export const runtime = "nodejs";
export const maxDuration = 60;

const PATHS_PER_MONTH = Number(process.env.PATHS_PER_MONTH ?? 3);
/** circuit breaker: total real generations per day across the whole site */
const GLOBAL_PATHS_PER_DAY = Number(process.env.GLOBAL_PATHS_PER_DAY ?? 200);

/** e-mails exempt from all generation limits (comma-separated, e.g. test accounts) */
const UNLIMITED_USERS = (process.env.UNLIMITED_USERS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

function isUnlimited(email: string | null): boolean {
  return email ? UNLIMITED_USERS.includes(email.toLowerCase()) : false;
}

/** set when YouTube reports quota exhausted; expires at the next quota reset */
const QUOTA_DEAD_FLAG = "yt:quota-dead";
const QUOTA_DEAD_MSG =
  "Dzienny limit wyszukiwań YouTube jest wyczerpany — generowanie ścieżek wróci jutro rano. Twój limit nie został naliczony.";

export async function POST(req: NextRequest) {
  const parsed = LearnerProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Nieprawidłowy profil ucznia." }, { status: 400 });
  }

  // defense-in-depth: if this skill was already judged harmful/unclear by the
  // interview gate, refuse here too (covers direct API calls that skip the UI)
  const skillNorm = parsed.data.skill.trim().toLowerCase().replace(/\s+/g, " ");
  const verdict = await cacheGet<Interview>(
    `interview:${hashKey(INTERVIEW_LOGIC_VERSION, skillNorm, parsed.data.language)}`
  );
  if (verdict?.blocked) {
    return NextResponse.json(
      { error: verdict.message || "Nie mogę pomóc w tym temacie." },
      { status: 422 }
    );
  }
  if (verdict?.unclear) {
    return NextResponse.json(
      { error: verdict.message || "Nie rozumiem tego tematu." },
      { status: 422 }
    );
  }

  // demo installations (no API keys) stay open — generation costs nothing;
  // a loose IP limit only guards storage
  if (MOCK_MODE) {
    const limit = await rateLimit(`mock:${clientIp(req)}`, { limit: 20 });
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Zbyt wiele ścieżek demo na dziś. Spróbuj jutro." },
        { status: 429 }
      );
    }
    return generateAndSave(parsed.data, 0);
  }

  // fail fast while YouTube quota is dead — no Claude call, no quota charged
  if (await cacheGet(QUOTA_DEAD_FLAG)) {
    return NextResponse.json({ error: QUOTA_DEAD_MSG }, { status: 503 });
  }

  if (!serverAuthEnabled) {
    return NextResponse.json(
      { error: "Konta nie są skonfigurowane — generowanie ścieżek jest wyłączone." },
      { status: 503 }
    );
  }

  const user = await getUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      { error: "Zaloguj się, aby wygenerować ścieżkę.", authRequired: true },
      { status: 401 }
    );
  }

  // allowlisted test accounts skip the monthly (and site-wide) limits entirely
  if (isUnlimited(user.email)) {
    return generateAndSave(parsed.data, Number.MAX_SAFE_INTEGER);
  }

  // fixed calendar-month window: key carries the month, TTL only cleans up
  const month = new Date().toISOString().slice(0, 7);
  const userKey = `paths:${user.id}:${month}`;
  const monthly = await rateLimit(userKey, {
    limit: PATHS_PER_MONTH,
    windowSeconds: 32 * 24 * 60 * 60,
  });
  if (!monthly.ok) {
    return NextResponse.json(
      {
        error: `Wykorzystano limit ${monthly.limit} ścieżek w tym miesiącu. Limit odnowi się na początku kolejnego miesiąca.`,
        limit: monthly.limit,
      },
      { status: 429 }
    );
  }

  const day = new Date().toISOString().slice(0, 10);
  const global = await rateLimit(`global:paths:${day}`, {
    limit: GLOBAL_PATHS_PER_DAY,
    windowSeconds: 2 * 24 * 60 * 60,
  });
  if (!global.ok) {
    // the user's own quota shouldn't be charged for a site-wide stop
    await rateLimitRefund(userKey);
    return NextResponse.json(
      { error: "Duże obciążenie serwisu — dzienny limit generowania wyczerpany. Spróbuj jutro." },
      { status: 429 }
    );
  }

  return generateAndSave(parsed.data, monthly.remaining, userKey);
}

async function generateAndSave(
  profile: LearnerProfile,
  remaining: number,
  refundKey?: string
) {
  try {
    const path = await generatePath(profile);
    await savePath(path);
    return NextResponse.json({ id: path.id, remaining });
  } catch (err) {
    // a failed generation must not cost the user a monthly slot
    if (refundKey) await rateLimitRefund(refundKey);
    if (err instanceof YouTubeQuotaError) {
      await cacheSet(QUOTA_DEAD_FLAG, true, secondsUntilQuotaReset());
      return NextResponse.json({ error: QUOTA_DEAD_MSG }, { status: 503 });
    }
    if (err instanceof SparsePathError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    console.error("generate error", err);
    return NextResponse.json(
      { error: "Nie udało się zbudować ścieżki. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
