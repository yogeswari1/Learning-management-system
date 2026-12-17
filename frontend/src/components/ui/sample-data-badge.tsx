import { Database, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** Clear badge marking frontend-only sample data (never persisted to backend). */
export function SampleDataBadge({ className }: { className?: string }) {
  return (
    <Badge variant="warning" className={className}>
      <Sparkles className="size-3" />
      <span>Sample Data</span>
    </Badge>
  );
}

interface SampleDataNoticeProps {
  endpoint: string;
  showingApiDetails?: boolean;
  onToggleApiDetails?: () => void;
  summaryText?: string;
}

/** Non-intrusive notice bar shown when an optional module API returns 404. */
export function SampleDataNotice({
  endpoint,
  showingApiDetails = false,
  onToggleApiDetails,
  summaryText,
}: SampleDataNoticeProps) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/70 px-4 py-3 text-xs text-[#171717] sm:flex-row sm:items-center">
      <div className="flex items-start gap-2.5">
        <Database className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#171717]">
              Sample Data Mode Active
            </span>
            <SampleDataBadge />
          </div>
          <p className="text-[#64748B]">
            {summaryText ??
              `Backend endpoint (${endpoint}) is not connected yet. Displaying clearly labeled frontend sample LMS data only — never written to Django or PostgreSQL.`}
          </p>
        </div>
      </div>

      {onToggleApiDetails && (
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={onToggleApiDetails}
          className="shrink-0 self-start sm:self-center"
        >
          {showingApiDetails ? "Show Sample Data" : "View API Status (404)"}
        </Button>
      )}
    </div>
  );
}