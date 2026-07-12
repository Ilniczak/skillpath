import { NextRequest, NextResponse } from "next/server";
import { LearnerProfileSchema, type LearnerProfile } from "@/lib/types";
import { generatePath } from "@/lib/pipeline";
import { savePath } from "@/lib/store";
import { rateLimit, rateLimitRefund } from "@/lib/cache";
import { getUserFromRequest, serverAuthEnabled } from "@/lib/authServer";
import { clientIp } from "@/lib/request";
import { MOCK_MODE } from "@/lib/env";

export const runtime = "nodejs";
export const maxDuration = 60;

const PATHS_PER_MONTH = Number(process.env.PATHS_PER_MONTH ?? 3);
/** circuit breaker: total real generations per day across the whole site */
const GLOBAL_PATHS_PER_DAY = Number(process.env.GLOBAL_PATHS_PER_DAY ?? 200);

export async function POST(req: NextRequest) {
  const parsed = LearnerProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Nieprawidłowy profil ucznia." }, { status: 400 });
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

  return generateAndSave(parsed.data, monthly.remaining);
}

async function generateAndSave(profile: LearnerProfile, remaining: number) {
  try {
    const path = await generatePath(profile);
    await savePath(path);
    return NextResponse.json({ id: path.id, remaining });
  } catch (err) {
    console.error("generate error", err);
    return NextResponse.json(
      { error: "Nie udało się zbudować ścieżki. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
