import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface KpiMetricItem {
  id: string;
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
  comparison?: string;
  comparisonTone?: "positive" | "negative" | "neutral";
  badgeText?: string;
  badgeVariant?:
    | "default"
    | "brand"
    | "secondary"
    | "teal"
    | "navy"
    | "success"
    | "warning"
    | "error"
    | "outline";
  isAvailable?: boolean;
  loading?: boolean;
  tone?: "brand" | "success" | "warning" | "error" | "neutral";
}

interface KpiCardProps {
  item: KpiMetricItem;
  showInlineBadge?: boolean;
}

const TONE_CLASSES: Record<
  NonNullable<KpiMetricItem["tone"]>,
  string
> = {
  brand: "bg-[#F5F3FF] text-[#6D28D9]",
  success: "bg-green-50 text-[#16A34A]",
  warning: "bg-amber-50 text-[#D97706]",
  error: "bg-red-50 text-[#DC2626]",
  neutral: "bg-[#F8FAFC] text-[#64748B]",
};

function inferTone(item: KpiMetricItem): NonNullable<KpiMetricItem["tone"]> {
  if (item.tone) {
    return item.tone;
  }
  if (item.badgeVariant === "success") return "success";
  if (
    item.badgeVariant === "error" ||
    (item.badgeVariant as string) === "destructive"
  ) {
    return "error";
  }
  if (item.badgeVariant === "secondary") return "neutral";
  return "brand";
}

/** Compact KPI metric card keeping mobile height minimal and visual noise low. */
export function KpiCard({ item, showInlineBadge = false }: KpiCardProps) {
  const Icon = item.icon;
  const available = Boolean(item.isAvailable);
  const iconToneClass = TONE_CLASSES[inferTone(item)];

  return (
    <Card className="h-full py-0 transition-colors hover:border-[#DDD6FE]">
      <CardContent className="flex h-full flex-col justify-between p-2.5 sm:p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <p className="truncate text-[11px] font-semibold text-[#64748B]">
              {item.label}
            </p>
            {item.loading ? (
              <Skeleton
                className="mt-1 h-5 w-14"
                aria-label={`Loading ${item.label}`}
              />
            ) : (
              <p
                className={cn(
                  "font-extrabold tracking-tight tabular-nums",
                  available
                    ? "text-base text-[#171717] sm:text-lg"
                    : "text-sm text-[#64748B] sm:text-base"
                )}
              >
                {item.value}
              </p>
            )}
          </div>

          <div
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md",
              iconToneClass
            )}
          >
            <Icon className="size-3.5" />
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-1.5">
          <span className="truncate text-[11px] leading-tight text-[#64748B]">
            {item.caption}
          </span>
          {item.comparison && !item.loading && (
            <span
              className={cn(
                "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                item.comparisonTone === "positive"
                  ? "bg-emerald-50 text-emerald-700"
                  : item.comparisonTone === "negative"
                    ? "bg-rose-50 text-rose-700"
                    : "bg-[#F8FAFC] text-[#64748B]"
              )}
            >
              {item.comparison}
            </span>
          )}
          {showInlineBadge && !item.loading && item.badgeText && (
            <Badge
              variant={item.badgeVariant ?? (available ? "brand" : "outline")}
              className="shrink-0 text-[10px]"
            >
              {item.badgeText}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface KpiCardGridProps {
  items: KpiMetricItem[];
  ariaLabel?: string;
  showInlineBadges?: boolean;
  columns?: 3 | 4 | 6;
}

/** Responsive KPI grid: 1 col mobile, 2 cols tablet, 3–4 cols desktop without sprawl. */
export function KpiCardGrid({
  items,
  ariaLabel = "Summary metrics",
  showInlineBadges = false,
  columns = 4,
}: KpiCardGridProps) {
  const gridColsClass =
    columns === 3
      ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
      : columns === 6
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  return (
    <section aria-label={ariaLabel}>
      <div className={cn("grid gap-2.5 sm:gap-3", gridColsClass)}>
        {items.map((item) => (
          <KpiCard
            key={item.id}
            item={item}
            showInlineBadge={showInlineBadges}
          />
        ))}
      </div>
    </section>
  );
}
