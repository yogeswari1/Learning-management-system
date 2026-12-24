import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowDownWideNarrow,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileEdit,
  Grid2X2,
  Layers,
  List,
  MoreHorizontal,
  Pencil,
  PlusCircle,
  Search,
  Send,
  Star,
  Users,
  X,
} from "lucide-react";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { InstructorSecondaryNavigation } from "@/pages/instructor/InstructorSecondaryNavigation";
import { InstructorKpiGrid } from "@/pages/instructor/InstructorInsights";
import {
  DEFAULT_COURSE_THUMBNAIL,
  getCourseThumbnailUrl,
} from "@/lib/course-thumbnails";
import {
  fetchInstructorCourses,
  fetchInstructorDashboard,
  submitInstructorCourseForReview,
  toggleInstructorCoursePublish,
  type InstructorCourseRecord,
  type InstructorCourseStatus,
} from "@/lib/instructors-api";

const STATUS_FILTERS: Array<{ value: "all" | InstructorCourseStatus; label: string }> =
  [
    { value: "all", label: "All Courses" },
    { value: "draft", label: "Draft" },
    { value: "submitted", label: "Submitted" },
    { value: "under_review", label: "Under Review" },
    { value: "approved", label: "Approved" },
    { value: "published", label: "Published" },
    { value: "rejected", label: "Rejected" },
    { value: "archived", label: "Archived" },
  ];

export function InstructorCoursesPage() {
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [revenueByCourse, setRevenueByCourse] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | InstructorCourseStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("title");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [previewCourse, setPreviewCourse] = useState<InstructorCourseRecord | null>(
    null
  );

  async function loadCourses() {
    setLoading(true);
    setError(null);
    try {
      const [res, dashboard] = await Promise.all([
        fetchInstructorCourses(),
        fetchInstructorDashboard(),
      ]);
      setCourses(res.results ?? []);
      setRevenueByCourse(
        Object.fromEntries(
          (dashboard.course_performance ?? []).map((course) => [
            course.id,
            course.revenue,
          ])
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load courses.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadCourses();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const results = courses.filter((course) => {
      if (statusFilter !== "all" && course.status !== statusFilter) return false;
      if (categoryFilter !== "all" && course.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.domain.toLowerCase().includes(q)
      );
    });
    return results.sort((left, right) => {
      if (sortBy === "price-asc") return Number(left.price) - Number(right.price);
      if (sortBy === "students-desc") return right.enrollments_count - left.enrollments_count;
      if (sortBy === "rating-desc") {
        return (right.average_rating ?? -1) - (left.average_rating ?? -1);
      }
      return left.title.localeCompare(right.title);
    });
  }, [categoryFilter, courses, search, sortBy, statusFilter]);
  const pageSize = statusFilter === "all" ? Math.max(48, filtered.length) : 12;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageCourses = filtered.slice((page - 1) * pageSize, page * pageSize);
  const categories = [...new Set(courses.map((course) => course.category))].sort();
  const courseKpis = [
    { label: "Total Courses", value: courses.length, icon: BookOpen, detail: "Across all statuses" },
    { label: "Published", value: courses.filter((course) => course.status === "published").length, icon: CheckCircle2, detail: "Live in the course catalog" },
    { label: "Drafts", value: courses.filter((course) => course.status === "draft").length, icon: FileEdit, detail: "Ready for further editing" },
    { label: "Under Review", value: courses.filter((course) => course.status === "submitted" || course.status === "under_review").length, icon: ClipboardCheck, detail: "Awaiting a review decision" },
  ];
  const allPageSelected =
    pageCourses.length > 0 && pageCourses.every((course) => selectedIds.includes(course.id));

  async function handleSubmitForReview(courseId: string) {
    setSubmittingId(courseId);
    setError(null);
    setFeedback(null);
    try {
      const updated = await submitInstructorCourseForReview(courseId);
      setCourses((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      setFeedback(
        `"${updated.title}" has been submitted for Super Admin approval review.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit course for review."
      );
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleTogglePublish(course: InstructorCourseRecord) {
    const action = course.status === "published" ? "unpublish" : "publish";
    setSubmittingId(course.id);
    setError(null);
    setFeedback(null);
    try {
      const updated = await toggleInstructorCoursePublish(course.id, action);
      setCourses((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      setFeedback(
        action === "publish"
          ? `"${updated.title}" is now Published and live in the Learner Portal.`
          : `"${updated.title}" has been unpublished and moved to Draft.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Could not ${action} course.`
      );
    } finally {
      setSubmittingId(null);
    }
  }

  function toggleCourseSelection(courseId: string) {
    setSelectedIds((current) =>
      current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId]
    );
  }

  function togglePageSelection() {
    setSelectedIds((current) =>
      allPageSelected
        ? current.filter((id) => !pageCourses.some((course) => course.id === id))
        : [...new Set([...current, ...pageCourses.map((course) => course.id)])]
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Instructor Catalog"
        title="My Courses"
        description="Author draft courses, structure modules and resources, preview lessons, and submit for Super Admin approval."
        actions={
          <Link
            to="/instructor/courses/new"
            className={buttonVariants({
              size: "sm",
              className: "bg-[#6D28D9] text-white hover:bg-[#5B21B6]",
            })}
          >
              <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
              Create New Course
          </Link>
        }
      />
      <InstructorSecondaryNavigation section="courses" />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <Card className="border-[#E8E4F3] shadow-sm">
        <CardContent className="space-y-3 p-4">
          <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_repeat(3,minmax(150px,190px))]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search courses..."
                className="pl-9"
                aria-label="Search instructor courses"
              />
            </div>
            <label className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#64748B]">
              <span className="shrink-0">Status</span>
              <select
                aria-label="Filter courses by status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as "all" | InstructorCourseStatus);
                  setPage(1);
                }}
                className="min-w-0 flex-1 bg-transparent py-2.5 font-medium text-[#334155] outline-none"
              >
                {STATUS_FILTERS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#64748B]">
              <span className="shrink-0">Category</span>
              <select
                aria-label="Filter courses by category"
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setPage(1);
                }}
                className="min-w-0 flex-1 bg-transparent py-2.5 font-medium text-[#334155] outline-none"
              >
                <option value="all">All categories</option>
                {categories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs text-[#64748B]">
              <ArrowDownWideNarrow className="size-4 shrink-0" />
              <span className="sr-only">Sort courses</span>
              <select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="min-w-0 flex-1 bg-transparent py-2.5 font-medium text-[#334155] outline-none"
              >
                <option value="title">Title A–Z</option>
                <option value="price-asc">Price: Low to high</option>
                <option value="students-desc">Students: Most first</option>
                <option value="rating-desc">Rating: Highest first</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
            <p className="text-xs text-[#64748B]" aria-live="polite">
              {filtered.length} {filtered.length === 1 ? "course" : "courses"}
              {selectedIds.length > 0 && ` · ${selectedIds.length} selected`}
            </p>
            <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`rounded-md p-1.5 transition-colors ${viewMode === "grid" ? "bg-white text-[#6D28D9] shadow-sm" : "text-[#64748B] hover:text-[#334155]"}`}
              >
                <Grid2X2 className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={`rounded-md p-1.5 transition-colors ${viewMode === "table" ? "bg-white text-[#6D28D9] shadow-sm" : "text-[#64748B] hover:text-[#334155]"}`}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Course status categories">
        {STATUS_FILTERS.map((option) => {
          const count =
            option.value === "all"
              ? courses.length
              : courses.filter((c) => c.status === option.value).length;
          const active = statusFilter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatusFilter(option.value);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#C4B5FD] hover:text-[#171717]"
              }`}
            >
              <span>{option.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#64748B]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <BookOpen className="mx-auto size-10 text-[#94A3B8]" />
            <h2 className="mt-3 text-base font-bold text-[#171717]">
              {courses.length === 0 ? "You have not created any courses yet" : "No courses match the active filters"}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
              {courses.length === 0
                ? "Start by drafting your course metadata, uploading curriculum sections, and submitting it for Super Admin review."
                : "Try changing the search, category, or status filters."}
            </p>
            {courses.length === 0 && (
              <Link
                to="/instructor/courses/new"
                className={buttonVariants({ size: "sm", className: "mt-4 bg-[#6D28D9] text-white hover:bg-[#5B21B6]" })}
              >
                Create Your First Course
              </Link>
            )}
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pageCourses.map((course) => {
            const canSubmit = course.status === "draft" || course.status === "rejected";
            return (
              <Card key={course.id} className="overflow-hidden border-[#E8E4F3] py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md">
                <div className="relative aspect-[16/8] overflow-hidden bg-[#0F172A]">
                  <img
                    src={getCourseThumbnailUrl(course.title, course.thumbnail_url, course.category)}
                    alt={course.title}
                    onError={(e) => {
                      if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                        e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                      }
                    }}
                    className="size-full object-cover opacity-55 transition-transform duration-300 hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-[#0F172A]/95 via-[#0F172A]/60 to-[#0F172A]/35 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                        {course.category || "Course"}
                      </span>
                      <CourseStatusBadge status={course.status} />
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="line-clamp-2 text-sm font-extrabold leading-snug text-white">
                        {course.title}
                      </h4>
                      <div className="h-0.5 w-8 rounded-full bg-amber-400" />
                      <p className="text-[9px] font-semibold uppercase tracking-widest text-white/65">
                        HRX LMS · INSTRUCTOR STUDIO
                      </p>
                    </div>
                  </div>
                </div>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#6D28D9]">{course.category}</p>
                      <h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-bold text-[#171717]">{course.title}</h3>
                    </div>
                    <span className="shrink-0 font-semibold text-[#171717]">${Number(course.price).toFixed(2)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-[#F1F5F9] py-2 text-[11px] text-[#64748B]">
                    <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{course.enrollments_count} students</span>
                    <span className="inline-flex items-center gap-1"><Star className="size-3.5 fill-amber-400 text-amber-500" />{course.average_rating?.toFixed(1) ?? "New"} ({course.reviews_count})</span>
                    <span className="w-full">Updated {new Date(course.updated_at).toLocaleDateString()}</span>
                  </div>
                  {course.review_notes && (
                    <p className="line-clamp-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
                      <strong>Review note:</strong> {course.review_notes}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setPreviewCourse(course)} className="flex-1">
                      <Eye className="mr-1.5 size-3.5" /> Preview
                    </Button>
                    <Link to={`/instructor/courses/${course.id}/edit`} className={buttonVariants({ variant: "outline", size: "sm", className: "flex-1" })}>
                      <Pencil className="mr-1.5 size-3.5" /> Edit
                    </Link>
                    <details className="relative">
                      <summary aria-label={`More actions for ${course.title}`} className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]">
                        <MoreHorizontal className="size-4" />
                      </summary>
                      <div className="absolute right-0 z-20 mt-1 grid min-w-44 gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                        <Link className="rounded px-2.5 py-2 text-xs text-[#334155] hover:bg-[#F5F3FF]" to={`/instructor/courses/${course.id}/curriculum`}>
                          <Layers className="mr-2 inline size-3.5" /> Manage curriculum
                        </Link>
                        <button
                          type="button"
                          disabled={submittingId === course.id}
                          onClick={() => handleTogglePublish(course)}
                          className="rounded px-2.5 py-2 text-left text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                        >
                          <CheckCircle2 className="mr-2 inline size-3.5" />
                          {course.status === "published" ? "Unpublish" : "Publish"}
                        </button>
                        {canSubmit && (
                          <button type="button" disabled={submittingId === course.id} onClick={() => handleSubmitForReview(course.id)} className="rounded px-2.5 py-2 text-left text-xs text-[#6D28D9] hover:bg-[#F5F3FF] disabled:opacity-50">
                            <Send className="mr-2 inline size-3.5" />{submittingId === course.id ? "Submitting..." : "Submit for review"}
                          </button>
                        )}
                      </div>
                    </details>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden border-[#E8E4F3] shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-xs">
              <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Select all visible courses" checked={allPageSelected} onChange={togglePageSelection} className="size-4 rounded border-[#CBD5E1] accent-[#6D28D9]" />
                  </th>
                  <th className="px-3 py-3 font-semibold">Course</th>
                  <th className="px-3 py-3 font-semibold">Category</th>
                  <th className="px-3 py-3 text-right font-semibold">Price</th>
                  <th className="px-3 py-3 text-right font-semibold">Students</th>
                  <th className="px-3 py-3 text-right font-semibold">Revenue</th>
                  <th className="px-3 py-3 text-right font-semibold">Rating</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Last updated</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pageCourses.map((course) => {
                  const canSubmit = course.status === "draft" || course.status === "rejected";
                  return (
                    <tr key={course.id} className="transition-colors hover:bg-[#FAF9FC]">
                      <td className="px-4 py-3">
                        <input type="checkbox" aria-label={`Select ${course.title}`} checked={selectedIds.includes(course.id)} onChange={() => toggleCourseSelection(course.id)} className="size-4 rounded border-[#CBD5E1] accent-[#6D28D9]" />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-64 items-center gap-3">
                          <div className="size-12 shrink-0 overflow-hidden rounded-md bg-[#F1F5F9]">
                            <img
                              src={getCourseThumbnailUrl(course.title, course.thumbnail_url, course.category)}
                              alt={course.title}
                              onError={(e) => {
                                if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                                  e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                                }
                              }}
                              className="size-full object-cover"
                            />
                          </div>
                          <span className="max-w-64 font-semibold text-[#334155]">{course.title}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[#64748B]">{course.category}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#334155]">${Number(course.price).toFixed(2)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-[#64748B]">{course.enrollments_count}</td>
                      <td className="px-3 py-3 text-right font-medium tabular-nums text-[#334155]">${(revenueByCourse[course.id] ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                      <td className="px-3 py-3 text-right">
                        <span className="inline-flex items-center gap-1 text-[#475569]"><Star className="size-3 fill-amber-400 text-amber-500" />{course.average_rating?.toFixed(1) ?? "—"}</span>
                      </td>
                      <td className="px-3 py-3"><CourseStatusBadge status={course.status} /></td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#64748B]">{new Date(course.updated_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Preview ${course.title}`} onClick={() => setPreviewCourse(course)}><Eye className="size-4" /></Button>
                          <Link to={`/instructor/courses/${course.id}/edit`} aria-label={`Edit ${course.title}`} className={buttonVariants({ variant: "ghost", size: "icon-sm" })}><Pencil className="size-4" /></Link>
                          <details className="relative">
                            <summary aria-label={`More actions for ${course.title}`} className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-[#475569] hover:bg-[#F1F5F9]"><MoreHorizontal className="size-4" /></summary>
                            <div className="absolute right-0 z-20 mt-1 grid min-w-44 gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                              <Link className="rounded px-2.5 py-2 text-xs text-[#334155] hover:bg-[#F5F3FF]" to={`/instructor/courses/${course.id}/curriculum`}><Layers className="mr-2 inline size-3.5" />Manage curriculum</Link>
                              {canSubmit && <button type="button" disabled={submittingId === course.id} onClick={() => handleSubmitForReview(course.id)} className="rounded px-2.5 py-2 text-left text-xs text-[#6D28D9] hover:bg-[#F5F3FF] disabled:opacity-50"><Send className="mr-2 inline size-3.5" />{submittingId === course.id ? "Submitting..." : "Submit for review"}</button>}
                            </div>
                          </details>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {!loading && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#64748B]">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} courses
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
              <ChevronLeft className="mr-1 size-4" /> Previous
            </Button>
            <span className="min-w-16 text-center text-xs font-medium text-[#475569]">Page {page} of {pageCount}</span>
            <Button type="button" variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>
              Next <ChevronRight className="ml-1 size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Course Preview Dialog */}
      <InstructorKpiGrid items={courseKpis} loading={loading} />

      {previewCourse && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Course preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <CourseStatusBadge status={previewCourse.status} />
                <h2 className="mt-2 text-lg font-bold text-[#171717]">
                  {previewCourse.title}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {previewCourse.domain} · {previewCourse.category} ·{" "}
                  {previewCourse.level} · ${Number(previewCourse.price).toFixed(2)}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close preview"
                onClick={() => setPreviewCourse(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-4 space-y-4 text-sm text-[#334155]">
              <p>{previewCourse.description}</p>
              {previewCourse.learning_outcomes.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    What learners will gain
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs">
                    {previewCourse.learning_outcomes.map((o, idx) => (
                      <li key={idx}>{o}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                  Curriculum Outline ({previewCourse.sections.length} sections)
                </h3>
                {previewCourse.sections.length === 0 ? (
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    No curriculum sections added yet.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {previewCourse.sections.map((sec) => (
                      <div
                        key={sec.id}
                        className="rounded-lg border border-[#E2E8F0] p-3"
                      >
                        <p className="text-xs font-bold text-[#171717]">
                          {sec.title}
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-[#64748B]">
                          {sec.lectures.map((lec) => (
                            <li key={lec.id} className="flex justify-between">
                              <span>
                                [{lec.lecture_type}] {lec.title}
                              </span>
                              <span>{lec.duration_minutes}m</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
