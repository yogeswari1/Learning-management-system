import { Clock3, Terminal } from "lucide-react";

import { Badge } from "@/components/ui/badge";

interface ApiPreviewBannerProps {
  title: string;
  description: string;
  endpoints: readonly string[];
}

export function ApiPreviewBanner({
  title,
  description,
  endpoints,
}: ApiPreviewBannerProps) {
  return (
    <div className="rounded-lg border border-warning/35 bg-warning-muted/70 p-4 text-xs text-warning-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold">
          <Clock3 className="size-4 shrink-0 text-warning" />
          <span>{title}</span>
        </div>
        <Badge variant="warning" className="text-[10px]">
          UI Preview · API Pending
        </Badge>
      </div>
      <p className="mt-1.5 leading-relaxed text-warning-foreground/90">
        {description}
      </p>
      {endpoints.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Terminal className="size-3.5 text-warning" />
            Expected Endpoints:
          </span>
          {endpoints.map((ep) => (
            <code
              key={ep}
              className="rounded bg-card/90 px-1.5 py-0.5 font-mono text-[11px] text-foreground"
            >
              {ep}
            </code>
          ))}
        </div>
      )}
    </div>
  );
}
