"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  GraduationCap,
  Globe,
  Lightbulb,
  Loader2,
  Mic,
  Newspaper,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/Wordmark";
import { AuthMenu } from "@/components/AuthMenu";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { VideoRow } from "@/components/VideoRow";
import { ResourceSection } from "@/components/ResourceSection";
import { YouTubeIcon } from "@/components/YouTubeIcon";
import { useProgress } from "@/hooks/useProgress";
import { useUser } from "@/hooks/useUser";
import {
  getSavedPath,
  savePathToProfile,
  syncWatched,
  unsavePath,
} from "@/lib/savedPaths";
import { formatDuration } from "@/lib/utils";
import type { Level, Path } from "@/lib/types";

const LEVEL_LABELS: Record<Level, string> = {
  beginner: "początkujący",
  intermediate: "średni",
  advanced: "zaawansowany",
};

export default function PathPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: userLoading, authEnabled } = useUser();
  const [path, setPath] = useState<Path | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const savedRef = useRef(false);
  savedRef.current = saved;

  // saved courses sync progress to the profile (fire-and-forget)
  const onProgressChange = useCallback(
    (ids: string[]) => {
      if (savedRef.current) syncWatched(id, ids);
    },
    [id]
  );
  const { isWatched, toggle, merge, count } = useProgress(id, onProgressChange);
  const [copied, setCopied] = useState(false);

  // load the path: Redis first; for logged-in users a saved copy is the
  // fallback, so a saved course outlives the anonymous 90-day TTL
  useEffect(() => {
    if (userLoading) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/path/${id}`);
        if (r.ok) {
          if (!cancelled) setPath(await r.json());
          return;
        }
        const fallback = user ? await getSavedPath(id).catch(() => null) : null;
        if (fallback && !cancelled) {
          setPath(fallback.data);
          return;
        }
        // a crashed route may answer with an empty/non-JSON body
        const data = await r.json().catch(() => ({}));
        throw new Error(
          data.error ??
            (r.status >= 500
              ? "Serwis chwilowo nie odpowiada. Spróbuj ponownie za chwilę."
              : "Nie znaleziono ścieżki")
        );
      } catch (e) {
        if (!cancelled) setError(String((e as Error).message ?? e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, user, userLoading]);

  // check saved state + pull remote progress into local
  useEffect(() => {
    if (!user) {
      setSaved(false);
      return;
    }
    getSavedPath(id)
      .then((row) => {
        if (row) {
          setSaved(true);
          merge(row.watched);
        }
      })
      .catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, id]);

  async function toggleSave() {
    if (!path) return;
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/path/${id}`)}`);
      return;
    }
    setSaveBusy(true);
    try {
      if (saved) {
        await unsavePath(id);
        setSaved(false);
      } else {
        await savePathToProfile(path, [...(await currentWatched())]);
        setSaved(true);
      }
    } catch (e) {
      console.error("save toggle failed", e);
    } finally {
      setSaveBusy(false);
    }
  }

  async function currentWatched(): Promise<string[]> {
    try {
      return JSON.parse(localStorage.getItem(`skillpath:progress:${id}`) ?? "[]");
    } catch {
      return [];
    }
  }

  const allVideos = useMemo(
    () => path?.modules.flatMap((m) => m.videos) ?? [],
    [path]
  );
  const total = allVideos.length;
  const totalSeconds = useMemo(
    () => allVideos.reduce((s, v) => s + v.durationSec, 0),
    [allVideos]
  );
  const pct = total ? Math.round((count / total) * 100) : 0;

  function share() {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const watchAllUrl =
    allVideos.length > 0
      ? `https://www.youtube.com/watch_videos?video_ids=${allVideos
          .map((v) => v.youtubeId)
          .join(",")}`
      : null;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
      <header className="mb-8 flex items-center justify-between gap-3">
        <Wordmark />
        <div className="flex items-center gap-3">
          <AuthMenu />
          {authEnabled && path && (
            <Button
              variant={saved ? "secondary" : "outline"}
              size="sm"
              onClick={toggleSave}
              disabled={saveBusy}
            >
              {saveBusy ? (
                <Loader2 className="animate-spin" />
              ) : saved ? (
                <BookmarkCheck className="text-success" />
              ) : (
                <BookmarkPlus />
              )}
              {saved ? "Zapisany" : "Zapisz w profilu"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={share}>
            {copied ? <Check /> : <Share2 />}
            {copied ? "Skopiowano" : "Udostępnij"}
          </Button>
        </div>
      </header>

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error} ·{" "}
          <Link href="/" className="underline">
            wróć na stronę główną
          </Link>
        </div>
      )}

      {!path && !error && <PathSkeleton />}

      {path && (
        <>
          {path.mock && (
            <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
              <strong>To jest demo.</strong> Filmy są prawdziwe, ale ścieżka powstała
              wcześniej, więc Twoje odpowiedzi jej nie zmieniły. Pełna wersja układa ją od
              nowa dla każdej osoby.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{LEVEL_LABELS[path.profile.level]}</Badge>
            <Badge variant="secondary">{path.profile.hoursPerWeek} h / tydzień</Badge>
            <Badge variant="secondary">~{formatDuration(totalSeconds)} materiału</Badge>
          </div>

          <h1 className="display mt-3 text-4xl sm:text-5xl">{path.profile.skill}</h1>
          <p className="mt-2 text-muted-foreground">{path.summary}</p>

          <div className="mt-6 rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">Twój postęp</span>
              <span className="text-muted-foreground">
                {count} z {total} obejrzanych · {pct}%
              </span>
            </div>
            <Progress value={pct} className="mt-3" />
            {watchAllUrl && (
              <a href={watchAllUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm" className="mt-4">
                  <YouTubeIcon /> Otwórz całość w YouTube
                </Button>
              </a>
            )}
          </div>

          {path.compendium && (
            <div className="mt-8 rounded-xl border bg-card p-5">
              <h2 className="flex items-center gap-2 font-semibold">
                <Lightbulb className="size-4 text-primary" />
                Kompendium wiedzy
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {path.compendium.overview}
              </p>
              {path.compendium.keyConcepts.length > 0 && (
                <dl className="mt-4 space-y-2">
                  {path.compendium.keyConcepts.map((c) => (
                    <div key={c.term} className="text-sm">
                      <dt className="inline font-medium">{c.term}:</dt>{" "}
                      <dd className="inline text-muted-foreground">{c.explanation}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {path.compendium.howToLearn && (
                <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
                  <GraduationCap className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{path.compendium.howToLearn}</span>
                </p>
              )}
            </div>
          )}

          <div className="mt-8 space-y-8">
            {path.modules.map((mod) => {
              const done = mod.videos.filter((v) => isWatched(v.youtubeId)).length;
              const complete = mod.videos.length > 0 && done === mod.videos.length;
              return (
                <section key={mod.id}>
                  <div className="mb-3 flex items-start gap-3">
                    <span
                      className={
                        "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold " +
                        (complete
                          ? "bg-success text-success-foreground"
                          : "bg-primary/10 text-primary")
                      }
                    >
                      {complete ? <Check className="size-4" /> : mod.order + 1}
                    </span>
                    <div>
                      <h2 className="font-semibold leading-tight">{mod.title}</h2>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {mod.learningGoal}
                      </p>
                    </div>
                  </div>
                  {mod.keyPoints.length > 0 && (
                    <ul className="mb-3 ml-10 space-y-1">
                      {mod.keyPoints.map((point, i) => (
                        <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/50" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="ml-10 space-y-2">
                    {mod.videos.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        Brak dopasowanych filmów dla tego modułu.
                      </p>
                    )}
                    {mod.videos.map((v) => (
                      <VideoRow
                        key={v.youtubeId}
                        video={v}
                        watched={isWatched(v.youtubeId)}
                        onToggle={() => toggle(v.youtubeId)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {!path.mock && (
            <div className="mt-12 space-y-6">
              <h2 className="display text-2xl">Materiały do nauki</h2>
              <ResourceSection
                title="Artykuły naukowe"
                icon={Newspaper}
                items={path.resources.find((g) => g.kind === "article")?.items ?? []}
              />
              <ResourceSection
                title="Podcasty"
                icon={Mic}
                items={path.resources.find((g) => g.kind === "podcast")?.items ?? []}
              />
              <ResourceSection
                title="Strony i blogi"
                icon={Globe}
                lazy={{
                  pathId: id,
                  skill: path.profile.skill,
                  lang: path.profile.language,
                  type: "website",
                }}
              />
              <ResourceSection
                title="Serie i kursy"
                icon={GraduationCap}
                lazy={{
                  pathId: id,
                  skill: path.profile.skill,
                  lang: path.profile.language,
                  type: "series",
                }}
              />
            </div>
          )}

          <div className="mt-12 flex justify-center">
            <Link href="/">
              <Button variant="secondary">Zbuduj kolejną ścieżkę</Button>
            </Link>
          </div>
        </>
      )}
    </main>
  );
}

function PathSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-28" />
      </div>
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-24 w-full" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2 pt-4">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-20 w-full" />
        </div>
      ))}
      <div className="flex items-center justify-center gap-2 pt-6 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Ładuję ścieżkę…
      </div>
    </div>
  );
}
