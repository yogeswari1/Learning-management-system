import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export interface InstructorKpi {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
}

export function InstructorKpiGrid({
  items,
  className,
  loading = false,
}: {
  items: InstructorKpi[];
  className?: string;
  loading?: boolean;
}) {
  return (
    <section
      aria-label="Section key performance indicators"
      className={`grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 ${className ?? ""}`}
    >
      {items.map(({ label, value, detail, icon: Icon }) => (
        <Card
          key={label}
          className="group relative overflow-hidden border-[#E8E4F3] py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md"
        >
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#C4B5FD] opacity-80"
          />
          <CardContent className="flex min-h-[116px] items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#64748B]">{label}</p>
              {loading ? (
                <Skeleton className="mt-2 h-7 w-20" />
              ) : (
                <p className="mt-1.5 truncate text-2xl font-bold tracking-tight text-[#171717] tabular-nums">
                  {value}
                </p>
              )}
              <p className="mt-1 truncate text-[11px] text-[#94A3B8]">{detail}</p>
            </div>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#6D28D9] transition-transform duration-200 group-hover:scale-105">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

export function InstructorPanel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#E8E4F3] bg-white shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1F5F9] px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-[#171717]">{title}</h2>
          {description && (
            <p className="mt-1 text-xs text-[#64748B]">{description}</p>
          )}
        </div>
        {action}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}
