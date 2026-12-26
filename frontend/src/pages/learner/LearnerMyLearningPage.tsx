
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  PlayCircle,
  Search,
  TrendingUp,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { CourseCard, type UnifiedCourseCardData } from "@/components/shared/CourseCard";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";

import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  computeEnrollmentStats,
  type EnrollmentProgressStatus,
} from "@/data/learnerDemoData";

import {
  fetchLearnerMyLearning,
  type MyLearningRecord,
} from "@/lib/my-learning-api";
import { authenticatedFetch } from "@/lib/api";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { getBackendCourseId } from "@/data/demoCourseBackendMap";
import { cn } from "@/lib/utils";

type TabFilter = "all" | EnrollmentProgressStatus;

const EMPLOYEE_CARD_PALETTE = [
  "bg-gradient-to-br from-[#7F1D1D] via-[#581C87] to-[#1E1B4B] border-[#991B1B]/60 hover:border-[#F87171]/60", // Crimson to deep plum
  "bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#78350F] border-[#334155] hover:border-[#FBBF24]/50", // Obsidian to warm amber
  "bg-gradient-to-br from-[#6D28D9] via-[#4338CA] to-[#1E1B4B] border-[#7C3AED]/60 hover:border-[#A78BFA]/70", // Royal violet to indigo
  "bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#0F172A] border-[#2563EB]/60 hover:border-[#60A5FA]/70", // Cobalt to deep navy
] as const;

interface DemoLearningEntry {
  source: "demo";
  course: UnifiedCourseCardData;
  stats: {
    status: EnrollmentProgressStatus;
    progressPct: number;
    completedModules: number;
    totalModules: number;
  };
  enrollment: ReturnType<typeof useLearnerDemo>["enrollments"][number];
}

interface BackendLearningEntry {
  source: "backend";
  course: UnifiedCourseCardData;
  stats: {
    status: EnrollmentProgressStatus;
    progressPct: number;
    completedModules: number;
    totalModules: number;
  };
  record: MyLearningRecord;
}

type LearningEntry = DemoLearningEntry | BackendLearningEntry;

function getBackendProgressStatus(
  record: MyLearningRecord
): EnrollmentProgressStatus {
  if (record.status === "completed") {
    return "completed";
  }

  return record.progress_percent > 0 ? "in_progress" : "not_started";
}

function mapBackendCourse(
  record: MyLearningRecord,
  fallbackThumbnail?: string | null
): UnifiedCourseCardData {
  return {
    id: record.course_id,
    title: record.course_title,
    category: record.course_category || "General",
    description: record.subtitle || record.description || undefined,
    thumbnail_url: record.thumbnail_url || fallbackThumbnail || null,
    instructor_name: record.instructor_name || null,
    price: Number(record.price) || 0,
    currency: record.currency || "INR",
    level: record.level as UnifiedCourseCardData["level"],
    duration_label: record.duration_label || "Self-paced",
  };
}

export function LearnerMyLearningPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const { enrollments, toggleModuleComplete } = useLearnerDemo();
  const { courses: demoStoreCourses } = useDemoPlatformStore();

  const [tab, setTab] = useState<TabFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "assigned" | "self">("all");
  const [search, setSearch] = useState("");
  const { assignedCourses } = useEmployeeDashboard();

  const assignedByCourseId = useMemo(() => {
    const map = new Map<string, (typeof assignedCourses)[number]>();
    for (const c of assignedCourses) {
      map.set(c.course_id || c.id, c);
    }
    return map;
  }, [assignedCourses]);

  const [backendEnrollments, setBackendEnrollments] = useState<
    MyLearningRecord[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isEmployee, setIsEmployee] = useState(false);

  useEffect(() => {
    let active = true;
    authenticatedFetch("/api/v1/organizations/employee/dashboard/")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.is_employee) {
          setIsEmployee(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeCourseParam = searchParams.get("course");

  useEffect(() => {
    const controller = new AbortController();

    async function loadMyLearning() {
      setLoading(true);
      setLoadError("");

      try {
        const records = await fetchLearnerMyLearning(controller.signal);
        setBackendEnrollments(records);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load your enrolled courses."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadMyLearning();

    return () => controller.abort();
  }, []);

  const backendCourseIds = useMemo(
    () => new Set(backendEnrollments.map((record) => record.course_id)),
    [backendEnrollments]
  );

  const demoEntries = useMemo<DemoLearningEntry[]>(() => {
    return enrollments
      .map((enrollment) => {
        const demoCourse = demoStoreCourses.find(
          (course) => course.id === enrollment.courseId
        );

        if (!demoCourse) {
          return null;
        }

        const mappedBackendId = getBackendCourseId(demoCourse.id);

        // If the same course is available from the real backend,
        // show its database record instead of the demo duplicate.
        if (mappedBackendId && backendCourseIds.has(mappedBackendId)) {
          return null;
        }

        return {
          source: "demo" as const,
          course: demoCourse as UnifiedCourseCardData,
          enrollment,
          stats: computeEnrollmentStats(enrollment),
        };
      })
      .filter(
        (entry): entry is DemoLearningEntry => entry !== null
      );
  }, [enrollments, demoStoreCourses, backendCourseIds]);

  const backendEntries = useMemo<BackendLearningEntry[]>(() => {
  return backendEnrollments.map((record) => {
    const matchingDemoCourse = demoStoreCourses.find(
      (course) => getBackendCourseId(course.id) === record.course_id
    );

    return {
      source: "backend",
      course: mapBackendCourse(
        record,
        matchingDemoCourse?.thumbnail_url
      ),
      record,
      stats: {
        status: getBackendProgressStatus(record),
        progressPct: Math.max(
          0,
          Math.min(100, Math.round(record.progress_percent || 0))
        ),
        completedModules: 0,
        totalModules: 0,
      },
    };
  });
}, [backendEnrollments, demoStoreCourses]);

  const enriched = useMemo<LearningEntry[]>(
    () => [...backendEntries, ...demoEntries],
    [backendEntries, demoEntries]
  );

  const counts = useMemo(
    () => ({
      all: enriched.length,
      in_progress: enriched.filter(
        (entry) => entry.stats.status === "in_progress"
      ).length,
      completed: enriched.filter(
        (entry) => entry.stats.status === "completed"
      ).length,
      not_started: enriched.filter(
        (entry) => entry.stats.status === "not_started"
      ).length,
    }),
    [enriched]
  );

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return enriched.filter((item) => {
      if (tab !== "all" && item.stats.status !== tab) {
        return false;
      }

      if (isEmployee && sourceFilter === "assigned") {
        const isAssigned =
          item.source === "backend"
            ? item.record.enrollment_type === "company_assigned" || assignedByCourseId.has(item.course.id)
            : assignedByCourseId.has(item.course.id);
        if (!isAssigned) return false;
      }
      if (isEmployee && sourceFilter === "self") {
        const isAssigned =
          item.source === "backend"
            ? item.record.enrollment_type === "company_assigned" || assignedByCourseId.has(item.course.id)
            : assignedByCourseId.has(item.course.id);
        if (isAssigned) return false;
      }

      if (!needle) {
        return true;
      }

      return (
        item.course.title.toLowerCase().includes(needle) ||
        item.course.category.toLowerCase().includes(needle)
      );
    });
  }, [enriched, tab, search]);

  // The demo drawer is retained only for demo enrollments.
  // Real backend courses open the actual course player.
  const selectedEntry = activeCourseParam
    ? demoEntries.find(
        (entry) => entry.course.id === activeCourseParam
      ) ?? null
    : null;

  const avgProgress =
    enriched.length > 0
      ? Math.round(
          enriched.reduce(
            (sum, item) => sum + item.stats.progressPct,
            0
          ) / enriched.length
        )
      : 0;

  const myLearningKpis: KpiMetricItem[] = [
    {
      id: "ml-enrolled",
      label: "Enrolled Courses",
      value: String(counts.all),
      caption: "Your learning library",
      icon: BookOpen,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "ml-in-progress",
      label: "In Progress",
      value: String(counts.in_progress),
      caption: "Currently studying",
      icon: PlayCircle,
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "ml-completed",
      label: "Completed",
      value: String(counts.completed),
      caption: "Finished courses",
      icon: CheckCircle2,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "ml-avg-progress",
      label: "Average Progress",
      value: `${avgProgress}%`,
      caption: "Across enrolled courses",
      icon: TrendingUp,
      isAvailable: true,
      tone: "brand",
    },
  ];

  const closeCoursePlayer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("course");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Courses"
        title="My Learning"
        description="Access your enrolled courses, continue lessons, and track your learning progress."
        actions={
          <Link
            to="/learn/explore"
            className={cn(
              buttonVariants({ variant: "default", size: "sm" })
            )}
          >
            Browse More Courses
          </Link>
        }
      />

      <KpiCardGrid
        items={myLearningKpis}
        columns={4}
        ariaLabel="My Learning summary metrics"
      />

      {loadError && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Unable to refresh your real enrolled courses: {loadError}
          <p className="mt-1 text-xs">
            Demo learning data is still available. Refresh the page after
            checking your connection.
          </p>
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(selectedEntry)}
        onClose={closeCoursePlayer}
        title={selectedEntry?.course.title ?? "Course Modules"}
        subtitle={selectedEntry?.course.category}
        headerBadge={
          selectedEntry ? (
            <Badge variant="brand">
              {selectedEntry.stats.progressPct}% Complete
            </Badge>
          ) : undefined
        }
      >
        {selectedEntry && (
          <div className="space-y-4">
            <CourseThumbnail
              src={selectedEntry.course.thumbnail_url}
              alt={selectedEntry.course.title}
              className="aspect-video w-full rounded-xl border border-[#E2E8F0]"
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
                Demo Course Modules
              </p>

              {selectedEntry.enrollment.modules.map((mod, index) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() =>
                    toggleModuleComplete(
                      selectedEntry.course.id,
                      mod.id
                    )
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
            placeholder="Search my courses..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {loading && (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-center text-sm text-[#64748B]">
          Loading your enrolled courses...
        </div>
      )}

      {!loading && visible.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No courses in this learning filter"
          description="Try another learning tab or explore courses from the catalog."
          action={
            <Link
              to="/learn/explore"
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" })
              )}
            >
              Explore Courses
            </Link>
          }
        />
      ) : (
        <>
        {isEmployee && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Enrollment type filter">
          {(
            [
              { id: "all", label: `All (${enriched.length})` },
              {
                id: "assigned",
                label: `Company Assigned (${enriched.filter((e) => assignedByCourseId.has(e.course.id)).length})`,
              },
              {
                id: "self",
                label: `Self-Enrolled (${enriched.filter((e) => !assignedByCourseId.has(e.course.id)).length})`,
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSourceFilter(opt.id)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                sourceFilter === opt.id
                  ? "bg-[#6D28D9] text-white"
                  : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DDD6FE] hover:text-[#6D28D9]"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((item, idx) => {
            const statusLabel =
              item.stats.status === "completed"
                ? "Completed"
                : item.stats.status === "in_progress"
                  ? "In Progress"
                  : "Not Started";
            const ctaLabel =
              item.stats.status === "completed"
                ? "Review Course"
                : item.stats.status === "not_started"
                  ? "Start Learning"
                  : "Continue Learning";
            const playTo = `/learn/courses/${encodeURIComponent(item.course.id)}/play`;
            const detailsTo = `/learn/courses/${encodeURIComponent(item.course.id)}`;

            if (isEmployee) {
              const cardTheme =
                EMPLOYEE_CARD_PALETTE[idx % EMPLOYEE_CARD_PALETTE.length];
              return (
                <div
                  key={`${item.source}-${item.course.id}`}
                  data-testid="employee-my-learning-card"
                  className={cn(
                    "flex flex-col justify-between rounded-2xl border p-5 text-white shadow-sm transition-all hover:shadow-md",
                    cardTheme
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-semibold tracking-wide text-white/80 uppercase">
                        {item.course.category || "Course"}
                        {item.course.level ? ` · ${item.course.level}` : ""}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-white/30 bg-white/95 text-[#171717]"
                      >
                        {statusLabel}
                      </Badge>
                    </div>

                    <div>
                      <h3 className="line-clamp-2 text-base font-bold text-white">
                        {item.course.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-white/80">
                        Instructor: {item.course.instructor_name || "HRX Instructor"}
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-white/80">
                          {item.source === "demo"
                            ? `${item.stats.completedModules}/${item.stats.totalModules} lessons`
                            : "Course Progress"}
                        </span>
                        <span className="font-bold text-white">
                          {item.stats.progressPct}%
                        </span>
                      </div>
                      <ProgressBar value={item.stats.progressPct} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/15 pt-3.5">
                    <Link
                      to={detailsTo}
                      className="text-xs font-semibold text-white/85 hover:text-white"
                    >
                      Details
                    </Link>
                    <Link
                      to={playTo}
                      className={cn(
                        buttonVariants({ variant: "secondary", size: "xs" }),
                        "gap-1.5 bg-white text-[#171717] hover:bg-white/90"
                      )}
                    >
                      <PlayCircle className="size-3.5" />
                      {ctaLabel}
                    </Link>
                  </div>
                </div>
              );
            }

            return (
              <CourseCard
                key={`${item.source}-${item.course.id}`}
                variant="enrolled"
                course={item.course}
                to={playTo}
                secondaryTo={detailsTo}
                secondaryLabel="Details"
                badgeText={statusLabel}
                progressPct={item.stats.progressPct}
                completedLessons={
                  item.source === "demo"
                    ? item.stats.completedModules
                    : undefined
                }
                totalLessons={
                  item.source === "demo"
                    ? item.stats.totalModules
                    : undefined
                }
                ctaLabel={ctaLabel}
              />
            );
          })}
        </div>
        </>
      )}
    </div>
  );
}
