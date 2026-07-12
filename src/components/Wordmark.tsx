import Link from "next/link";
import { cn } from "@/lib/utils";

/** Editorial wordmark: a solid ink tile with a play notch + the name. */
export function Wordmark({
  className,
  href = "/",
}: {
  className?: string;
  href?: string | null;
}) {
  const inner = (
    <span className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}>
      <span className="grid size-7 place-items-center rounded-[7px] bg-foreground text-background">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
          <path d="M8 5.5v13a1 1 0 0 0 1.53.85l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5Z" />
        </svg>
      </span>
      <span className="text-[1.15rem]">SkillPath</span>
    </span>
  );

  if (href === null) return inner;
  return (
    <Link href={href} aria-label="SkillPath — strona główna">
      {inner}
    </Link>
  );
}
