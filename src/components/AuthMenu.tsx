"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookMarked, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/hooks/useUser";

/**
 * Header auth controls: "Zaloguj się" when logged out, "Moje kursy" + logout
 * when logged in. Renders nothing while loading or when auth isn't configured.
 */
export function AuthMenu() {
  const { user, loading, authEnabled } = useUser();
  const router = useRouter();
  const pathname = usePathname();

  if (!authEnabled || loading) return null;

  if (!user) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(pathname)}`}
        className="text-sm font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
      >
        Zaloguj się
      </Link>
    );
  }

  return (
    <span className="flex items-center gap-4">
      <Link
        href="/moje"
        className="flex items-center gap-1.5 text-sm font-medium transition-colors hover:text-primary"
      >
        <BookMarked className="size-4" />
        Moje kursy
      </Link>
      <button
        onClick={async () => {
          await supabase?.auth.signOut();
          router.refresh();
        }}
        aria-label="Wyloguj się"
        title={`Wyloguj (${user.email})`}
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        <LogOut className="size-4" />
      </button>
    </span>
  );
}
