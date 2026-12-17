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
  brand: "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]",
  success: "border-green-200 bg-green-50 text-[#16A34A]",
  warning: "border-amber-200 bg-amber-50 text-[#D97706]",
  error: "border-red-200 bg-red-50 text-[#DC2626]",
  neutral: "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]",
};

function inferTone(item: KpiMetricItem): NonNullable<KpiMetricItem["tone"]> {
  if (item.tone) {
    return item.tone;
  }
  if (item.badgeVariant === "success") return "success";
  if (item.badgeVariant === "error" || item.badgeVariant === "destructive" as string) {
    return "error";
  }
  if (item.badgeVariant === "secondary") return "neutral";
  return "brand";
}

/** Single KPI metric card styled with light surface clarity and subtle icon tinting. */
export function KpiCard({ item, showInlineBadge = true }: KpiCardProps) {
  const Icon = item.icon;
  const available = Boolean(item.isAvailable);
  const iconToneClass = TONE_CLASSES[inferTone(item)];

  return (
    <Card className="py-0 transition-all hover:border-[#DDD6FE] hover:shadow-sm">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="truncate text-xs font-semibold text-[#64748B]">
              {item.label}
            </p>
            {item.loading ? (
              <Skeleton
                className="mt-1 h-7 w-24"
                aria-label={`Loading ${item.label}`}
              />
            ) : (
              <p
                className={cn(
                  "font-extrabold tracking-tight tabular-nums",
                  available
                    ? "text-2xl text-[#171717]"
                    : "text-xl text-[#64748B]"
                )}
              >
                {item.value}
              </p>
            )}
          </div>

          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg border",
              iconToneClass
            )}
          >
            <Icon className="size-4" />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="truncate text-xs text-[#64748B]">
            {item.caption}
          </span>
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
}

/** Responsive 1/2/4-column KPI summary grid. */
export function KpiCardGrid({
  items,
  ariaLabel = "Summary metrics",
  showInlineBadges = true,
}: KpiCardGridProps) {
  return (
    <section aria-label={ariaLabel}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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