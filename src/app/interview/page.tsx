"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, LogIn, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/Wordmark";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/hooks/useUser";
import { cn } from "@/lib/utils";
import { LEVELS, type InterviewQuestion, type LearnerProfile, type Level } from "@/lib/types";

type Answers = Record<string, string>;

function buildProfile(
  skill: string,
  questions: InterviewQuestion[],
  answers: Answers
): LearnerProfile {
  const profile: LearnerProfile = {
    skill,
    level: "beginner",
    goal: "",
    hoursPerWeek: 5,
    language: "pl",
    preferences: [],
  };

  for (const q of questions) {
    const answer = answers[q.id];
    if (!answer) continue;
    if (q.maps === "level") {
      const idx = q.options.indexOf(answer);
      profile.level = (LEVELS[Math.min(Math.max(idx, 0), 2)] ?? "beginner") as Level;
    } else if (q.maps === "goal") {
      profile.goal = answer.slice(0, 500);
    } else if (q.maps === "hoursPerWeek") {
      const m = answer.match(/\d+/);
      const n = m ? parseInt(m[0], 10) : NaN;
      profile.hoursPerWeek = Number.isFinite(n) && n > 0 ? Math.min(n, 80) : 5;
    } else if (q.maps === "preferences") {
      profile.preferences = [answer];
    }
  }
  return profile;
}

export default function InterviewPage() {
  const router = useRouter();
  const { user, authEnabled } = useUser();
  const [skill, setSkill] = useState("");
  const [questions, setQuestions] = useState<InterviewQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [mock, setMock] = useState(false);

  // load skill + fetch interview
  useEffect(() => {
    const s = sessionStorage.getItem("skillpath:skill");
    if (!s) {
      router.replace("/");
      return;
    }
    setSkill(s);
    fetch("/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill: s, language: "pl" }),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json()).error ?? "Błąd");
        return r.json();
      })
      .then((data) => {
        setQuestions(data.questions);
        setMock(Boolean(data.mock));
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, [router]);

  const current = questions?.[step];
  const isLast = questions ? step === questions.length - 1 : false;

  // real generation requires an account (demo/mock stays open)
  const needsLogin = authEnabled && !user && !mock;

  async function generate(profile: LearnerProfile) {
    if (needsLogin) {
      router.push("/login?next=/interview");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      const r = await fetch("/api/generate", {
        method: "POST",
        headers,
        body: JSON.stringify(profile),
      });
      const data = await r.json();
      if (r.status === 401) {
        router.push("/login?next=/interview");
        return;
      }
      if (!r.ok) throw new Error(data.error ?? "Błąd generowania");
      router.push(`/path/${data.id}`);
    } catch (e) {
      setError(String((e as Error).message ?? e));
      setGenerating(false);
    }
  }

  function finish() {
    if (!questions) return;
    generate(buildProfile(skill, questions, answers));
  }

  function skipInterview() {
    generate({
      skill,
      level: "beginner",
      goal: "",
      hoursPerWeek: 5,
      language: "pl",
      preferences: [],
    });
  }

  function choose(value: string) {
    if (!current) return;
    setAnswers((a) => ({ ...a, [current.id]: value }));
    if (!isLast) setStep((s) => s + 1);
  }

  /* ------------------------------- render ------------------------------- */

  if (generating) {
    return <Generating skill={skill} mock={mock} />;
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-1 flex-col px-6 py-8">
      <Wordmark className="mb-8 self-start" />

      {error && (
        <div className="mb-6 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {!questions && !error && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
          Przygotowuję pytania…
        </div>
      )}

      {questions && current && (
        <div className="flex flex-1 flex-col">
          <div className="mb-2 flex items-center gap-2">
            {questions.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  i <= step ? "bg-primary" : "bg-secondary"
                )}
              />
            ))}
          </div>
          <p className="mb-1 text-sm text-muted-foreground">
            Nauka: <span className="font-medium text-foreground">{skill}</span>
          </p>
          {needsLogin && (
            <p className="text-xs text-muted-foreground">
              Wygenerowanie ścieżki wymaga darmowego konta — poprosimy o logowanie na końcu.
            </p>
          )}

          <div className="flex flex-1 flex-col justify-center py-6">
            <h2 className="text-2xl font-semibold tracking-tight">{current.text}</h2>

            {current.type === "single_select" ? (
              <div className="mt-6 grid gap-3">
                {current.options.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => choose(opt)}
                    className={cn(
                      "rounded-lg border bg-card px-4 py-3.5 text-left text-base transition-colors hover:border-primary",
                      answers[current.id] === opt && "border-primary bg-accent"
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-6">
                <Input
                  autoFocus
                  value={answers[current.id] ?? ""}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, [current.id]: e.target.value }))
                  }
                  placeholder="np. chcę zmontować własny film na wakacje"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !isLast) setStep((s) => s + 1);
                  }}
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-4">
            <Button
              variant="ghost"
              onClick={() => (step === 0 ? router.push("/") : setStep((s) => s - 1))}
            >
              <ArrowLeft /> Wstecz
            </Button>

            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={skipInterview}>
                <SkipForward /> Pomiń wywiad
              </Button>
              {isLast ? (
                needsLogin ? (
                  <Button onClick={finish}><LogIn /> Zaloguj się i zbuduj ścieżkę</Button>
                ) : (
                  <Button onClick={finish}>Zbuduj ścieżkę <ArrowRight /></Button>
                )
              ) : (
                <Button variant="secondary" onClick={() => setStep((s) => s + 1)}>
                  Dalej <ArrowRight />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Generating({ skill, mock }: { skill: string; mock: boolean }) {
  const stages = useMemo(
    () => [
      "Projektuję program nauczania…",
      "Szukam filmów na YouTube…",
      "Filtruję i oceniam jakość…",
      "Wybieram najlepsze materiały…",
    ],
    []
  );
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % stages.length), 1600);
    return () => clearInterval(t);
  }, [stages.length]);

  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="relative">
        <div className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        <span className="relative grid size-16 place-items-center rounded-full bg-primary text-primary-foreground">
          <Loader2 className="size-7 animate-spin" />
        </span>
      </div>
      <div>
        <h2 className="text-xl font-semibold">Buduję Twoją ścieżkę: {skill}</h2>
        <p className="mt-2 text-muted-foreground">{stages[i]}</p>
      </div>
      {mock && (
        <p className="max-w-sm text-xs text-muted-foreground">
          Tryb demo — dane przykładowe. Dodaj klucze API, aby generować prawdziwe playlisty.
        </p>
      )}
    </main>
  );
}
