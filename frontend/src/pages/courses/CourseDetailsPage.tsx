import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Code2,
  CreditCard,
  FolderTree,
  Pencil,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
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
import { useCourseDetail } from "@/hooks/useCourseDetail";
import { COURSES_ENDPOINT } from "@/lib/courses-api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export function CourseDetailsPage() {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const location = useLocation();
  const demoNotice = (location.state as { demoNotice?: string } | null)?.demoNotice;
  const { loadState, course, isSampleData, errorMessage, reload } =
    useCourseDetail(courseId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Course Details"
        title={course?.title ?? "Course Overview"}
        description="Inspect full course specifications, pricing, and lifecycle status."
        actions={
          <>
            <Link
              to="/courses"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ArrowLeft className="text-[#6D28D9]" />
              <span>Back to Courses</span>
            </Link>
            {loadState === "ready" && course && (
              <>
                <Link
                  to={`/coding-exercises?courseId=${encodeURIComponent(course.id)}`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  <Code2 className="text-[#6D28D9]" />
                  <span>Coding Exercises</span>
                </Link>
                <Link
                  to={`/courses/${encodeURIComponent(course.id)}/edit`}
                  className={cn(buttonVariants({ size: "sm" }))}
                >
                  <Pencil />
                  <span>Edit Course</span>
                </Link>
              </>
            )}
            {loadState === "ready" && isSampleData && <SampleDataBadge />}
          </>
        }
      />

      {demoNotice && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {demoNotice}
        </div>
      )}

      {loadState === "loading" && (
        <PanelSkeleton cards={2} label="Loading course details" />
      )}

      {loadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>Course Details Unavailable (404)</span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-warning-foreground/90">
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET {COURSES_ENDPOINT}
              {courseId}/
            </code>
          </CardContent>
        </Card>
      )}

      {loadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Course</span>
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

      {loadState === "ready" && course && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="gap-0 overflow-hidden py-0 lg:col-span-8">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5">
              <div className="space-y-1">
                <CardTitle className="text-lg font-bold text-[#171717]">
                  {course.title}
                </CardTitle>
                <CardDescription className="font-mono text-xs text-[#64748B]">
                  ID: {course.id}
                </CardDescription>
              </div>
              <CourseStatusBadge status={course.status} />
            </CardHeader>

            <CardContent className="space-y-5 px-6 py-6">
              <div>
                <h2 className="text-xs font-semibold tracking-wider text-[#64748B] uppercase">
                  Description
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#171717]">
                  {course.description || "No description provided."}
                </p>
              </div>

              <div className="grid gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <FolderTree className="mt-0.5 size-4 text-[#6D28D9]" />
                  <div>
                    <p className="text-xs text-[#64748B]">Category</p>
                    <p className="mt-0.5 font-semibold text-[#171717]">
                      {course.category}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CreditCard className="mt-0.5 size-4 text-[#6D28D9]" />
                  <div>
                    <p className="text-xs text-[#64748B]">Price</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-[#171717]">
                      {formatRevenue(course.price, course.currency) ?? "—"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 size-4 text-[#6D28D9]" />
                  <div>
                    <p className="text-xs text-[#64748B]">Last Updated</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-[#171717]">
                      {formatShortDate(
                        course.updated_at ?? course.created_at ?? ""
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="h-fit lg:col-span-4">
            <CardHeader>
              <CardTitle className="text-base font-bold text-[#171717]">
                Course Thumbnail
              </CardTitle>
              <CardDescription className="text-xs text-[#64748B]">
                Catalog cover asset
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CourseThumbnail
                src={course.thumbnail_url}
                alt={course.title}
                className="aspect-video w-full rounded-lg border border-[#E2E8F0]"
                iconClassName="size-8"
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
