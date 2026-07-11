import { NextRequest, NextResponse } from "next/server";
import { LearnerProfileSchema } from "@/lib/types";
import { generatePath } from "@/lib/pipeline";
import { savePath } from "@/lib/store";
import { rateLimit } from "@/lib/cache";

export const runtime = "nodejs";
export const maxDuration = 60;

function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0].trim() || req.headers.get("x-real-ip") || "anon";
}

const FREE_PATHS_PER_DAY = Number(process.env.FREE_PATHS_PER_DAY ?? 5);

export async function POST(req: NextRequest) {
  const parsed = LearnerProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Nieprawidłowy profil ucznia." }, { status: 400 });
  }

  // MVP paywall proxy: rate limit generations per IP
  const limit = await rateLimit(clientIp(req), { limit: FREE_PATHS_PER_DAY });
  if (!limit.ok) {
    return NextResponse.json(
      {
        error: "Wykorzystano darmowy limit ścieżek na dziś. Wróć jutro lub przejdź na Pro.",
        limit: limit.limit,
      },
      { status: 429 }
    );
  }

  try {
    const path = await generatePath(parsed.data);
    await savePath(path);
    return NextResponse.json({ id: path.id, remaining: limit.remaining });
  } catch (err) {
    console.error("generate error", err);
    return NextResponse.json(
      { error: "Nie udało się zbudować ścieżki. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
