import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  ExternalLink,
  Hash,
  Pencil,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { MediaTypeBadge } from "@/components/modules/MediaTypeBadge";
import { ModuleStatusBadge } from "@/components/modules/ModuleStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { PanelSkeleton } from "@/components/ui/skeleton";
import { useModuleDetail } from "@/hooks/useModuleDetail";
import {
  formatDuration,
  formatFileSize,
  formatShortDate,
} from "@/lib/formatters";
import { MODULES_ENDPOINT } from "@/lib/modules-api";
import { cn } from "@/lib/utils";

export function ModuleDetailsPage() {
  const { moduleId = "" } = useParams<{ moduleId: string }>();
  const location = useLocation();
  const demoNotice =
    (location.state as { demoNotice?: string } | null)?.demoNotice ?? null;
  const { loadState, moduleRecord, isSampleData, errorMessage, reload } =
    useModuleDetail(moduleId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Module Details"
        title={moduleRecord?.title ?? "Module Overview"}
        description="Inspect module ordering, publishing status, and attached media assets."
        actions={
          <>
            <Link
              to="/modules-media"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ArrowLeft className="text-[#6D28D9]" />
              <span>Back to Modules &amp; Media</span>
            </Link>
            {loadState === "ready" && moduleRecord && (
              <Link
                to={`/modules-media/${encodeURIComponent(moduleRecord.id)}/edit`}
                className={cn(buttonVariants({ size: "sm" }))}
              >
                <Pencil />
                <span>Edit Module</span>
              </Link>
            )}
            {loadState === "ready" && isSampleData && <SampleDataBadge />}
          </>
        }
      />

      {demoNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#16A36A]/30 bg-[#16A36A]/10 px-4 py-3 text-sm text-[#182638]"
        >
          {demoNotice}
        </div>
      )}

      {loadState === "loading" && (
        <PanelSkeleton cards={2} label="Loading module details" />
      )}

      {loadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>Module Details Unavailable (404)</span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-warning-foreground/90">
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET {MODULES_ENDPOINT}
              {moduleId}/
            </code>
          </CardContent>
        </Card>
      )}

      {loadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Module</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && moduleRecord && (
        <div className="space-y-6">
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5">
              <div className="space-y-1">
                <CardTitle className="text-lg">{moduleRecord.title}</CardTitle>
                <CardDescription className="font-mono text-xs">
                  ID: {moduleRecord.id}
                </CardDescription>
              </div>
              <ModuleStatusBadge status={moduleRecord.status} />
            </CardHeader>

            <CardContent className="space-y-5 px-6 py-6">
              <div>
                <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Description
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {moduleRecord.description || "No description provided."}
                </p>
              </div>

              <div className="grid gap-4 rounded-lg border border-border bg-background p-4 text-xs sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <BookOpen className="mt-0.5 size-4 text-[#6D28D9]" />
                  <div>
                    <p className="text-muted-foreground">Parent Course</p>
                    {moduleRecord.course_id ? (
                      <Link
                        to={`/courses/${encodeURIComponent(moduleRecord.course_id)}`}
                        className="mt-0.5 block font-semibold text-foreground hover:text-[#6D28D9]"
                      >
                        {moduleRecord.course_title}
                      </Link>
                    ) : (
                      <p className="mt-0.5 font-semibold text-foreground">
                        {moduleRecord.course_title}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Hash className="mt-0.5 size-4 text-[#6D28D9]" />
                  <div>
                    <p className="text-muted-foreground">Module Order</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                      #{moduleRecord.order_index}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 size-4 text-[#6D28D9]" />
                  <div>
                    <p className="text-muted-foreground">Last Updated</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                      {formatShortDate(
                        moduleRecord.updated_at ?? moduleRecord.created_at ?? ""
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Attached Media Assets</CardTitle>
              <CardDescription className="text-xs">
                {moduleRecord.media_items.length}{" "}
                {moduleRecord.media_items.length === 1 ? "asset" : "assets"}{" "}
                registered for this module
              </CardDescription>
            </CardHeader>
            <CardContent className="border-t border-border pt-4">
              {moduleRecord.media_items.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No media assets are attached to this module.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead className="border-b border-border bg-background text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      <tr>
                        <th className="px-4 py-2.5">Title</th>
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Duration</th>
                        <th className="px-4 py-2.5">File Size</th>
                        <th className="px-4 py-2.5 text-right">Resource URL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {moduleRecord.media_items.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3 font-medium text-foreground">
                            {item.title}
                          </td>
                          <td className="px-4 py-3">
                            <MediaTypeBadge mediaType={item.media_type} />
                          </td>
                          <td className="px-4 py-3 tabular-nums text-foreground">
                            {formatDuration(item.duration_seconds)}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-foreground">
                            {formatFileSize(item.file_size_bytes)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {item.url ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#6D28D9] hover:underline"
                              >
                                <span className="max-w-[200px] truncate">
                                  {item.url}
                                </span>
                                <ExternalLink className="size-3 shrink-0" />
                              </a>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
