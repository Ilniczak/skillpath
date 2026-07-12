"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/Wordmark";
import { supabase, authEnabled } from "@/lib/supabase";
import { useUser } from "@/hooks/useUser";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/moje";
  const { user, loading } = useUser();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // already logged in → go where the user was headed
  useEffect(() => {
    if (!loading && user) router.replace(next);
  }, [loading, user, next, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const auth =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (auth.error) {
      const msg = auth.error.message;
      setError(
        /invalid login credentials/i.test(msg)
          ? "Nieprawidłowy e-mail lub hasło."
          : /already registered/i.test(msg)
            ? "To konto już istnieje — zaloguj się."
            : /at least 6/i.test(msg)
              ? "Hasło musi mieć co najmniej 6 znaków."
              : msg
      );
      return;
    }
    router.replace(next);
  }

  if (!authEnabled) {
    return (
      <p className="max-w-sm text-center text-muted-foreground">
        Konta nie są jeszcze skonfigurowane w tej instalacji. Wróć na{" "}
        <Link href="/" className="underline">stronę główną</Link>.
      </p>
    );
  }

  return (
    <div className="w-full max-w-sm">
      <p className="eyebrow text-primary">{mode === "login" ? "Witaj z powrotem" : "Dołącz do SkillPath"}</p>
      <h1 className="display mt-3 text-4xl">
        {mode === "login" ? (
          <>Zaloguj <span className="font-serif font-normal italic tracking-normal">się</span>.</>
        ) : (
          <>Załóż <span className="font-serif font-normal italic tracking-normal">konto</span>.</>
        )}
      </h1>
      <p className="mt-3 text-muted-foreground">
        Zapisuj kursy w profilu i wracaj do nich z każdego urządzenia.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-3">
        <Input
          type="email"
          required
          autoComplete="email"
          placeholder="adres e-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          type="password"
          required
          minLength={6}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder={mode === "login" ? "hasło" : "hasło (min. 6 znaków)"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={busy} className="w-full">
          {busy ? <Loader2 className="animate-spin" /> : mode === "login" ? "Zaloguj się" : "Załóż konto"}
          {!busy && <ArrowRight />}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        {mode === "login" ? "Nie masz konta? " : "Masz już konto? "}
        <button
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
          }}
          className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
        >
          {mode === "login" ? "Załóż je" : "Zaloguj się"}
        </button>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-1 flex-col px-6 py-8">
      <Wordmark className="self-start" />
      <div className="flex flex-1 items-center justify-center py-12">
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
