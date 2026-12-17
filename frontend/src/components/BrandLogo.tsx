import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  subtitle?: string;
  className?: string;
}

/** HRX LMS emblem styled with Deep Violet anchor tile and bold wordmark. */
export function BrandLogo({
  tone = "light",
  compact = false,
  subtitle = "Super Admin",
  className,
}: BrandLogoProps) {
  const isDark = tone === "dark";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-md bg-[#6D28D9] text-white shadow-2xs"
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5.5 7V17M10.5 7V17M5.5 12H10.5"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 7L19 17M19 7L14 17"
            stroke="#EDE9FE"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <span
            className={cn(
              "block truncate text-sm font-extrabold tracking-tight",
              isDark ? "text-white" : "text-[#171717]"
            )}
          >
            HRX LMS
          </span>
          <span
            className={cn(
              "block text-[10px] font-bold tracking-wider uppercase",
              isDark ? "text-[#DDD6FE]" : "text-[#6D28D9]"
            )}
          >
            {subtitle}
          </span>
        </div>
      )}
    </div>
  );
}