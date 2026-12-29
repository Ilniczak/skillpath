"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, HelpCircle, Loader2, LogIn, SearchX, ShieldAlert, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/Wordmark";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/hooks/useUser";
import { DEMO, findDemoTopic } from "@/lib/demoTopics";
import { cn } from "@/lib/utils";
import { LEVELS, type InterviewQuestion, type LearnerProfile, type Level } from "@/lib/types";

type Answers = Record<string, string>;

function buildProfile(
  skill: string,
  questions: InterviewQuestion[],
  answers: Answers,
  language: string
): LearnerProfile {
  const profile: LearnerProfile = {
    skill,
    level: "beginner",
    goal: "",
    hoursPerWeek: 5,
    language,
    preferences: [],
    responses: [],
  };

  for (const q of questions) {
    const answer = answers[q.id]?.trim();
    // unanswered / individually skipped questions are simply left out
    if (!answer) continue;

    // keep the verbatim Q&A so the curriculum + re-ranker interpret it in context
    profile.responses.push({
      question: q.text.slice(0, 300),
      answer: answer.slice(0, 500),
    });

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
      // several questions can map to preferences — accumulate, don't overwrite
      profile.preferences.push(answer);
    }
  }
  return profile;
}

export default function InterviewPage() {
  const router = useRouter();
  const { user, authEnabled } = useUser();
  const [skill, setSkill] = useState("");
  const [language, setLanguage] = useState<"pl" | "en" | null>(
    // the prepared demo paths are in Polish, so there is nothing to choose
    DEMO ? "pl" : null
  );
  const [questions, setQuestions] = useState<InterviewQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [reject, setReject] = useState<{
    kind: "unclear" | "blocked" | "sparse" | "quota";
    message: string;
  } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [mock, setMock] = useState(false);

  // load the skill; bounce home if there isn't one
  useEffect(() => {
    const s = sessionStorage.getItem("skillpath:skill");
    if (!s || (DEMO && !findDemoTopic(s))) {
      router.replace("/");
      return;
    }
    setSkill(s);
  }, [router]);

  // once a learning language is chosen, generate the interview in that language
  useEffect(() => {
    if (!skill || !language) return;
    let cancelled = false;

    (async () => {
      // send the auth token so the server can skip the interview entirely when
      // the user's monthly path quota is already used up (saves tokens)
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      const r = await fetch("/api/interview", {
        method: "POST",
        headers,
        body: JSON.stringify({ skill, language }),
      });
      const data = await r.json().catch(() => ({}));
      if (cancelled) return;

      // 429 = monthly path quota exhausted → don't start the interview at all
      if (r.status === 429 && data.quotaExhausted) {
        setReject({ kind: "quota", message: data.error as string });
        return;
      }
      // 422 = harmful topic (blocked) or not a sensible topic (unclear)
      if (r.status === 422 && (data.blocked || data.unclear)) {
        setReject({ kind: data.blocked ? "blocked" : "unclear", message: data.error as string });
        return;
      }
      if (!r.ok) throw new Error(data.error ?? "Serwis chwilowo nie odpowiada. Spróbuj ponownie za chwilę.");
      setQuestions(data.questions);
      setMock(Boolean(data.mock));
    })().catch((e) => {
      if (!cancelled) setError(String(e.message ?? e));
    });

    return () => {
      cancelled = true;
    };
  }, [skill, language]);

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
      const data = await r.json().catch(() => ({}));
      if (r.status === 401) {
        router.push("/login?next=/interview");
        return;
      }
      // 422 = topic too niche to gather enough on-topic material
      if (r.status === 422) {
        setReject({ kind: "sparse", message: data.error ?? "Za mało materiałów dla tego tematu." });
        setGenerating(false);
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
    generate(buildProfile(skill, questions, answers, language ?? "pl"));
  }

  function skipInterview() {
    generate({
      skill,
      level: "beginner",
      goal: "",
      hoursPerWeek: 5,
      language: language ?? "pl",
      preferences: [],
      responses: [],
    });
  }

  function choose(value: string) {
    if (!current) return;
    setAnswers((a) => ({ ...a, [current.id]: value }));
    if (!isLast) setStep((s) => s + 1);
  }

  // skip just this one question: drop any partial answer, then advance (or finish)
  function skipQuestion() {
    if (!current) return;
    setAnswers((a) => {
      const next = { ...a };
      delete next[current.id];
      return next;
    });
    if (isLast) finishFrom(current.id);
    else setStep((s) => s + 1);
  }

  // finish while making sure the just-skipped question is excluded from answers
  function finishFrom(skipId: string) {
    if (!questions) return;
    const cleaned = { ...answers };
    delete cleaned[skipId];
    generate(buildProfile(skill, questions, cleaned, language ?? "pl"));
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

      {reject && (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <div
            className={cn(
              "grid size-14 place-items-center rounded-full",
              reject.kind === "blocked"
                ? "bg-destructive/10 text-destructive"
                : "bg-secondary text-muted-foreground"
            )}
          >
            {reject.kind === "blocked" ? (
              <ShieldAlert className="size-7" />
            ) : reject.kind === "sparse" ? (
              <SearchX className="size-7" />
            ) : reject.kind === "quota" ? (
              <CalendarClock className="size-7" />
            ) : (
              <HelpCircle className="size-7" />
            )}
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {reject.kind === "blocked"
                ? "Nie mogę pomóc z tym tematem"
                : reject.kind === "sparse"
                  ? "Za mało materiałów dla tego tematu"
                  : reject.kind === "quota"
                    ? "Wykorzystany limit na ten miesiąc"
                    : "Nie rozumiem tego zapytania"}
            </h2>
            <p className="mx-auto mt-3 max-w-md text-muted-foreground">{reject.message}</p>
          </div>
          {reject.kind === "quota" ? (
            <Button onClick={() => router.push("/moje")}>
              <ArrowLeft /> Moje kursy
            </Button>
          ) : (
            <Button onClick={() => router.push("/")}>
              <ArrowLeft />{" "}
              {reject.kind === "blocked"
                ? "Wróć"
                : reject.kind === "sparse"
                  ? "Spróbuj inny temat"
                  : "Spróbuj sformułować inaczej"}
            </Button>
          )}
        </div>
      )}

      {!language && !reject && !error && skill && (
        <div className="flex flex-1 flex-col justify-center py-6">
          <p className="mb-1 text-sm text-muted-foreground">
            Nauka: <span className="font-medium text-foreground">{skill}</span>
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">
            W jakim języku chcesz się uczyć?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Wybierz język materiałów wideo. Angielski ma zwykle znacznie więcej treści.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => setLanguage("pl")}
              className="rounded-lg border bg-card px-4 py-4 text-left text-base transition-colors hover:border-primary"
            >
              <span className="text-lg font-semibold">Polski</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Materiały po polsku
              </span>
            </button>
            <button
              onClick={() => setLanguage("en")}
              className="rounded-lg border bg-card px-4 py-4 text-left text-base transition-colors hover:border-primary"
            >
              <span className="text-lg font-semibold">English</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Materiały po angielsku
              </span>
            </button>
          </div>
        </div>
      )}

      {language && !questions && !error && !reject && (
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
          <p className="text-xs text-muted-foreground">
            {DEMO
              ? "Każde pytanie możesz pominąć. W demo odpowiedzi nie zmieniają ścieżki."
              : "Każde pytanie możesz pominąć — im więcej odpowiesz, tym lepiej dobierzemy kurs."}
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

            <button
              type="button"
              onClick={skipQuestion}
              className="mt-5 self-start text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Pomiń to pytanie
            </button>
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
        <p className="mt-2 text-muted-foreground">
          {mock ? "Otwieram gotową ścieżkę demo…" : stages[i]}
        </p>
      </div>
    </main>
  );
}
