import { NextRequest, NextResponse } from "next/server";
import { findWebResources, webSearchEnabled } from "@/lib/sources/websearch";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Lazily fetch the paid, web-search-backed resource groups (websites/blogs and
 * series/courses) for a topic. Keyed by (skill, language, type) inside
 * findWebResources, so repeat views — and other learners on the same topic —
 * are served from cache. skill/language come from the already-loaded path on
 * the client, so this works even after the anonymous path's Redis TTL expires.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const skill = (searchParams.get("skill") ?? "").trim();
  const lang = (searchParams.get("lang") ?? "pl").trim().slice(0, 10);

  if (type !== "website" && type !== "series") {
    return NextResponse.json({ error: "Nieznany typ zasobu." }, { status: 400 });
  }
  if (!skill) {
    return NextResponse.json({ error: "Brak tematu." }, { status: 400 });
  }
  if (!webSearchEnabled) {
    // feature off (or no key) — hand back an empty set so the UI hides the section
    return NextResponse.json({ items: [], enabled: false });
  }

  try {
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
