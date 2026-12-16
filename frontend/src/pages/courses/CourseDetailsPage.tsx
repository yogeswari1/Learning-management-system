import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CreditCard,
  FolderTree,
  Pencil,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCourseDetail } from "@/hooks/useCourseDetail";
import { COURSES_ENDPOINT } from "@/lib/courses-api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export function CourseDetailsPage() {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const { loadState, course, errorMessage, reload } = useCourseDetail(courseId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Course Details
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            {course?.title ?? "Course Overview"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Inspect full course specifications, pricing, and lifecycle status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/courses"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <ArrowLeft className="text-teal" />
            <span>Back to Courses</span>
          </Link>
          {loadState === "ready" && course && (
            <Link
              to={`/courses/${encodeURIComponent(course.id)}/edit`}
              className={cn(buttonVariants({ size: "sm" }))}
            >
              <Pencil />
              <span>Edit Course</span>
            </Link>
          )}
        </div>
      </div>

      {loadState === "loading" && (
        <Card>
          <CardContent className="flex min-h-48 items-center justify-center py-12 text-sm text-muted-foreground">
            Loading course details...
          </CardContent>
        </Card>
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
              <RefreshCw className="text-teal" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && course && (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="gap-0 overflow-hidden py-0 lg:col-span-8">
            <div aria-hidden="true" className="h-1 w-full bg-teal" />
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border px-6 py-5">
              <div className="space-y-1">
                <CardTitle className="text-lg">{course.title}</CardTitle>
                <CardDescription className="font-mono text-xs">
                  ID: {course.id}
                </CardDescription>
              </div>
              <CourseStatusBadge status={course.status} />
            </CardHeader>

            <CardContent className="space-y-5 px-6 py-6">
              <div>
                <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Description
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {course.description || "No description provided."}
                </p>
              </div>

              <div className="grid gap-4 rounded-lg border border-border bg-background p-4 text-xs sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <FolderTree className="mt-0.5 size-4 text-teal" />
                  <div>
                    <p className="text-muted-foreground">Category</p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {course.category}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CreditCard className="mt-0.5 size-4 text-teal" />
                  <div>
                    <p className="text-muted-foreground">Price</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                      {formatRevenue(course.price, course.currency) ?? "—"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 size-4 text-teal" />
                  <div>
                    <p className="text-muted-foreground">Last Updated</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-foreground">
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
              <CardTitle className="text-base">Course Thumbnail</CardTitle>
              <CardDescription className="text-xs">
                Catalog cover asset
              </CardDescription>
            </CardHeader>
            <CardContent>
              {course.thumbnail_url ? (
                <img
                  src={course.thumbnail_url}
                  alt={course.title}
                  className="aspect-video w-full rounded-lg border border-border object-cover"
                />
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-background text-muted-foreground">
                  <BookOpen className="size-6 text-teal" />
                  <span className="text-xs">No thumbnail uploaded</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
