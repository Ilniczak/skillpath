import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MOCK_MODE } from "@/lib/env";
import { generateInterview } from "@/lib/anthropic";
import { mockInterview } from "@/lib/mock";

export const runtime = "nodejs";

const Body = z.object({
  skill: z.string().min(1).max(120),
  language: z.string().min(2).max(10).default("pl"),
});

export async function POST(req: NextRequest) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Nieprawidłowe dane wejściowe." }, { status: 400 });
  }

  try {
    const interview = MOCK_MODE
      ? mockInterview(body.skill)
      : await generateInterview(body.skill, body.language);
    return NextResponse.json({ ...interview, mock: MOCK_MODE });
  } catch (err) {
    console.error("interview error", err);
    return NextResponse.json(
      { error: "Nie udało się wygenerować wywiadu. Spróbuj ponownie." },
      { status: 500 }
    );
  }
}
