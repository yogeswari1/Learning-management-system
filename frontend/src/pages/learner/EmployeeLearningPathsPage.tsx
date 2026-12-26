import { CheckCircle2, Map, PlayCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { cn } from "@/lib/utils";

export function EmployeeLearningPathsPage() {
  const { organization, learningPaths, loading } = useEmployeeDashboard();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Role-Based Learning Paths"
        description={
          organization
            ? `Structured skill tracks curated for ${organization.name} engineering & data teams.`
            : "Structured role-based enterprise learning paths."
        }
        badge="Career Tracks"
      />

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white"
            />
          ))}
        </div>
      ) : learningPaths.length === 0 ? (
        <EmptyState
          icon={Map}
          title="No learning paths available"
          description="Role-based learning paths will appear here once configured."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {learningPaths.map((path) => (
            <div
              key={path.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-[#171717]">
                      {path.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {path.description}
                    </p>
                  </div>
                  <Badge variant="brand">
                    {path.courses_count} Courses
                  </Badge>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#64748B]">
                      Overall Path Progress
                    </span>
                    <span className="font-bold text-[#171717]">
                      {path.progress_pct}%
                    </span>
                  </div>
                  <ProgressBar value={path.progress_pct} />
                </div>

                <div className="space-y-2 pt-1">
                  {path.courses.map((course, idx) => (
                    <div
                      key={course.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#EDE9FE] text-xs font-bold text-[#6D28D9]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <Link
                            to={`/learn/courses/${encodeURIComponent(course.id)}`}
                            className="block truncate text-xs font-bold text-[#171717] hover:text-[#6D28D9]"
                          >
                            {course.title}
                          </Link>
                          <p className="text-[11px] text-[#64748B]">
                            {course.level} · {course.duration_label} · {course.progress_pct}%
                          </p>
                        </div>
                      </div>

                      <Link
                        to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "xs" }),
                          "shrink-0 gap-1"
                        )}
                      >
                        {course.progress_pct >= 100 ? (
                          <CheckCircle2 className="size-3.5 text-[#16A34A]" />
                        ) : (
                          <PlayCircle className="size-3.5" />
                        )}
                        {course.progress_pct >= 100 ? "Done" : "Learn"}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
