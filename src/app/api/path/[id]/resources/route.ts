import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/cache";
import { clientIp } from "@/lib/request";
import {
  findWebResources,
  peekWebResources,
  webSearchEnabled,
} from "@/lib/sources/websearch";

export const runtime = "nodejs";
export const maxDuration = 60;

/** uncached searches allowed per IP per day */
const WEB_SEARCHES_PER_DAY = Number(process.env.WEB_SEARCHES_PER_DAY ?? 10);
/** circuit breaker: uncached searches per day across the whole site */
const GLOBAL_WEB_SEARCHES_PER_DAY = Number(
  process.env.GLOBAL_WEB_SEARCHES_PER_DAY ?? 100
);

// same bounds as LearnerProfileSchema — this text goes into a paid prompt
const Query = z.object({
  type: z.enum(["website", "series"]),
  skill: z.string().trim().min(1).max(120),
  lang: z.string().trim().regex(/^[a-z]{2}(-[a-z]{2,8})?$/i).default("pl"),
});

/**
 * Lazily fetch the paid, web-search-backed resource groups (websites/blogs and
 * series/courses) for a topic. Keyed by (skill, language, type) inside
 * findWebResources, so repeat views — and other learners on the same topic —
 * are served from cache. skill/language come from the already-loaded path on
 * the client, so this works even after the anonymous path's Redis TTL expires.
 *
 * Because those values come from the client and every cache miss costs money,
 * misses are capped per IP and per day for the whole site. Cached results are
 * free and never count.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const parsed = Query.safeParse({
    type: searchParams.get("type"),
    skill: searchParams.get("skill"),
    lang: searchParams.get("lang") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Nieprawidłowe zapytanie." }, { status: 400 });
  }
  const { type, skill, lang } = parsed.data;
  if (!webSearchEnabled) {
    // feature off (or no key) — hand back an empty set so the UI hides the section
    return NextResponse.json({ items: [], enabled: false });
  }

  try {
    const hit = await peekWebResources(skill, lang, type);
    if (hit) return NextResponse.json({ items: hit, enabled: true });

    const perIp = await rateLimit(`web:${clientIp(req)}`, {
      limit: WEB_SEARCHES_PER_DAY,
    });
    const day = new Date().toISOString().slice(0, 10);
    // the site-wide counter only moves for requests that pass the IP limit,
    // so one visitor cannot use up everyone else's allowance
    const allowed =
      perIp.ok &&
      (
        await rateLimit(`global:web:${day}`, {
          limit: GLOBAL_WEB_SEARCHES_PER_DAY,
          windowSeconds: 2 * 24 * 60 * 60,
        })
      ).ok;
    if (!allowed) {
      return NextResponse.json(
        { error: "Limit wyszukiwań na dziś jest wyczerpany. Spróbuj jutro." },
        { status: 429 }
      );
    }

    const items = await findWebResources(skill, lang, type);
    return NextResponse.json({ items, enabled: true });
  } catch (err) {
    console.error("web resources error", err);
    return NextResponse.json(
      { error: "Nie udało się pobrać zasobów. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
