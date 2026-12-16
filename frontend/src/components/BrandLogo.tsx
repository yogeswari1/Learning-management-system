import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  className?: string;
}

export function BrandLogo({ tone = "light", className }: BrandLogoProps) {
  const isDark = tone === "dark";

  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg border shadow-xs",
          isDark
            ? "border-white/15 bg-white/8"
            : "border-navy/15 bg-navy"
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5.5 7V17M10.5 7V17M5.5 12H10.5"
            stroke="#F2F5F8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 7L19 17M19 7L14 17"
            stroke="#159A91"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="leading-tight">
        <span
          className={cn(
            "block text-sm font-semibold tracking-tight",
            isDark ? "text-navy-foreground" : "text-foreground"
          )}
        >
          HRX LMS
        </span>
        <span
          className={cn(
            "block text-[11px] font-medium tracking-wide",
            isDark ? "text-teal-soft" : "text-muted-foreground"
          )}
        >
          Super Admin Portal
        </span>
      </div>
    </div>
  );
}
