"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";
import { supabase } from "@/lib/supabase";

/**
 * Landing spot for both auth redirects: the email-confirmation link and the
 * Google OAuth return. The Supabase browser client (detectSessionInUrl)
 * exchanges the code/token automatically on load; we just wait for the
 * resulting session and forward the user on.
 */
function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/moje";
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      router.replace("/");
      return;
    }

    // Supabase surfaces auth failures as query params on the redirect.
    const err = params.get("error_description") || params.get("error");
    if (err) {
      setFailed(err);
      return;
    }

    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      router.replace(next);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) go();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) go();
    });

    // fall back to an error message if nothing resolves
    const timeout = setTimeout(() => {
      if (!done) setFailed("Nie udało się dokończyć logowania. Link mógł wygasnąć.");
    }, 10000);

    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, [router, next, params]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-1 flex-col px-6 py-8">
      <Wordmark className="self-start" />
      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        {failed ? (
          <>
            <p className="max-w-sm text-muted-foreground">{failed}</p>
            <Link href="/login" className="font-medium text-primary underline underline-offset-4">
              Wróć do logowania
            </Link>
          </>
        ) : (
          <>
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
            <p className="text-muted-foreground">Loguję Cię…</p>
          </>
        )}
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}
