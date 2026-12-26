import { Briefcase, Calendar, CheckCircle2, PlayCircle, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { getCourseThumbnailUrl } from "@/lib/course-thumbnails";
import { cn } from "@/lib/utils";

export function EmployeeAssignedCoursesPage() {
  const { organization, assignedCourses, loading } = useEmployeeDashboard();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assigned Courses"
        description={
          organization
            ? `Courses assigned to you by ${organization.name}.`
            : "Courses assigned by your organization."
        }
        badge={organization ? organization.name : "Enterprise"}
      />

      {!loading && assignedCourses.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { label: "Total Assigned", value: assignedCourses.length, icon: Briefcase, tone: "text-[#6D28D9]" },
            { label: "Mandatory", value: assignedCourses.filter((c) => c.is_mandatory).length, icon: ShieldAlert, tone: "text-red-600" },
            { label: "Optional", value: assignedCourses.filter((c) => !c.is_mandatory).length, icon: Briefcase, tone: "text-blue-600" },
            { label: "Completed", value: assignedCourses.filter((c) => c.status === "Completed").length, icon: CheckCircle2, tone: "text-emerald-600" },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[10px] font-semibold text-[#64748B]">{kpi.label}</span>
                  <Icon className={cn("size-3.5 shrink-0", kpi.tone)} />
                </div>
                <p className="mt-1 text-base font-bold text-[#171717] dark:text-white">{kpi.value}</p>
              </div>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white"
            />
          ))}
        </div>
      ) : assignedCourses.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No assigned courses yet"
          description="Your organization administrator has not assigned any courses to you yet."
          action={
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
            >
              Explore Marketplace
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {assignedCourses.map((course) => (
            <div
              key={course.assignment_id || course.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-all hover:border-[#DDD6FE] hover:shadow-sm"
            >
              <div>
                <CourseThumbnail
                  src={getCourseThumbnailUrl(course.title, course.thumbnail_url, course.category)}
                  alt={course.title}
                  className="aspect-video w-full"
                />
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={course.is_mandatory ? "destructive" : "outline"}>
                      {course.is_mandatory ? (
                        <span className="flex items-center gap-1">
                          <ShieldAlert className="size-3" />
                          Mandatory
                        </span>
                      ) : (
                        "Optional"
                      )}
                    </Badge>
                    <Badge
                      variant={
                        course.status === "Completed"
                          ? "success"
                          : course.status === "In Progress"
                            ? "brand"
                            : "outline"
                      }
                    >
                      {course.status}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="line-clamp-2 text-base font-bold text-[#171717]">
                      {course.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {course.instructor_name} · {course.category}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3" />
                      Assigned: {course.assigned_date}
                    </span>
                    {course.due_date && (
                      <span className="font-semibold text-[#B45309]">
                        Due: {course.due_date}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#64748B]">Progress</span>
                      <span className="font-bold text-[#171717]">
                        {course.progress_pct}%
                      </span>
                    </div>
                    <ProgressBar value={course.progress_pct} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#F1F5F9] px-4 py-3">
                <Link
                  to={`/learn/courses/${encodeURIComponent(course.course_id)}`}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#171717]"
                >
                  Details
                </Link>
                <Link
                  to={`/learn/courses/${encodeURIComponent(course.course_id)}/play`}
                  className={cn(
                    buttonVariants({ variant: "default", size: "xs" }),
                    "gap-1.5"
                  )}
                >
                  <PlayCircle className="size-3.5" />
                  {course.progress_pct > 0 ? "Continue" : "Start Course"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
