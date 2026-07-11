import { NextResponse } from "next/server";
import { getPath } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const path = await getPath(id);
  if (!path) {
    return NextResponse.json({ error: "Nie znaleziono ścieżki." }, { status: 404 });
  }
  return NextResponse.json(path);
}
