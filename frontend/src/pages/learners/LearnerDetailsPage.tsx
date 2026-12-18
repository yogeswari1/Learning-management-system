import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  ClipboardCheck,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { LearnerStatusBadge } from "@/components/learners/LearnerStatusBadge";
import {
  LearnerStatusConfirmDialog,
  type LearnerStatusActionTarget,
} from "@/components/learners/LearnerStatusConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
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
import { useLearnerDetail } from "@/hooks/useLearnerDetail";
import { formatShortDate } from "@/lib/formatters";
import { LEARNERS_ENDPOINT } from "@/lib/learners-api";
import { cn } from "@/lib/utils";

function getEnrollmentBadgeVariant(
  rawStatus: string
): "success" | "warning" | "error" | "secondary" {
  const value = rawStatus.trim().toLowerCase();
  if (["completed", "active"].includes(value)) {
    return "success";
  }
  if (["in_progress", "pending"].includes(value)) {
    return "warning";
  }
  if (["revoked", "cancelled", "expired"].includes(value)) {
    return "error";
  }
  return "secondary";
}

export function LearnerDetailsPage() {
  const { learnerId = "" } = useParams<{ learnerId: string }>();
  const location = useLocation();
  const initialNotice =
    (location.state as { demoNotice?: string } | null)?.demoNotice ?? null;
  const {
    loadState,
    learner,
    isSampleData,
    errorMessage,
    enrollmentsState,
    enrollments,
    enrollmentsError,
    reload,
  } = useLearnerDetail(learnerId);

  const [statusTarget, setStatusTarget] =
    useState<LearnerStatusActionTarget | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(
    initialNotice
  );

  const handleStatusUpdated = () => {
    const target = statusTarget;
    setStatusTarget(null);
    if (isSampleData && target) {
      setActionMessage(
        `Updated ${target.learner.full_name} to "${target.nextStatus}" in Demo Mode.`
      );
    }
    void reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Learner Profile"
        title={learner?.full_name ?? "Learner Details"}
        description="Inspect profile metadata, enrollment history, course progress, and account status."
        actions={
          <>
            <Link
              to="/learners"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ArrowLeft className="text-[#6D28D9]" />
              <span>Back to Learners</span>
            </Link>

            {loadState === "ready" && learner && isSampleData && (
              <SampleDataBadge />
            )}

            {loadState === "ready" && learner && (
              <>
                {learner.status !== "active" && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      setStatusTarget({ learner, nextStatus: "active" })
                    }
                  >
                    <UserCheck />
                    <span>Activate</span>
                  </Button>
                )}
                {learner.status !== "inactive" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setStatusTarget({ learner, nextStatus: "inactive" })
                    }
                  >
                    <UserX />
                    <span>Deactivate</span>
                  </Button>
                )}
                {learner.status !== "suspended" && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() =>
                      setStatusTarget({ learner, nextStatus: "suspended" })
                    }
                  >
                    <ShieldAlert />
                    <span>Suspend</span>
                  </Button>
                )}
              </>
            )}
          </>
        }
      />

      {actionMessage && (
        <div
          role="status"
          className="rounded-xl border border-[#16A36A]/30 bg-[#16A36A]/10 px-4 py-3 text-sm text-[#182638]"
        >
          {actionMessage}
        </div>
      )}

      {loadState === "loading" && (
        <PanelSkeleton cards={2} label="Loading learner profile" />
      )}

      {loadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>Learner Profile Unavailable (404)</span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-warning-foreground/90">
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET {LEARNERS_ENDPOINT}
              {learnerId}/
            </code>
          </CardContent>
        </Card>
      )}

      {loadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Learner</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw className="text-teal" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && learner && (
        <div className="space-y-6">
          {/* Profile Card */}
          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5">
              <div className="space-y-1">
                <CardTitle className="text-lg font-bold text-[#171717]">
                  {learner.full_name}
                </CardTitle>
                <CardDescription className="font-mono text-xs text-[#64748B]">
                  ID: {learner.id}
                </CardDescription>
              </div>
              <LearnerStatusBadge status={learner.status} />
            </CardHeader>

            <CardContent className="grid gap-4 px-6 py-6 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                <div className="min-w-0">
                  <p className="text-[#64748B]">Email</p>
                  <p className="mt-0.5 truncate font-semibold text-[#171717]">
                    {learner.email}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <Building2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                <div className="min-w-0">
                  <p className="text-[#64748B]">Organization / Dept</p>
                  <p className="mt-0.5 truncate font-semibold text-[#171717]">
                    {[learner.organization, learner.department]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <Phone className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                <div>
                  <p className="text-[#64748B]">Phone</p>
                  <p className="mt-0.5 font-semibold tabular-nums text-[#171717]">
                    {learner.phone ?? "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <Calendar className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                <div>
                  <p className="text-[#64748B]">Registered</p>
                  <p className="mt-0.5 font-semibold tabular-nums text-[#171717]">
                    {formatShortDate(learner.registered_at ?? "")}
                  </p>
                  {learner.last_login_at && (
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Last sign in: {formatShortDate(learner.last_login_at)}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Enrollment History & Course Progress */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                  <ClipboardCheck className="size-4 text-[#6D28D9]" />
                  Enrollment History &amp; Course Progress
                </CardTitle>
                <CardDescription className="text-xs text-[#64748B]">
                  Course assignments and completion percentage for this learner.
                </CardDescription>
              </div>
              {enrollmentsState === "ready" && (
                <Badge variant="teal">
                  {enrollments.length}{" "}
                  {enrollments.length === 1 ? "enrollment" : "enrollments"}
                </Badge>
              )}
            </CardHeader>

            <CardContent className="border-t border-border pt-4">
              {enrollmentsState === "loading" && (
                <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-border bg-background/60 text-xs text-muted-foreground">
                  Loading enrollment history...
                </div>
              )}

              {enrollmentsState === "unavailable" && (
                <div className="rounded-lg border border-warning/35 bg-warning-muted/65 p-4 text-xs text-warning-foreground">
                  <p className="font-semibold">
                    Enrollment History Endpoint Unavailable
                  </p>
                  <p className="mt-1 text-warning-foreground/90">
                    {enrollmentsError}
                  </p>
                  <p className="mt-1">
                    <span className="font-semibold">Expected Endpoint:</span>{" "}
                    <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                      GET {LEARNERS_ENDPOINT}
                      {learner.id}/enrollments/
                    </code>{" "}
                    (or nested <code>enrollments</code> on{" "}
                    <code>
                      GET {LEARNERS_ENDPOINT}
                      {learner.id}/
                    </code>
                    )
                  </p>
                </div>
              )}

              {enrollmentsState === "ready" && enrollments.length === 0 && (
                <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                  This learner has no course enrollments recorded yet.
                </div>
              )}

              {enrollmentsState === "ready" && enrollments.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead className="border-b border-border bg-background text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      <tr>
                        <th className="px-4 py-2.5">Course</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Course Progress</th>
                        <th className="px-4 py-2.5">Enrolled</th>
                        <th className="px-4 py-2.5 text-right">Completed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-card">
                      {enrollments.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-3 font-medium text-foreground">
                            {item.course_id ? (
                              <Link
                                to={`/courses/${encodeURIComponent(item.course_id)}`}
                                className="hover:text-teal"
                              >
                                {item.course_title}
                              </Link>
                            ) : (
                              item.course_title
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              variant={getEnrollmentBadgeVariant(item.status)}
                              className="capitalize"
                            >
                              {item.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            {item.progress_percent !== null ? (
                              <ProgressBar
                                value={item.progress_percent}
                                className="w-36"
                              />
                            ) : (
                              <span className="text-[#64748B]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-muted-foreground">
                            {formatShortDate(item.enrolled_at ?? "")}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                            {formatShortDate(item.completed_at ?? "")}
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

      <LearnerStatusConfirmDialog
        key={
          statusTarget
            ? `${statusTarget.learner.id}-${statusTarget.nextStatus}`
            : "none"
        }
        target={statusTarget}
        isDemoMode={isSampleData}
        onClose={() => setStatusTarget(null)}
        onUpdated={handleStatusUpdated}
      />
    </div>
  );
}
