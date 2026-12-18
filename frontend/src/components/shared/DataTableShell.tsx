import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DataTableShellProps {
  title: string;
  description?: string;
  headerBadge?: ReactNode;
  headerActions?: ReactNode;
  children: ReactNode;
  page: number;
  totalPages: number;
  totalCount: number;
  itemLabelSingular: string;
  itemLabelPlural: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onPreviousPage: () => void;
  onNextPage: () => void;
}

/** Shared table card shell with uniform header, scrollable table surface, and pagination footer. */
export function DataTableShell({
  title,
  description,
  headerBadge,
  headerActions,
  children,
  page,
  totalPages,
  totalCount,
  itemLabelSingular,
  itemLabelPlural,
  hasPrevious,
  hasNext,
  onPreviousPage,
  onNextPage,
}: DataTableShellProps) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2.5 border-b border-[#E2E8F0] px-4 py-3 sm:px-5">
        <div className="space-y-0.5">
          <CardTitle className="text-sm font-bold text-[#171717] sm:text-base">
            {title}
          </CardTitle>
          {description && (
            <CardDescription className="text-xs text-[#64748B]">
              {description}
            </CardDescription>
          )}
        </div>
        {(headerBadge || headerActions) && (
          <div className="flex items-center gap-2">
            {headerBadge}
            {headerActions}
          </div>
        )}
      </CardHeader>

      <div className="overflow-x-auto">{children}</div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs sm:px-5">
        <span className="font-medium text-[#64748B] tabular-nums">
          {`Page ${page} of ${totalPages} (${totalCount} ${
            totalCount === 1 ? itemLabelSingular : itemLabelPlural
          })`}
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onPreviousPage}
            disabled={!hasPrevious || page <= 1}
          >
            <ChevronLeft />
            <span>Previous</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onNextPage}
            disabled={!hasNext}
          >
            <span>Next</span>
            <ChevronRight />
          </Button>
        </div>
      </div>
    </Card>
  );
}