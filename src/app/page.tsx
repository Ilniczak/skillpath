"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Film, ListChecks, PlayCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EXAMPLES = [
  "Montaż wideo w DaVinci Resolve",
  "Podstawy Pythona",
  "Gra na gitarze akustycznej",
  "Excel dla analityków",
  "Rysowanie postaci",
];

const STEPS = [
  {
    icon: Sparkles,
    title: "Krótki wywiad AI",
    desc: "3–5 pytań o Twój poziom, cel i czas. Możesz też pominąć.",
  },
  {
    icon: Film,
    title: "Prawdziwe filmy",
    desc: "Budujemy ścieżkę z istniejących, sprawdzonych filmów na YouTube — bez zmyślonych linków.",
  },
  {
    icon: ListChecks,
    title: "Śledzisz postęp",
    desc: "Odhaczaj obejrzane, widź ile zostało i wracaj do nauki kiedy chcesz.",
  },
];

export default function Home() {
  const router = useRouter();
  const [skill, setSkill] = useState("");

  function start(value: string) {
    const s = value.trim();
    if (!s) return;
    sessionStorage.setItem("skillpath:skill", s);
    router.push("/interview");
  }

  return (
    <main className="flex-1">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <PlayCircle className="size-5" />
          </span>
          SkillPath
        </div>
        <span className="text-sm text-muted-foreground">Naucz się czegokolwiek</span>
      </header>

      <section className="mx-auto max-w-3xl px-6 pt-16 pb-10 text-center sm:pt-24">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          <Sparkles className="size-3.5" />
          Spersonalizowana ścieżka z prawdziwych filmów
        </div>
        <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-6xl">
          Czego chcesz się{" "}
          <span className="bg-gradient-to-r from-primary to-fuchsia-500 bg-clip-text text-transparent">
            nauczyć
          </span>
          ?
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
          Wpisz umiejętność. AI ułoży kurs krok po kroku i zbuduje z niego gotową
          playlistę YouTube — ze śledzeniem postępu.
        </p>

        <form
          className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            start(skill);
          }}
        >
          <Input
            autoFocus
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
            placeholder="np. montaż wideo w DaVinci Resolve"
            aria-label="Umiejętność, której chcesz się nauczyć"
          />
          <Button type="submit" size="lg" disabled={!skill.trim()} className="shrink-0">
            Zacznij <ArrowRight />
          </Button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => start(ex)}
              className="rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
            >
              {ex}
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.title} className="rounded-xl border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-lg bg-primary/10 text-primary">
                <s.icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto max-w-5xl px-6 py-8 text-sm text-muted-foreground">
          SkillPath · zbudowane na oficjalnym YouTube IFrame Player · filmy należą do
          ich twórców
        </div>
      </footer>
    </main>
  );
}
