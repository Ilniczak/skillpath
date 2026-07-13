import { cn } from "@/lib/utils";

/**
 * Official YouTube icon (full-color mark) used for attribution, per the YouTube
 * API Services Branding Guidelines. The mark must not be altered or recolored;
 * it is always rendered clickable and linking back to YouTube by its callers.
 */
export function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28.57 20"
      className={cn("h-[14px] w-auto", className)}
      role="img"
      aria-label="YouTube"
    >
      <path
        d="M27.973 3.123A3.578 3.578 0 0 0 25.447.597C23.22 0 14.285 0 14.285 0S5.35 0 3.123.597A3.578 3.578 0 0 0 .597 3.123C0 5.35 0 10 0 10s0 4.65.597 6.877a3.578 3.578 0 0 0 2.526 2.526C5.35 20 14.285 20 14.285 20s8.935 0 11.162-.597a3.578 3.578 0 0 0 2.526-2.526C28.57 14.65 28.57 10 28.57 10s0-4.65-.597-6.877Z"
        fill="#FF0000"
      />
      <path d="M11.425 14.285 18.848 10l-7.423-4.285v8.57Z" fill="#fff" />
    </svg>
  );
}
