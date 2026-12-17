import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  PlayCircle,
  Search,
  User,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import {
  computeEnrollmentStats,
  getCourseMetaById,
  type EnrollmentProgressStatus,
} from "@/data/learnerDemoData";
import { cn } from "@/lib/utils";

type TabFilter = "all" | EnrollmentProgressStatus;

export function LearnerMyLearningPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { enrollments, toggleModuleComplete } = useLearnerDemo();

  const [tab, setTab] = useState<TabFilter>("all");
  const [search, setSearch] = useState("");
  const activeCourseParam = searchParams.get("course");

  const enriched = useMemo(() => {
    return enrollments
      .map((enrollment) => {
        const course = getCourseMetaById(enrollment.courseId);
        const stats = computeEnrollmentStats(enrollment);
        return course ? { enrollment, course, stats } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [enrollments]);

  const counts = useMemo(() => {
    return {
      all: enriched.length,
      in_progress: enriched.filter((e) => e.stats.status === "in_progress").length,
      completed: enriched.filter((e) => e.stats.status === "completed").length,
      not_started: enriched.filter((e) => e.stats.status === "not_started").length,
    };
  }, [enriched]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return enriched.filter((item) => {
      if (tab !== "all" && item.stats.status !== tab) {
        return false;
      }
      if (needle) {
        return (
          item.course.title.toLowerCase().includes(needle) ||
          item.course.category.toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [enriched, tab, search]);

  const selectedEntry = activeCourseParam
    ? (enriched.find((e) => e.course.id === activeCourseParam) ?? null)
    : null;

  const openCoursePlayer = (courseId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("course", courseId);
    setSearchParams(next, { replace: true });
  };

  const closeCoursePlayer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("course");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Courses"
        title="My Learning"
        description="Track all enrolled courses, launch active modules, and mark module lessons complete."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SampleDataBadge />
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Browse More Courses
            </Link>
          </div>
        }
      />

      <SlideOverDrawer
        open={Boolean(selectedEntry)}
        onClose={closeCoursePlayer}
        title={selectedEntry?.course.title ?? "Course Modules"}
        subtitle={selectedEntry?.course.category}
        headerBadge={
          selectedEntry ? (
            <Badge variant="brand">{selectedEntry.stats.progressPct}% Complete</Badge>
          ) : undefined
        }
      >
        {selectedEntry && (
          <div className="space-y-4">
            <img
              src={selectedEntry.course.thumbnail_url ?? ""}
              alt={selectedEntry.course.title}
              className="aspect-video w-full rounded-xl border border-[#E2E8F0] object-cover"
            />
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#64748B]">
                {selectedEntry.stats.completedModules} of{" "}
                {selectedEntry.stats.totalModules} modules completed
              </p>
              <ProgressBar value={selectedEntry.stats.progressPct} />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold tracking-wide text-[#64748B] uppercase">
                Course Modules (Click to toggle completion in Demo Mode)
              </p>
              {selectedEntry.enrollment.modules.map((mod, index) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() =>
                    toggleModuleComplete(selectedEntry.course.id, mod.id)
                  }
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-xs transition-colors",
                    mod.completed
                      ? "border-green-200 bg-green-50/70"
                      : "border-[#E2E8F0] bg-white hover:border-[#DDD6FE]"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {mod.completed ? (
                      <CheckCircle2 className="size-4 shrink-0 text-[#16A34A]" />
                    ) : (
                      <Circle className="size-4 shrink-0 text-[#94A3B8]" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#171717]">
                        {index + 1}. {mod.title}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Duration: {mod.durationLabel}
                      </p>
                    </div>
                  </div>
                  <Badge variant={mod.completed ? "success" : "outline"}>
                    {mod.completed ? "Completed" : "Pending"}
                  </Badge>
                </button>
              ))}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2" role="tablist">
          {(
            [
              ["all", `All Enrolled (${counts.all})`],
              ["in_progress", `In Progress (${counts.in_progress})`],
              ["completed", `Completed (${counts.completed})`],
              ["not_started", `Not Started (${counts.not_started})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                tab === value
                  ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#DDD6FE] hover:text-[#171717]"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            type="search"
            aria-label="Search enrolled courses"
            placeholder="Filter my courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="border-dashed border-[#CBD5E1] bg-white">
          <CardContent className="flex flex-col items-center justify-center space-y-2 py-12 text-center">
            <BookOpen className="size-8 text-[#6D28D9]" />
            <p className="text-sm font-bold text-[#171717]">
              No courses in this learning filter
            </p>
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              Explore Demo Catalog
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map(({ enrollment, course, stats }) => (
            <Card
              key={course.id}
              className="flex flex-col overflow-hidden border-[#E2E8F0] bg-white py-0 transition-all hover:border-[#DDD6FE] hover:shadow-md"
            >
              <div className="relative aspect-video w-full overflow-hidden border-b border-[#E2E8F0]">
                <img
                  src={course.thumbnail_url ?? ""}
                  alt={course.title}
                  className="size-full object-cover"
                />
                <div className="absolute top-3 left-3">
                  <Badge
                    variant={
                      stats.status === "completed"
                        ? "success"
                        : stats.status === "in_progress"
                          ? "brand"
                          : "secondary"
                    }
                  >
                    {stats.status === "completed"
                      ? "Completed"
                      : stats.status === "in_progress"
                        ? "In Progress"
                        : "Not Started"}
                  </Badge>
                </div>
              </div>

              <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Badge variant="outline">{course.category}</Badge>
                    <span className="font-semibold text-[#64748B] tabular-nums">
                      {stats.completedModules} / {stats.totalModules} modules
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-base font-bold text-[#171717]">
                    {course.title}
                  </h3>

                  {course.instructor_name && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                      <User className="size-3.5 text-[#6D28D9]" />
                      <span>{course.instructor_name}</span>
                    </p>
                  )}

                  <ProgressBar
                    value={stats.progressPct}
                    tone={stats.status === "completed" ? "success" : "brand"}
                  />

                  <p className="text-[11px] text-[#64748B]">
                    {enrollment.lastAccessedLabel}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  onClick={() => openCoursePlayer(course.id)}
                >
                  <PlayCircle className="size-4" />
                  <span>
                    {stats.status === "completed"
                      ? "Review Modules"
                      : stats.status === "not_started"
                        ? "Start Learning"
                        : "Continue Learning"}
                  </span>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
