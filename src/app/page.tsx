"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Lock, Play } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";
import { AuthMenu } from "@/components/AuthMenu";
import { YouTubeIcon } from "@/components/YouTubeIcon";
import { useUser } from "@/hooks/useUser";
import { DEMO, DEMO_TOPICS, findDemoTopic } from "@/lib/demoTopics";
import { cn } from "@/lib/utils";

// in demo mode these are also the only topics with a prepared path
const EXAMPLES = DEMO_TOPICS.map((t) => t.label);

const MARQUEE = [
  "Python", "Figma", "Gitara", "Excel", "Blender", "React", "Fotografia",
  "DaVinci Resolve", "SQL", "Rysunek", "Copywriting", "Ableton", "Ogrodnictwo",
];

const STEPS = [
  {
    title: "Krótki wywiad",
    desc: "3–5 pytań o Twój poziom, cel i czas w tygodniu. Możesz też pominąć i ruszyć od razu.",
  },
  {
    title: "Kurs z prawdziwych filmów",
    desc: "AI układa moduły i dobiera do nich istniejące, sprawdzone filmy z YouTube.",
  },
  {
    title: "Uczysz się i widzisz postęp",
    desc: "Oglądasz w jednym miejscu, odhaczasz ukończone, wracasz kiedy chcesz. Ścieżkę udostępnisz linkiem.",
  },
];

export default function Home() {
  const router = useRouter();
  const { user, authEnabled } = useUser();
  const [skill, setSkill] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [notInDemo, setNotInDemo] = useState(false);

  // restore the last attempt so a user bounced back to rephrase can edit it
  useEffect(() => {
    const saved = sessionStorage.getItem("skillpath:skill");
    if (saved) setSkill(saved);
  }, []);

  function start(value: string) {
    let s = value.trim();
    if (!s) return;
    if (DEMO) {
      const topic = findDemoTopic(s);
      if (!topic) {
        setNotInDemo(true);
        return;
      }
      s = topic.label;
    }
    sessionStorage.setItem("skillpath:skill", s);
    // building a path requires an account — stop here and ask to log in first,
    // instead of walking a logged-out visitor through the whole interview
    if (authEnabled && !user) {
      setNeedsLogin(true);
      return;
    }
    router.push("/interview");
  }

  function focusInput() {
    const el = document.getElementById("skill-input");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    (el as HTMLInputElement | null)?.focus();
  }

  return (
    <main className="flex-1">
      {/* ── top bar ─────────────────────────────────────────────── */}
      <div className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Wordmark href={null} />
          <nav className="flex items-center gap-5 text-sm text-muted-foreground">
            <a href="#jak" className="hidden transition-colors hover:text-foreground sm:inline">
              Jak to działa
            </a>
            <a href="#podglad" className="hidden transition-colors hover:text-foreground sm:inline">
              Podgląd
            </a>
            <span className="rounded-full border px-2.5 py-0.5 text-[0.7rem] font-medium uppercase tracking-wider">
              {DEMO ? "Demo" : "Beta"}
            </span>
            <AuthMenu />
          </nav>
        </div>
      </div>

      {/* ── hero ────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-6">
        <div className="grid items-center gap-14 py-16 sm:py-24 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <p className="eyebrow text-primary">Plan nauki zbudowany z YouTube</p>

            <h1 className="display mt-6 text-[clamp(2.75rem,8vw,5.25rem)]">
              Opanuj{" "}
              <span className="font-serif font-normal italic tracking-normal">każdą</span>
              <br />
              umiejętność<br />
              <span className="text-muted-foreground">bez przepłacania</span>
            </h1>

            <p className="mt-8 max-w-md text-lg leading-relaxed text-muted-foreground">
              Wpisz, czego chcesz się nauczyć. Dostajesz kurs krok po kroku z prawdziwych,
              sprawdzonych filmów — poukładany i ze śledzeniem postępu.
            </p>

            <form
              className="mt-10 max-w-lg"
              onSubmit={(e) => {
                e.preventDefault();
                start(skill);
              }}
            >
              <div className="flex items-center gap-3 border-b-2 border-foreground pb-3 transition-colors focus-within:border-primary">
                <input
                  id="skill-input"
                  value={skill}
                  onChange={(e) => {
                    setSkill(e.target.value);
                    if (needsLogin) setNeedsLogin(false);
                    if (notInDemo) setNotInDemo(false);
                  }}
                  placeholder="np. montaż wideo w DaVinci Resolve"
                  aria-label="Umiejętność, której chcesz się nauczyć"
                  className="w-full bg-transparent text-lg outline-none placeholder:text-muted-foreground/60"
                />
                <button
                  type="submit"
                  disabled={!skill.trim()}
                  aria-label="Zbuduj ścieżkę"
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-foreground text-background transition-colors hover:bg-primary disabled:opacity-25"
                >
                  <ArrowRight className="size-5" />
                </button>
              </div>

              {needsLogin && (
                <div className="mt-5 flex flex-col gap-3 rounded-xl border border-primary/30 bg-accent/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                      <Lock className="size-4" />
                    </span>
                    <p className="text-sm text-foreground">
                      Budowanie ścieżki wymaga darmowego konta.{" "}
                      <span className="text-muted-foreground">
                        Zaloguj się lub załóż konto, aby kontynuować.
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push("/login?next=/interview")}
                    className="shrink-0 self-start rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-colors hover:bg-primary sm:self-auto"
                  >
                    Zaloguj się
                  </button>
                </div>
              )}

              {DEMO && (
                <p
                  role="status"
                  className={cn(
                    "mt-5 text-sm",
                    notInDemo ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {notInDemo
                    ? "Tego tematu nie ma w demo. Wybierz jedną z czterech gotowych ścieżek."
                    : "To jest demo z czterema gotowymi ścieżkami. Nie musisz zakładać konta."}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm">
                <span className="text-muted-foreground">
                  {DEMO ? "Gotowe ścieżki:" : "Wypróbuj:"}
                </span>
                {EXAMPLES.map((ex, i) => (
                  <span key={ex} className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => start(ex)}
                      className="text-foreground/80 underline-offset-4 transition-colors hover:text-primary hover:underline"
                    >
                      {ex}
                    </button>
                    {i < EXAMPLES.length - 1 && <span className="text-border">/</span>}
                  </span>
                ))}
              </div>
            </form>
          </div>

          <div id="podglad" className="lg:col-span-5">
            <PathPreview />
          </div>
        </div>
      </section>

      {/* ── moving skill band ───────────────────────────────────── */}
      <div className="overflow-hidden border-y border-border/70 bg-secondary/50 py-4">
        <div className="flex w-max animate-[marquee_38s_linear_infinite] items-center gap-8 pr-8">
          {[...MARQUEE, ...MARQUEE].map((s, i) => (
            <span key={i} className="flex items-center gap-8 text-lg font-medium text-muted-foreground">
              {s}
              <span className="text-primary">✳</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── how it works ────────────────────────────────────────── */}
      <section id="jak" className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow text-primary">Jak to działa</p>
            <h2 className="display mt-4 max-w-xl text-4xl sm:text-5xl">
              Od pomysłu do pierwszej lekcji w minutę.
            </h2>
          </div>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="flex flex-col bg-background p-8">
              <span className="font-serif text-6xl leading-none text-primary">
                0{i + 1}
              </span>
              <h3 className="mt-8 text-xl font-semibold tracking-tight">{s.title}</h3>
              <p className="mt-3 text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── manifesto ───────────────────────────────────────────── */}
      <section className="border-t border-border/70 bg-secondary/40">
        <div className="mx-auto max-w-4xl px-6 py-24 text-center sm:py-32">
          <p className="display text-3xl sm:text-5xl">
            Nie kolejna roadmapa od AI.
            <br />
            <span className="font-serif font-normal italic text-primary">
              Prawdziwe filmy.
            </span>{" "}
            Prawdziwy postęp.
          </p>
          <button
            onClick={focusInput}
            className="group mt-10 inline-flex items-center gap-2 rounded-full bg-foreground px-7 py-3.5 font-medium text-background transition-colors hover:bg-primary"
          >
            Zbuduj swoją ścieżkę
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </section>

      {/* ── footer ──────────────────────────────────────────────── */}
      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Wordmark href={null} className="text-foreground" />
          <div className="flex flex-col gap-1.5 sm:items-end sm:text-right">
            <a
              href="https://www.youtube.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="inline-flex items-center gap-2 text-foreground transition-opacity hover:opacity-80"
            >
              <YouTubeIcon className="h-4" />
              <span className="text-xs font-medium">Filmy dostarcza YouTube</span>
            </a>
            <p className="max-w-md">
              Zbudowane na oficjalnym YouTube IFrame Player. Filmy należą do ich twórców.
            </p>
            <span className="flex gap-4">
              <a href="/prywatnosc" className="underline-offset-4 transition-colors hover:text-foreground hover:underline">
                Polityka prywatności
              </a>
              <a href="/regulamin" className="underline-offset-4 transition-colors hover:text-foreground hover:underline">
                Regulamin
              </a>
            </span>
          </div>
        </div>
      </footer>
    </main>
  );
}

/* ── faux product preview (editorial) ──────────────────────────── */

const PREVIEW_MODULES = [
  { n: 1, title: "Fundamenty i instalacja", time: "42 min", done: true },
  { n: 2, title: "Zmienne, typy, pętle", time: "1 h 05", done: true },
  { n: 3, title: "Pierwszy skrypt w praktyce", time: "38 min", done: false },
  { n: 4, title: "Praca z plikami i danymi", time: "55 min", done: false },
];

function PathPreview() {
  return (
    <div className="relative">
      <div className="absolute -right-3 -top-3 -z-10 hidden h-full w-full rounded-2xl border border-primary/30 bg-accent/30 sm:block" />
      <div className="overflow-hidden rounded-2xl border bg-card shadow-[0_30px_60px_-30px_rgba(30,20,10,0.35)]">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="eyebrow text-muted-foreground">Twoja ścieżka</p>
            <p className="mt-1 font-serif text-2xl leading-none">Podstawy Pythona</p>
          </div>
          <span className="rounded-full bg-success/15 px-2.5 py-1 text-xs font-medium text-success">
            50% ukończone
          </span>
        </div>

        <div className="px-5 pb-3 pt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full w-1/2 rounded-full bg-primary" />
          </div>
        </div>

        <ul className="divide-y">
          {PREVIEW_MODULES.map((m) => (
            <li key={m.n} className="flex items-center gap-3 px-5 py-3.5">
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                  m.done
                    ? "bg-success text-success-foreground"
                    : "bg-secondary text-muted-foreground"
                )}
              >
                {m.done ? <Check className="size-4" /> : m.n}
              </span>
              <span
                className={cn(
                  "flex-1 truncate text-sm",
                  m.done && "text-muted-foreground line-through"
                )}
              >
                {m.title}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Play className="size-3 fill-current" />
                {m.time}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Tak wygląda gotowa ścieżka — moduły, filmy i Twój postęp.
      </p>
    </div>
  );
}
