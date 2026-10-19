import { NextResponse } from "next/server";
import { getPath } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let path;
  try {
    path = await getPath(id);
  } catch (err) {
    // storage (Redis) unreachable — answer with JSON so the client can show it
    console.error("path read error", err);
    return NextResponse.json(
      { error: "Serwis chwilowo nie odpowiada. Spróbuj ponownie za chwilę." },
      { status: 503 }
    );
  }
  if (!path) {
    return NextResponse.json({ error: "Nie znaleziono ścieżki." }, { status: 404 });
  }
  return NextResponse.json(path);
}
