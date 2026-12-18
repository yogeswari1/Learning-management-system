import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  BookOpen,
  Calendar,
  CheckCircle2,
  Mail,
  RefreshCw,
  User,
  XCircle,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { CancelEnrollmentDialog } from "@/components/enrollments/CancelEnrollmentDialog";
import { EnrollmentStatusBadge } from "@/components/enrollments/EnrollmentStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { useEnrollmentDetail } from "@/hooks/useEnrollmentDetail";
import { type EnrollmentRecord } from "@/lib/enrollments-api";
import { formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export function EnrollmentDetailsPage() {
  const { enrollmentId = "" } = useParams<{ enrollmentId: string }>();
  const location = useLocation();
  const initialNotice =
    (location.state as { demoNotice?: string } | null)?.demoNotice ?? null;
  const {
    enrollment,
    setEnrollment,
    isSampleData,
    loadState,
    errorMessage,
    reload,
  } = useEnrollmentDetail(enrollmentId);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(
    initialNotice
  );

  const handleCancelled = (updated: EnrollmentRecord) => {
    setCancelOpen(false);
    setEnrollment(updated);
    if (isSampleData) {
      setActionMessage(
        `Cancelled enrollment for ${updated.learner_name} in "${updated.course_title}" (Demo Mode).`
      );
    }
    reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Enrollment Details"
        title={
          enrollment
            ? `${enrollment.learner_name || enrollment.learner_email || "Learner"} — ${enrollment.course_title || "Course"}`
            : "Enrollment Details"
        }
        description="Review learner assignment, course metadata, progress tracking, and completion status."
        actions={
          <>
            <Link
              to="/enrollments"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ArrowLeft className="text-[#6D28D9]" />
              <span>Back to Enrollments</span>
            </Link>

            {loadState === "ready" && enrollment && isSampleData && (
              <SampleDataBadge />
            )}

            {loadState === "ready" &&
              enrollment &&
              enrollment.status !== "cancelled" && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setCancelOpen(true)}
                >
                  <Ban />
                  <span>Cancel Enrollment</span>
                </Button>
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
        <PanelSkeleton cards={2} label="Loading enrollment details" />
      )}

      {loadState === "unavailable" && (
        <Card className="border-warning/35">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="size-5 text-warning" />
                <CardTitle className="text-base">
                  Enrollment Not Found or Endpoint Unavailable (404)
                </CardTitle>
              </div>
              <Badge variant="warning" className="font-mono text-[11px]">
                404 Not Found
              </Badge>
            </div>
            <CardDescription>{errorMessage}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={reload}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "error" && (
        <Card className="border-error/35">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <XCircle className="size-5 text-error" />
              <CardTitle className="text-base">
                Unable to Load Enrollment Details
              </CardTitle>
            </div>
            <CardDescription>{errorMessage}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={reload}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && enrollment && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="border-b border-border/80">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <User className="size-4 text-[#6D28D9]" />
                  <span>Learner Profile Summary</span>
                </CardTitle>
                {enrollment.learner_status && (
                  <Badge variant="outline" className="capitalize">
                    {enrollment.learner_status}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-6 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Full Name</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {enrollment.learner_name || "Unnamed Learner"}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Email Address
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-foreground">
                  <Mail className="size-3.5 text-[#6D28D9]" />
                  <span>{enrollment.learner_email || "—"}</span>
                </p>
              </div>
              {enrollment.learner_id && (
                <div className="pt-1">
                  <Link
                    to={`/learners/${encodeURIComponent(enrollment.learner_id)}`}
                    className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                  >
                    <span>View Full Learner Profile</span>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border/80">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="size-4 text-[#6D28D9]" />
                  <span>Course Information</span>
                </CardTitle>
                {enrollment.course_status && (
                  <Badge variant="outline" className="capitalize">
                    {enrollment.course_status}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-6 text-sm">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Course Title
                </p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {enrollment.course_title || "Untitled Course"}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Category</p>
                <p className="mt-0.5 text-foreground">
                  {enrollment.course_category || "Uncategorized"}
                </p>
              </div>
              {enrollment.course_id && (
                <div className="pt-1">
                  <Link
                    to={`/courses/${encodeURIComponent(enrollment.course_id)}`}
                    className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                  >
                    <span>Open Course Details</span>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="border-b border-border/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Progress &amp; Completion Details
                  </CardTitle>
                  <CardDescription>
                    Enrollment ID:{" "}
                    <span className="font-mono text-xs">{enrollment.id}</span>
                  </CardDescription>
                </div>
                <EnrollmentStatusBadge status={enrollment.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-foreground">
                    Course Progress
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {enrollment.progress_percent}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    role="progressbar"
                    aria-valuenow={enrollment.progress_percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className={cn(
                      "h-full rounded-full transition-all",
                      enrollment.status === "cancelled"
                        ? "bg-error"
                        : enrollment.progress_percent >= 100
                          ? "bg-success"
                          : "bg-[#6D28D9]"
                    )}
                    style={{ width: `${enrollment.progress_percent}%` }}
                  />
                </div>
              </div>

              <div className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-3">
                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Calendar className="size-3.5 text-[#6D28D9]" />
                    <span>Enrollment Date</span>
                  </p>
                  <p className="font-medium text-foreground">
                    {formatShortDate(enrollment.enrolled_at)}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <CheckCircle2 className="size-3.5 text-success" />
                    <span>Completion Date</span>
                  </p>
                  <p className="font-medium text-foreground">
                    {enrollment.completed_at
                      ? formatShortDate(enrollment.completed_at)
                      : enrollment.status === "completed"
                        ? "Completed"
                        : "In Progress"}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Last Updated
                  </p>
                  <p className="font-medium text-foreground">
                    {formatShortDate(enrollment.updated_at)}
                  </p>
                </div>
              </div>

              {enrollment.status === "cancelled" && (
                <div className="rounded-lg border border-error/25 bg-error/5 p-4 text-xs">
                  <p className="font-semibold text-error">
                    Enrollment Cancelled
                    {enrollment.cancelled_at
                      ? ` on ${formatShortDate(enrollment.cancelled_at)}`
                      : ""}
                  </p>
                  {enrollment.cancellation_reason && (
                    <p className="mt-1 text-foreground">
                      Reason: {enrollment.cancellation_reason}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <CancelEnrollmentDialog
        enrollment={cancelOpen ? enrollment : null}
        isDemoMode={isSampleData}
        onClose={() => setCancelOpen(false)}
        onCancelled={handleCancelled}
      />
    </div>
  );
}
