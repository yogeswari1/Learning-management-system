import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Code2,
  FileCheck2,
  Layers,
  PlayCircle,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PanelSkeleton } from "@/components/ui/skeleton";
import {
  fetchBusinessEmployeeLearning,
  fetchCustomCourses,
  type BusinessEmployeeLearningResponse,
  type OrganizationCustomCourseRecord,
} from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessMyLearningPage() {
  const [data, setData] = useState<BusinessEmployeeLearningResponse | null>(null);
  const [customCourses, setCustomCourses] = useState<OrganizationCustomCourseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchBusinessEmployeeLearning(),
      fetchCustomCourses().catch(() => []),
    ])
      .then(([res, custom]) => {
        if (active) {
          setData(res);
          setCustomCourses(custom);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load employee learning."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <PanelSkeleton cards={3} label="Loading your assigned learning..." />;
  }

  if (error || !data) {
    return (
      <Card className="border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error ?? "Unable to load your assigned learning."}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HRX Business · ${data.organization_name}`}
        title="My Business Learning"
        description="Complete assigned courses and learning paths, track deadlines, and launch lessons, quizzes, and coding exercises."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/business/dashboard/assignments"
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              <ClipboardList className="size-3.5" />
              <span>Assignments</span>
            </Link>
            <Link
              to="/business/dashboard/quizzes"
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              <FileCheck2 className="size-3.5" />
              <span>Quizzes</span>
            </Link>
            <Link
              to="/business/dashboard/certificates"
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              <Award className="size-3.5" />
              <span>Certificates ({data.completed_courses_count})</span>
            </Link>
          </div>
        }
      />

      {/* Assigned Courses */}
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#171717]">
          <BookOpen className="size-4 text-[#6D28D9]" />
          <span>Assigned Courses ({data.assigned_courses.length})</span>
        </h2>

        {data.assigned_courses.length === 0 ? (
          <Card className="border-[#E2E8F0] bg-white p-6 text-xs text-[#64748B]">
            No courses have been assigned to you yet. Browse available courses in the Courses tab.
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.assigned_courses.map((course) => (
              <Card
                key={course.assignment_id}
                className="flex flex-col justify-between border-[#E2E8F0] bg-white"
              >
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="brand">{course.category || "Training"}</Badge>
                    <Badge
                      variant={
                        course.status === "completed"
                          ? "success"
                          : course.status === "in_progress"
                            ? "brand"
                            : "warning"
                      }
                    >
                      {course.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 text-base">{course.title}</CardTitle>
                  {course.due_date && (
                    <CardDescription className="inline-flex items-center gap-1 text-xs text-amber-700">
                      <CalendarClock className="size-3.5" />
                      <span>Due: {course.due_date}</span>
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {course.message && (
                    <p className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs text-[#64748B]">
                      &ldquo;{course.message}&rdquo;
                    </p>
                  )}
                  <ProgressBar value={course.progress_percent} showLabel />
                  <div className="flex items-center justify-between pt-1">
                    <Link
                      to={`/learn/courses/${encodeURIComponent(course.course_id)}/play`}
                      className={cn(buttonVariants({ size: "xs" }))}
                    >
                      <PlayCircle className="size-3.5" />
                      <span>
                        {course.progress_percent > 0
                          ? "Continue Learning"
                          : "Start Course"}
                      </span>
                    </Link>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                      <Code2 className="size-3.5 text-[#6D28D9]" />
                      <span>Includes Labs</span>
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Assigned Learning Paths */}
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#171717]">
          <Layers className="size-4 text-[#6D28D9]" />
          <span>Assigned Learning Paths ({data.assigned_learning_paths.length})</span>
        </h2>

        {data.assigned_learning_paths.length === 0 ? (
          <Card className="border-[#E2E8F0] bg-white p-6 text-xs text-[#64748B]">
            No learning paths assigned to you yet.
          </Card>
        ) : (
          <div className="space-y-4">
            {data.assigned_learning_paths.map((lp) => (
              <Card key={lp.assignment_id} className="border-[#E2E8F0] bg-white">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{lp.title}</CardTitle>
                      <CardDescription>
                        {lp.level} · {lp.estimated_hours}h estimated
                        {lp.due_date ? ` · Due ${lp.due_date}` : ""}
                      </CardDescription>
                    </div>
                    <div className="w-44">
                      <ProgressBar value={lp.progress_percent} showLabel />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {lp.courses.map((item, idx) => (
                    <div
                      key={item.course_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          className={cn(
                            "size-4",
                            item.completed ? "text-[#16A34A]" : "text-slate-300"
                          )}
                        />
                        <span className="font-semibold text-[#171717]">
                          {idx + 1}. {item.title}
                        </span>
                      </div>
                      <Link
                        to={`/learn/courses/${encodeURIComponent(item.course_id)}/play`}
                        className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                      >
                        <PlayCircle className="size-3.5" />
                        <span>{item.progress_percent}% · Launch</span>
                      </Link>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Company-Specific Custom Courses */}
      {customCourses.length > 0 && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#171717]">
            <BookOpen className="size-4 text-[#6D28D9]" />
            <span>Company Custom Courses ({customCourses.length})</span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {customCourses.map((cc) => (
              <Card key={cc.id} className="border-[#E2E8F0] bg-white">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="brand">{cc.category}</Badge>
                    <Badge variant="secondary">{cc.lessons_count} lessons</Badge>
                  </div>
                  <CardTitle className="mt-2 text-base">{cc.title}</CardTitle>
                  {cc.description && (
                    <CardDescription className="line-clamp-2 text-xs">
                      {cc.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-2">
                  {cc.lessons.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium text-[#171717]">
                        {l.order_index}. {l.title} ({l.content_type.toUpperCase()})
                      </span>
                      {l.resource_url && (
                        <a
                          href={l.resource_url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 font-semibold text-[#6D28D9] hover:underline"
                        >
                          Open
                        </a>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
