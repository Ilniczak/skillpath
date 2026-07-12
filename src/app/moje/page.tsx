"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Wordmark } from "@/components/Wordmark";
import { AuthMenu } from "@/components/AuthMenu";
import { useUser } from "@/hooks/useUser";
import { listSavedPaths, unsavePath, type SavedPathRow } from "@/lib/savedPaths";
import { formatDuration } from "@/lib/utils";

export default function MyCoursesPage() {
  const router = useRouter();
  const { user, loading, authEnabled } = useUser();
  const [rows, setRows] = useState<SavedPathRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!authEnabled || !user) {
      router.replace("/login?next=/moje");
      return;
    }
    listSavedPaths()
      .then(setRows)
      .catch((e) => setError(String(e.message ?? e)));
  }, [loading, user, authEnabled, router]);

  async function remove(id: string) {
    await unsavePath(id).catch(() => null);
    setRows((r) => r?.filter((row) => row.id !== id) ?? null);
  }

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
      <header className="mb-10 flex items-center justify-between">
        <Wordmark />
        <AuthMenu />
      </header>

      <p className="eyebrow text-primary">Twój profil</p>
      <h1 className="display mt-3 text-4xl sm:text-5xl">
        Moje <span className="font-serif font-normal italic tracking-normal">kursy</span>
      </h1>

      {error && (
        <p className="mt-8 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {!rows && !error && (
        <div className="mt-16 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Ładuję zapisane kursy…
        </div>
      )}

      {rows && rows.length === 0 && (
        <div className="mt-12 rounded-2xl border bg-card p-10 text-center">
          <p className="text-lg font-medium">Nie masz jeszcze zapisanych kursów.</p>
          <p className="mt-2 text-muted-foreground">
            Wygeneruj ścieżkę i kliknij „Zapisz w profilu”, żeby mieć ją zawsze pod ręką.
          </p>
          <Link href="/">
            <Button className="mt-6">
              Zbuduj pierwszą ścieżkę <ArrowRight />
            </Button>
          </Link>
        </div>
      )}

      <div className="mt-8 space-y-4">
        {rows?.map((row) => {
          const videos = row.data.modules.flatMap((m) => m.videos);
          const total = videos.length;
          const done = row.watched.filter((id) => videos.some((v) => v.youtubeId === id)).length;
          const pct = total ? Math.round((done / total) * 100) : 0;
          const totalSec = videos.reduce((s, v) => s + v.durationSec, 0);
          return (
            <div key={row.id} className="group rounded-2xl border bg-card p-5 transition-colors hover:border-primary/50">
              <div className="flex items-start justify-between gap-4">
                <Link href={`/path/${row.id}`} className="min-w-0 flex-1">
                  <h2 className="truncate text-xl font-semibold tracking-tight group-hover:text-primary">
                    {row.skill}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{row.summary}</p>
                </Link>
                <button
                  onClick={() => remove(row.id)}
                  aria-label="Usuń z profilu"
                  className="text-muted-foreground/50 transition-colors hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="mt-4 flex items-center gap-4">
                <Progress value={pct} className="flex-1" />
                <span className="shrink-0 text-sm text-muted-foreground">
                  {done}/{total} · {pct}%
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {row.data.modules.length} modułów · ~{formatDuration(totalSec)} materiału · zapisano{" "}
                {new Date(row.saved_at).toLocaleDateString("pl-PL")}
              </p>
            </div>
          );
        })}
      </div>
    </main>
  );
}
