"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Wordmark } from "@/components/Wordmark";
import { supabase, authEnabled } from "@/lib/supabase";
import { useUser } from "@/hooks/useUser";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.22V7.04H2.18a11 11 0 0 0 0 9.92l3.66-2.86Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.04L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38Z" />
    </svg>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/moje";
  const { user, loading } = useUser();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<null | "email" | "google">(null);
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);

  // already logged in → go where the user was headed
  useEffect(() => {
    if (!loading && user) router.replace(next);
  }, [loading, user, next, router]);

  function callbackUrl() {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy("email");
    setError(null);

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: callbackUrl() },
      });
      setBusy(null);
      if (error) return setError(translate(error.message));
      // confirmation on → no session yet; confirmation off → session present
      if (!data.session) {
        setCheckEmail(true);
        return;
      }
      router.replace(next);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(null);
    if (error) return setError(translate(error.message));
    router.replace(next);
  }

  async function google() {
    if (!supabase) return;
    setBusy("google");
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setBusy(null);
      setError(translate(error.message));
    }
    // on success the browser navigates away to Google
  }

  if (!authEnabled) {
    return (
      <p className="max-w-sm text-center text-muted-foreground">
        Konta nie są jeszcze skonfigurowane w tej instalacji. Wróć na{" "}
        <Link href="/" className="underline">stronę główną</Link>.
      </p>
    );
  }

  if (checkEmail) {
    return (
      <div className="w-full max-w-sm text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
          <MailCheck className="size-7" />
        </span>
        <h1 className="display mt-6 text-3xl">Sprawdź skrzynkę</h1>
        <p className="mt-3 text-muted-foreground">
          Wysłaliśmy link potwierdzający na <span className="font-medium text-foreground">{email}</span>.
          Kliknij go, żeby aktywować konto i się zalogować.
        </p>
        <button
          onClick={() => {
            setCheckEmail(false);
            setMode("login");
          }}
          className="mt-8 text-sm font-medium text-foreground underline underline-offset-4 hover:text-primary"
        >
          Wróć do logowania
        </button>
      </div>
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

      <Button
        variant="outline"
        size="lg"
        onClick={google}
        disabled={busy !== null}
        className="mt-8 w-full"
      >
        {busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
        Kontynuuj z Google
      </Button>

      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        lub e-mailem
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={submit} className="space-y-3">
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

        <Button type="submit" size="lg" disabled={busy !== null} className="w-full">
          {busy === "email" ? <Loader2 className="animate-spin" /> : mode === "login" ? "Zaloguj się" : "Załóż konto"}
          {busy !== "email" && <ArrowRight />}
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

function translate(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return "Nieprawidłowy e-mail lub hasło.";
  if (/email address.*invalid|invalid.*email/i.test(msg))
    return "Ten adres e-mail wygląda na nieprawidłowy — użyj istniejącej skrzynki.";
  if (/email not confirmed/i.test(msg)) return "Potwierdź najpierw e-mail — sprawdź skrzynkę.";
  if (/rate limit|too many/i.test(msg)) return "Zbyt wiele prób — odczekaj chwilę i spróbuj ponownie.";
  if (/already registered/i.test(msg)) return "To konto już istnieje — zaloguj się.";
  if (/at least 6/i.test(msg)) return "Hasło musi mieć co najmniej 6 znaków.";
  if (/provider is not enabled/i.test(msg)) return "Logowanie Google nie jest jeszcze skonfigurowane.";
  return msg;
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
