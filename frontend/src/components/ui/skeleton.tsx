import type { HTMLAttributes } from "react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-secondary/85", className)}
      {...props}
    />
  );
}

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  titleLabel?: string;
}

export function TableSkeleton({
  rows = 5,
  columns = 5,
  titleLabel = "Loading records",
}: TableSkeletonProps) {
  return (
    <Card
      className="gap-0 overflow-hidden py-0"
      role="status"
      aria-label={titleLabel}
    >
      <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 py-4">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-5 w-16 rounded-full" />
      </CardHeader>

      <div className="divide-y divide-border bg-card">
        <div
          className="grid gap-4 border-b border-border bg-background px-5 py-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, idx) => (
            <Skeleton key={idx} className="h-3 w-20" />
          ))}
        </div>

        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid items-center gap-4 px-5 py-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div key={colIdx} className="space-y-1.5">
                <Skeleton
                  className={cn("h-3.5", colIdx === 0 ? "w-3/4" : "w-2/3")}
                />
                {colIdx === 0 && <Skeleton className="h-2.5 w-1/2" />}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-border bg-background/60 px-5 py-3">
        <Skeleton className="h-3 w-32" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-7 w-16" />
        </div>
      </div>
    </Card>
  );
}

interface PanelSkeletonProps {
  cards?: number;
  label?: string;
}

export function PanelSkeleton({
  cards = 2,
  label = "Loading details",
}: PanelSkeletonProps) {
  return (
    <div className="space-y-6" role="status" aria-label={label}>
      <Card className="gap-0 overflow-hidden py-0">
        <div aria-hidden="true" className="h-1 w-full bg-teal/40" />
        <CardHeader className="flex flex-row items-center justify-between border-b border-border px-6 py-5">
          <div className="space-y-2">
            <Skeleton className="h-5 w-52" />
            <Skeleton className="h-3 w-36" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </CardHeader>
        <CardContent className="grid gap-4 px-6 py-6 sm:grid-cols-3">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </CardContent>
      </Card>

      {cards > 1 && (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: cards - 1 }).map((_, idx) => (
            <Card key={idx}>
              <CardHeader className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-56" />
              </CardHeader>
              <CardContent className="space-y-3 border-t border-border pt-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
