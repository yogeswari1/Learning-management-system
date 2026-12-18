import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  Eye,
  FileEdit,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Label } from "@/components/ui/label";
import { SampleDataNotice } from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";
import {
  deleteDemoCourse,
  markResourceBackendMode,
  updateDemoCourse,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  COURSES_ENDPOINT,
  fetchCourses,
  type CourseRecord,
  type CourseStatus,
  type CourseStatusFilter,
} from "@/lib/courses-api";
import { formatCount, formatRevenue, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type ListLoadState = "loading" | "ready" | "unavailable" | "error";

const PAGE_SIZE = 10;

const STATUS_TABS: readonly { value: CourseStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

type CourseViewMode = "table" | "grid";

export function CoursesListPage() {
  const { user } = useAuth();
  const location = useLocation();
  const { courses: demoStoreCourses, enrollments: demoStoreEnrollments } =
    useDemoPlatformStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get("search") ?? "";
  const [trackedUrlSearch, setTrackedUrlSearch] = useState(urlSearch);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch.trim());
  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>("all");
  const [viewMode, setViewMode] = useState<CourseViewMode>("table");
  const [page, setPage] = useState(1);

  if (urlSearch !== trackedUrlSearch) {
    setTrackedUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch.trim());
    setPage(1);
  }

  const [loadState, setLoadState] = useState<ListLoadState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [showApi404Details, setShowApi404Details] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(
    () => (location.state as { demoNotice?: string } | null)?.demoNotice ?? null
  );
  const [deleteTarget, setDeleteTarget] = useState<CourseRecord | null>(null);
  const [editTarget, setEditTarget] = useState<CourseRecord | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    category: "",
    price: "",
    status: "published" as CourseStatus,
    description: "",
  });
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const applyCoursesSuccess = useCallback(
    (
      data: {
        count: number;
        next: string | null;
        previous: string | null;
        results: CourseRecord[];
      },
      targetPage: number
    ) => {
      setCourses(data.results);
      setTotalCount(data.count);
      const totalPages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
      setHasNext(Boolean(data.next) || targetPage < totalPages);
      setHasPrevious(Boolean(data.previous) || targetPage > 1);
      setErrorMessage(null);
      setStatusCode(null);
      markResourceBackendMode("courses", "live");
      setLoadState("ready");
    },
    []
  );

  const applyCoursesFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      setStatusCode(err.status);
      setErrorMessage(err.message);
      if (err.status === 404) {
        markResourceBackendMode("courses", "demo");
      }
      setLoadState(err.status === 404 ? "unavailable" : "error");
    } else {
      setStatusCode(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to connect to the Course Management API."
      );
      setLoadState("unavailable");
    }
    setCourses([]);
    setTotalCount(0);
  }, []);

  const loadCourses = useCallback(async () => {
    setLoadState("loading");
    setErrorMessage(null);
    setStatusCode(null);

    try {
      const data = await fetchCourses({
        search: debouncedSearch,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      });
      applyCoursesSuccess(data, page);
    } catch (err) {
      applyCoursesFailure(err);
    }
  }, [debouncedSearch, statusFilter, page, applyCoursesSuccess, applyCoursesFailure]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetchCourses(
      {
        search: debouncedSearch,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      },
      controller.signal
    )
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          applyCoursesSuccess(data, page);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!cancelled && !controller.signal.aborted) {
          applyCoursesFailure(err);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [debouncedSearch, statusFilter, page, applyCoursesSuccess, applyCoursesFailure]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
  };

  const handleStatusChange = (nextStatus: CourseStatusFilter) => {
    if (nextStatus === statusFilter) {
      return;
    }
    setLoadState("loading");
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleClearFilters = () => {
    setLoadState("loading");
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setPage(1);
    if (searchParams.has("search")) {
      const next = new URLSearchParams(searchParams);
      next.delete("search");
      setSearchParams(next, { replace: true });
    }
  };

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";
  const isSampleMode =
    loadState === "unavailable" && statusCode === 404 && !showApi404Details;
  const sampleAllRaw = isSampleMode ? demoStoreCourses : null;

  const sampleEnrollmentCounts = demoStoreEnrollments
    .filter((item) => item.status !== "cancelled")
    .reduce<Record<string, number>>((acc, item) => {
      acc[item.course_id] = (acc[item.course_id] ?? 0) + 1;
      return acc;
    }, {});
  const sampleFiltered = sampleAllRaw
    ? sampleAllRaw.filter((course) => {
        if (statusFilter !== "all" && course.status !== statusFilter) return false;
        const q = debouncedSearch.toLowerCase();
        if (!q) return true;
        return (
          course.title.toLowerCase().includes(q) ||
          course.category.toLowerCase().includes(q) ||
          course.description.toLowerCase().includes(q)
        );
      })
    : null;
  const samplePagedResults = sampleFiltered
    ? sampleFiltered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : null;

  const effectiveLoadState: ListLoadState = isSampleMode ? "ready" : loadState;
  const effectiveCourses = samplePagedResults ?? courses;
  const effectiveTotalCount = sampleFiltered
    ? sampleFiltered.length
    : totalCount;
  const effectiveHasNext = sampleFiltered
    ? page * PAGE_SIZE < sampleFiltered.length
    : hasNext;
  const effectiveHasPrevious = sampleFiltered ? page > 1 : hasPrevious;
  const sampleAllCourses = sampleAllRaw;

  const handleSampleCourseStatus = (
    course: CourseRecord,
    nextStatus: CourseStatus
  ) => {
    updateDemoCourse(course.id, { status: nextStatus }, user?.email);
    setActionMessage(
      `Updated "${course.title}" status to ${nextStatus} in Demo Mode.`
    );
  };

  const totalPages = Math.max(1, Math.ceil(effectiveTotalCount / PAGE_SIZE));
  const hasExactStatusBreakdown =
    isSampleMode ||
    (effectiveLoadState === "ready" &&
      !hasActiveFilters &&
      effectiveTotalCount === effectiveCourses.length);
  const kpiSourceCourses = sampleAllCourses ?? effectiveCourses;
  const kpiTotalCourses = sampleAllCourses
    ? sampleAllCourses.length
    : effectiveTotalCount;
  const isKpiLoading = effectiveLoadState === "loading";

  const courseKpis: KpiMetricItem[] = [
    {
      id: "total-courses",
      label: "Total Courses",
      value:
        effectiveLoadState === "ready" && (isSampleMode || !hasActiveFilters)
          ? (formatCount(kpiTotalCourses) ?? "--")
          : "--",
      caption:
        effectiveLoadState === "ready"
          ? isSampleMode
            ? "Sample catalog count"
            : hasActiveFilters
              ? "Clear filters for catalog total"
              : "Live catalog count"
          : "Awaiting courses API",
      icon: BookOpen,
      badgeText: isSampleMode
        ? "Sample Data"
        : effectiveLoadState === "ready" && !hasActiveFilters
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "brand",
      isAvailable:
        effectiveLoadState === "ready" && (isSampleMode || !hasActiveFilters),
      loading: isKpiLoading,
    },
    {
      id: "published-courses",
      label: "Published",
      value: hasExactStatusBreakdown
        ? (formatCount(
            kpiSourceCourses.filter((c) => c.status === "published").length
          ) ?? "--")
        : "--",
      caption: hasExactStatusBreakdown
        ? "Active in catalog"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting courses API",
      icon: CheckCircle2,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactStatusBreakdown
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "success",
      isAvailable: hasExactStatusBreakdown,
      loading: isKpiLoading,
    },
    {
      id: "draft-courses",
      label: "Draft",
      value: hasExactStatusBreakdown
        ? (formatCount(
            kpiSourceCourses.filter((c) => c.status === "draft").length
          ) ?? "--")
        : "--",
      caption: hasExactStatusBreakdown
        ? "In authoring workflow"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting courses API",
      icon: FileEdit,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactStatusBreakdown
          ? "Live"
          : undefined,
      badgeVariant: "warning",
      isAvailable: hasExactStatusBreakdown,
      loading: isKpiLoading,
    },
    {
      id: "archived-courses",
      label: "Archived",
      value: hasExactStatusBreakdown
        ? (formatCount(
            kpiSourceCourses.filter((c) => c.status === "archived").length
          ) ?? "--")
        : "--",
      caption: hasExactStatusBreakdown
        ? "Retired from catalog"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting courses API",
      icon: Archive,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactStatusBreakdown
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "secondary",
      isAvailable: hasExactStatusBreakdown,
      loading: isKpiLoading,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="HRX LMS · Catalog Governance"
        title="Course Management"
        description="Create, filter, and manage enterprise courses across draft, published, and archived lifecycles."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCourses()}
              disabled={loadState === "loading"}
            >
              <RefreshCw
                className={
                  loadState === "loading"
                    ? "animate-spin text-[#6D28D9]"
                    : "text-[#6D28D9]"
                }
              />
              <span>Refresh</span>
            </Button>
            <Link to="/courses/new" className={cn(buttonVariants({ size: "sm" }))}>
              <Plus />
              <span>Add New Course</span>
            </Link>
          </>
        }
      />

      {/* Summary KPI Cards */}
      <KpiCardGrid
        items={courseKpis}
        ariaLabel="Course summary metrics"
        showInlineBadges={false}
      />

      {actionMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters & Search Toolbar */}
      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search courses by title or category..."
        searchAriaLabel="Search courses"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={handleStatusChange}
        tabsAriaLabel="Course status filter"
        extraControls={
          <div
            role="group"
            aria-label="Course catalog view mode"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === "table"}
              aria-label="Table view"
              onClick={() => setViewMode("table")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "table"
                  ? "bg-white text-[#171717] shadow-xs"
                  : "text-[#64748B] hover:text-[#171717]"
              )}
            >
              <List className="size-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "grid"
                  ? "bg-white text-[#171717] shadow-xs"
                  : "text-[#64748B] hover:text-[#171717]"
              )}
            >
              <LayoutGrid className="size-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>
        }
      />

      {/* Listing States */}
      {effectiveLoadState === "loading" && (
        <TableSkeleton
          rows={5}
          columns={6}
          titleLabel="Loading courses from backend API"
        />
      )}

      {effectiveLoadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>
                {statusCode === 404
                  ? "Course Management API Not Implemented (404)"
                  : "Course Management API Unavailable"}
              </span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage ??
                "The backend course catalog endpoints are not available yet."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-warning-foreground/90">
            <p>
              <span className="font-semibold">Expected List / Create Endpoint:</span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / POST {COURSES_ENDPOINT}
              </code>
            </p>
            <p>
              <span className="font-semibold">Expected Detail / Update Endpoint:</span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / PATCH {COURSES_ENDPOINT}:id/
              </code>
            </p>
            <p className="text-[11px] text-warning-foreground/80">
              No mock courses or hardcoded catalog records are displayed.
            </p>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Courses</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage ?? "An unexpected API error occurred."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCourses()}
            >
              <RefreshCw className="text-[#6D28D9]" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveCourses.length === 0 && (
        <EmptyState
          icon={BookOpen}
          title={
            hasActiveFilters
              ? "No courses match your filters"
              : "No courses created yet"
          }
          description={
            hasActiveFilters
              ? "Adjust your search query or status filter to view available courses."
              : "Create your first course to populate the HRX LMS enterprise catalog."
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Link to="/courses/new" className={cn(buttonVariants({ size: "sm" }))}>
                <Plus />
                <span>Add New Course</span>
              </Link>
            )
          }
        />
      )}

      {effectiveLoadState === "ready" && effectiveCourses.length > 0 && (
        <DataTableShell
          title="Course Catalog"
          description={`${effectiveTotalCount} ${
            effectiveTotalCount === 1 ? "course" : "courses"
          } total`}
          headerBadge={
            !isSampleMode ? <Badge variant="brand">Live API</Badge> : undefined
          }
          page={page}
          totalPages={totalPages}
          totalCount={effectiveTotalCount}
          itemLabelSingular="course"
          itemLabelPlural="courses"
          hasPrevious={effectiveHasPrevious}
          hasNext={effectiveHasNext}
          onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
          onNextPage={() => setPage((p) => p + 1)}
        >
          {viewMode === "table" ? (
            <table className="block w-full text-left text-sm lg:table">
              <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
                <tr>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Enrolled</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
                {effectiveCourses.map((course) => {
                  const enrolledCount = isSampleMode
                    ? (sampleEnrollmentCounts[course.id] ?? 0)
                    : null;

                  return (
                    <tr
                      key={course.id}
                      className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                    >
                      <td className="block pb-2.5 lg:table-cell lg:px-5 lg:py-3.5">
                        <div className="flex items-center gap-3.5">
                          <CourseThumbnail
                            src={course.thumbnail_url}
                            alt={course.title}
                            className="h-10 w-16 shrink-0 rounded-lg border border-[#E2E8F0]"
                            iconClassName="size-4"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/courses/${encodeURIComponent(course.id)}`}
                              className="block truncate font-semibold text-[#171717] hover:text-[#6D28D9]"
                            >
                              {course.title}
                            </Link>
                            <p className="line-clamp-1 max-w-xs text-xs text-[#64748B]">
                              {course.description || "No description provided."}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Category
                        </span>
                        <span>{course.category}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold tabular-nums text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Price
                        </span>
                        <span>{formatRevenue(course.price, course.currency) ?? "—"}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold tabular-nums text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Enrolled
                        </span>
                        <span>
                          {enrolledCount !== null
                            ? `${enrolledCount} ${enrolledCount === 1 ? "learner" : "learners"}`
                            : "—"}
                        </span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Status
                        </span>
                        <CourseStatusBadge status={course.status} />
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Created
                        </span>
                        <span>{formatShortDate(course.created_at ?? course.updated_at ?? "")}</span>
                      </td>
                      <td className="block border-t border-[#E2E8F0] pt-2.5 text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            to={`/courses/${encodeURIComponent(course.id)}`}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "xs" })
                            )}
                          >
                            <Eye />
                            <span>View</span>
                          </Link>
                          {!isSampleMode ? (
                            <Link
                              to={`/courses/${encodeURIComponent(course.id)}/edit`}
                              className={cn(
                                buttonVariants({ variant: "outline", size: "xs" })
                              )}
                            >
                              <Pencil className="text-[#6D28D9]" />
                              <span>Edit</span>
                            </Link>
                          ) : (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() => {
                                  setEditTarget(course);
                                  setEditForm({
                                    title: course.title,
                                    category: course.category,
                                    price: String(course.price ?? ""),
                                    status: course.status,
                                    description: course.description ?? "",
                                  });
                                }}
                              >
                                <Pencil className="text-[#6D28D9]" />
                                <span>Edit</span>
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                  handleSampleCourseStatus(
                                    course,
                                    course.status === "published"
                                      ? "draft"
                                      : "published"
                                  )
                                }
                              >
                                {course.status === "published"
                                  ? "Unpublish"
                                  : "Publish"}
                              </Button>
                              {course.status !== "archived" && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  aria-label={`Archive ${course.title}`}
                                  onClick={() =>
                                    handleSampleCourseStatus(course, "archived")
                                  }
                                >
                                  <Archive className="size-3.5 text-[#64748B]" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                aria-label={`Delete ${course.title}`}
                                onClick={() => setDeleteTarget(course)}
                              >
                                <Trash2 className="size-3.5 text-[#DC2626]" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="grid gap-4 bg-[#F8FAFC]/50 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {effectiveCourses.map((course) => (
                <div
                  key={course.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs transition-all hover:border-[#DDD6FE] hover:shadow-sm"
                >
                  <div className="relative aspect-video w-full overflow-hidden border-b border-[#E2E8F0] bg-[#F5F3FF]">
                    <CourseThumbnail
                      src={course.thumbnail_url}
                      alt={course.title}
                      className="size-full transition-transform duration-300 group-hover:scale-[1.02]"
                      iconClassName="size-8"
                    />
                    <div className="absolute top-3 right-3">
                      <CourseStatusBadge status={course.status} />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold tracking-wider text-[#6D28D9] uppercase">
                        {course.category}
                      </p>
                      <Link
                        to={`/courses/${encodeURIComponent(course.id)}`}
                        className="block line-clamp-2 text-base font-bold text-[#171717] hover:text-[#6D28D9]"
                      >
                        {course.title}
                      </Link>
                      <p className="line-clamp-2 text-xs text-[#64748B]">
                        {course.description || "No description provided."}
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                      <span className="text-sm font-bold tabular-nums text-[#171717]">
                        {formatRevenue(course.price, course.currency) ?? "—"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/courses/${encodeURIComponent(course.id)}`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" })
                          )}
                        >
                          <Eye />
                          <span>View</span>
                        </Link>
                        {!isSampleMode ? (
                          <Link
                            to={`/courses/${encodeURIComponent(course.id)}/edit`}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "xs" })
                            )}
                          >
                            <Pencil className="text-[#6D28D9]" />
                            <span>Edit</span>
                          </Link>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() =>
                              handleSampleCourseStatus(
                                course,
                                course.status === "published"
                                  ? "draft"
                                  : "published"
                              )
                            }
                          >
                            {course.status === "published"
                              ? "Unpublish"
                              : "Publish"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DataTableShell>
      )}

      {loadState === "unavailable" && statusCode === 404 && (
        <SampleDataNotice
          endpoint={COURSES_ENDPOINT}
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((v) => !v)}
        />
      )}

      <Modal
        open={Boolean(editTarget)}
        onClose={() => {
          setEditTarget(null);
          setEditError(null);
        }}
        title="Edit Demo Course"
        subtitle={editTarget?.title}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditTarget(null);
                setEditError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!editTarget) return;
                const nextTitle = editForm.title.trim();
                const parsedPrice = Number(editForm.price);
                if (nextTitle.length < 3) {
                  setEditError("Course title must be at least 3 characters.");
                  return;
                }
                if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
                  setEditError("Price must be a valid non-negative number.");
                  return;
                }
                setEditError(null);
                updateDemoCourse(
                  editTarget.id,
                  {
                    title: nextTitle,
                    category: editForm.category.trim() || editTarget.category,
                    price: parsedPrice,
                    status: editForm.status,
                    description: editForm.description,
                  },
                  user?.email
                );
                setActionMessage(
                  `Saved changes to "${nextTitle}" (${editForm.status}) across portals.`
                );
                setEditTarget(null);
              }}
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          {editError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]"
            >
              {editError}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="demo-course-title">Course Title</Label>
            <Input
              id="demo-course-title"
              value={editForm.title}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, title: e.target.value }))
              }
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="demo-course-category">Category</Label>
              <Input
                id="demo-course-category"
                value={editForm.category}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, category: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="demo-course-price">Price (USD)</Label>
              <Input
                id="demo-course-price"
                type="number"
                value={editForm.price}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, price: e.target.value }))
                }
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="demo-course-status">Status</Label>
            <Select
              id="demo-course-status"
              value={editForm.status}
              onChange={(e) =>
                setEditForm((prev) => ({
                  ...prev,
                  status: e.target.value as CourseStatus,
                }))
              }
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="demo-course-desc">Description</Label>
            <Textarea
              id="demo-course-desc"
              rows={3}
              value={editForm.description}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, description: e.target.value }))
              }
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteDemoCourse(deleteTarget.id, user?.email);
            setActionMessage(`Deleted "${deleteTarget.title}" from Demo Mode.`);
          }
          setDeleteTarget(null);
        }}
        title="Delete Course"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" from the demo course catalog?`
            : "Remove course?"
        }
        confirmLabel="Delete Course"
        tone="destructive"
      />
    </div>
  );
}
