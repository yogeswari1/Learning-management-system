import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  tone?: "brand" | "success" | "warning" | "error";
  showLabel?: boolean;
  className?: string;
}

/** Horizontal progress bar with optional right-aligned tabular percentage readout. */
export function ProgressBar({
  value,
  tone,
  showLabel = true,
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const resolvedTone =
    tone ?? (clamped >= 100 ? "success" : "brand");

  const fillClass =
    resolvedTone === "error"
      ? "bg-[#DC2626]"
      : resolvedTone === "warning"
        ? "bg-[#D97706]"
        : resolvedTone === "success"
          ? "bg-[#16A34A]"
          : "bg-[#6D28D9]";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={cn("h-full rounded-full transition-all", fillClass)}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="w-9 text-right text-xs font-semibold text-[#171717] tabular-nums">
          {clamped}%
        </span>
      )}
    </div>
  );
}