import { useEffect, useMemo, useState } from "react";
import { BookOpen, PlayCircle, Search, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { getCourseThumbnailUrl } from "@/lib/course-thumbnails";
import { fetchLearnerMyLearning, type MyLearningRecord } from "@/lib/my-learning-api";
import { cn } from "@/lib/utils";

type CourseCollectionFilter = "all" | "assigned" | "self" | "mandatory" | "optional";

export function EmployeeMyCoursesPage() {
  const { organization, assignedCourses, loading: empLoading } = useEmployeeDashboard();
  const [records, setRecords] = useState<MyLearningRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<CourseCollectionFilter>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchLearnerMyLearning(controller.signal)
      .then(setRecords)
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const assignedMap = useMemo(() => {
    const m = new Map<string, (typeof assignedCourses)[number]>();
    for (const c of assignedCourses) m.set(c.course_id || c.id, c);
    return m;
  }, [assignedCourses]);

  const unifiedCourses = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      id: string;
      title: string;
      category: string;
      instructor: string;
      thumbnailUrl: string;
      progressPct: number;
      status: string;
      isAssigned: boolean;
      isMandatory: boolean;
      dueDate: string | null;
    }> = [];

    for (const r of records) {
      if (seen.has(r.course_id)) continue;
      seen.add(r.course_id);
      const assigned = assignedMap.get(r.course_id);
      const isAssigned = r.enrollment_type === "company_assigned" || Boolean(assigned);
      const pct = Math.round(r.progress_percent || assigned?.progress_pct || 0);
      list.push({
        id: r.course_id,
        title: r.course_title || assigned?.title || "Course",
        category: assigned?.category || "Course",
        instructor: r.instructor_name || assigned?.instructor_name || "HRX Instructor",
        thumbnailUrl: r.thumbnail_url || assigned?.thumbnail_url || "",
        progressPct: pct,
        status: pct >= 100 ? "Completed" : pct > 0 ? "In Progress" : "Not Started",
        isAssigned,
        isMandatory: Boolean(assigned?.is_mandatory),
        dueDate: assigned?.due_date ?? null,
      });
    }

    for (const a of assignedCourses) {
      const cid = a.course_id || a.id;
      if (seen.has(cid)) continue;
      seen.add(cid);
      list.push({
        id: cid,
        title: a.title,
        category: a.category,
        instructor: a.instructor_name,
        thumbnailUrl: a.thumbnail_url,
        progressPct: a.progress_pct,
        status: a.status,
        isAssigned: true,
        isMandatory: a.is_mandatory,
        dueDate: a.due_date,
      });
    }
    return list;
  }, [records, assignedCourses, assignedMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedCourses.filter((c) => {
      if (filter === "assigned" && !c.isAssigned) return false;
      if (filter === "self" && c.isAssigned) return false;
      if (filter === "mandatory" && !c.isMandatory) return false;
      if (filter === "optional" && (!c.isAssigned || c.isMandatory)) return false;
      if (q && !`${c.title} ${c.category} ${c.instructor}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [unifiedCourses, filter, search]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Courses"
        description={
          organization
            ? `Complete course collection accessible to you at ${organization.name}.`
            : "All company-assigned and self-enrolled courses."
        }
        badge={`${unifiedCourses.length} Courses`}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Course collection filter">
          {(
            [
              { id: "all", label: "All My Courses" },
              { id: "assigned", label: "Company Assigned" },
              { id: "self", label: "Self-Enrolled" },
              { id: "mandatory", label: "Mandatory" },
              { id: "optional", label: "Optional Assigned" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                filter === opt.id
                  ? "bg-[#6D28D9] text-white"
                  : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DDD6FE] hover:text-[#6D28D9]"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#64748B]" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search my courses..."
            className="h-9 pl-8 text-xs"
          />
        </div>
      </div>

      {loading || empLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No matching courses"
          description="Try selecting a different filter or clearing your search query."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-all hover:border-[#DDD6FE] hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <CourseThumbnail
                  src={getCourseThumbnailUrl(course.title, course.thumbnailUrl, course.category)}
                  alt={course.title}
                  className="aspect-video w-full"
                />
                <div className="space-y-2.5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={course.isAssigned ? "brand" : "outline"}>
                        {course.isAssigned ? "Company Assigned" : "Self-Enrolled"}
                      </Badge>
                      {course.isMandatory && (
                        <Badge variant="destructive" className="gap-1">
                          <ShieldAlert className="size-3" />
                          Mandatory
                        </Badge>
                      )}
                    </div>
                    <Badge variant={course.status === "Completed" ? "success" : "outline"}>
                      {course.status}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="line-clamp-2 text-sm font-bold text-[#171717] dark:text-white">
                      {course.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      {course.category} · {course.instructor}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#64748B]">Progress</span>
                      <span className="font-bold text-[#171717] dark:text-white">
                        {course.progressPct}%
                      </span>
                    </div>
                    <ProgressBar value={course.progressPct} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#F1F5F9] px-4 py-3 dark:border-slate-800">
                <Link
                  to={`/learn/courses/${encodeURIComponent(course.id)}`}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#171717]"
                >
                  Details
                </Link>
                <Link
                  to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
                  className={cn(buttonVariants({ variant: "default", size: "xs" }), "gap-1.5")}
                >
                  <PlayCircle className="size-3.5" />
                  {course.progressPct > 0 ? "Continue Learning" : "Start Learning"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
