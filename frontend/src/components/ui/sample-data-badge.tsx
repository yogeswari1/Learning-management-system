import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Subtle pill distinguishing frontend demo records from production backend data. */
export function SampleDataBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-medium text-[#64748B]",
        className
      )}
    >
      <Sparkles className="size-3 text-[#6D28D9]" />
      <span>Sample Data</span>
    </span>
  );
}

interface SampleDataNoticeProps {
  endpoint: string;
  showingApiDetails?: boolean;
  onToggleApiDetails?: () => void;
  summaryText?: string;
}

/** Whisper-quiet footer-friendly demo status indicator with optional API status toggle. */
export function SampleDataNotice({
  endpoint,
  showingApiDetails = false,
  onToggleApiDetails,
}: SampleDataNoticeProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0]/70 pt-2.5 text-[11px] text-[#64748B]">
      <div className="flex flex-wrap items-center gap-2">
        <SampleDataBadge />
        <span className="font-medium text-[#64748B]">
          Sample Data Mode Active
        </span>
        {showingApiDetails && (
          <span className="font-mono text-[11px] text-[#64748B]">
            ({endpoint})
          </span>
        )}
      </div>

      {onToggleApiDetails && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onToggleApiDetails}
          className="h-6 shrink-0 px-2 text-[11px] text-[#64748B] hover:text-[#171717]"
        >
          {showingApiDetails ? "Show Sample Data" : "View API Status (404)"}
        </Button>
      )}
    </div>
  );
}
