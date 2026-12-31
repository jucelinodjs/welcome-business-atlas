import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-xl font-bold", className)}>
      <svg viewBox="0 0 64 64" className="size-8" aria-hidden="true">
        <rect width="64" height="64" rx="16" className="fill-primary" />
        <circle cx="32" cy="32" r="17" fill="none" strokeWidth="7" className="stroke-brand" />
        <circle cx="32" cy="32" r="4.5" className="fill-brand" />
      </svg>
      Roda Bem
    </span>
  );
}
