import { CheckCircle2, Circle, Layers, TrendingUp } from "lucide-react";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard, type KpiMetricItem } from "@/components/ui/kpi-card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { computeEnrollmentStats } from "@/data/learnerDemoData";
import { cn } from "@/lib/utils";

export function LearnerProgressPage() {
  const { enrollments, kpis, toggleModuleComplete } = useLearnerDemo();
  const { courses: demoStoreCourses } = useDemoPlatformStore();

  const rows = enrollments
    .map((enrollment) => {
      const course = demoStoreCourses.find((c) => c.id === enrollment.courseId);
      const stats = computeEnrollmentStats(enrollment);
      return course ? { enrollment, course, stats } : null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const totalModules = rows.reduce((s, r) => s + r.stats.totalModules, 0);
  const completedModules = rows.reduce(
    (s, r) => s + r.stats.completedModules,
    0
  );
  const overallCompletionPct =
    totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;

  const summaryKpis: KpiMetricItem[] = [
    {
      id: "overall-completion",
      label: "Overall Course Completion",
      value: `${overallCompletionPct}%`,
      caption: `${completedModules} of ${totalModules} modules finished`,
      icon: TrendingUp,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "modules-completed",
      label: "Completed Modules",
      value: String(completedModules),
      caption: `Across ${rows.length} enrolled courses`,
      icon: CheckCircle2,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "total-modules",
      label: "Total Assigned Modules",
      value: String(totalModules),
      caption: "Click any module below to toggle demo state",
      icon: Layers,
      isAvailable: true,
      tone: "neutral",
    },
    {
      id: "courses-completed",
      label: "Completed Courses",
      value: String(kpis.completedCourses),
      caption: `${kpis.inProgressCourses} currently in progress`,
      icon: CheckCircle2,
      isAvailable: true,
      tone: "brand",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Analytics"
        title="Learning Progress"
        description="Monitor overall curriculum mastery, course-wise completion rates, and module checkpoints."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryKpis.map((item) => (
          <KpiCard key={item.id} item={item} showInlineBadge={false} />
        ))}
      </div>

      {/* Overall Completion Card */}
      <Card className="border-[#E2E8F0] bg-white">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-bold text-[#171717]">
            Overall Curriculum Progress
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-xs text-[#64748B]">
            {completedModules} completed / {totalModules} total modules across
            all active demo enrollments
          </p>
          <ProgressBar
            value={overallCompletionPct}
            tone={overallCompletionPct === 100 ? "success" : "brand"}
          />
        </CardContent>
      </Card>

      {/* Course-wise Progress + Module Completion Checklists */}
      <div className="space-y-4">
        {rows.map(({ enrollment, course, stats }) => (
          <Card key={course.id} className="border-[#E2E8F0] bg-white">
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5">
                  <CourseThumbnail
                    src={course.thumbnail_url}
                    alt={course.title}
                    className="h-14 w-24 shrink-0 rounded-lg border border-[#E2E8F0]"
                    iconClassName="size-4"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="brand">{course.category}</Badge>
                      <Badge
                        variant={
                          stats.status === "completed"
                            ? "success"
                            : stats.status === "in_progress"
                              ? "warning"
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
                    <h3 className="mt-1 text-base font-bold text-[#171717]">
                      {course.title}
                    </h3>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xl font-extrabold text-[#171717] tabular-nums">
                    {stats.progressPct}%
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {stats.completedModules} / {stats.totalModules} modules
                  </p>
                </div>
              </div>

              <ProgressBar
                value={stats.progressPct}
                tone={stats.status === "completed" ? "success" : "brand"}
              />

              <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
                {enrollment.modules.map((mod, idx) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => toggleModuleComplete(course.id, mod.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                      mod.completed
                        ? "border-green-200 bg-green-50/70"
                        : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#DDD6FE]"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {mod.completed ? (
                        <CheckCircle2 className="size-4 shrink-0 text-[#16A34A]" />
                      ) : (
                        <Circle className="size-4 shrink-0 text-[#94A3B8]" />
                      )}
                      <span className="truncate font-medium text-[#171717]">
                        {idx + 1}. {mod.title}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] text-[#64748B]">
                      {mod.durationLabel}
                    </span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
