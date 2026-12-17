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
  XCircle,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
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
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import {
  SampleDataBadge,
  SampleDataNotice,
} from "@/components/ui/sample-data-badge";
import { TableSkeleton } from "@/components/ui/skeleton";
import { querySampleCourses } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import {
  COURSES_ENDPOINT,
  fetchCourses,
  type CourseRecord,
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
      setLoadState("ready");
    },
    []
  );

  const applyCoursesFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      setStatusCode(err.status);
      setErrorMessage(err.message);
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
  const samplePageData = isSampleMode
    ? querySampleCourses({
        search: debouncedSearch,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      })
    : null;
  const sampleAllCourses = isSampleMode
    ? querySampleCourses({ page: 1, pageSize: 100 }).results
    : null;

  const effectiveLoadState: ListLoadState = isSampleMode ? "ready" : loadState;
  const effectiveCourses = samplePageData ? samplePageData.results : courses;
  const effectiveTotalCount = samplePageData ? samplePageData.count : totalCount;
  const effectiveHasNext = samplePageData
    ? Boolean(samplePageData.next)
    : hasNext;
  const effectiveHasPrevious = samplePageData
    ? Boolean(samplePageData.previous)
    : hasPrevious;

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
      badgeVariant: isSampleMode ? "warning" : "teal",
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
    <div className="space-y-6">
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
        showInlineBadges={!isSampleMode}
      />

      {loadState === "unavailable" && statusCode === 404 && (
        <SampleDataNotice
          endpoint={COURSES_ENDPOINT}
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((v) => !v)}
        />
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
              <RefreshCw className="text-teal" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveCourses.length === 0 && (
        <Card>
          <CardContent className="flex min-h-60 flex-col items-center justify-center space-y-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border border-teal-soft/45 bg-teal-muted text-teal">
              <BookOpen className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                {hasActiveFilters
                  ? "No courses match your filters"
                  : "No courses created yet"}
              </h2>
              <p className="max-w-md text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Adjust your search query or status filter to view available courses."
                  : "Create your first course to populate the HRX LMS enterprise catalog."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Link to="/courses/new" className={cn(buttonVariants({ size: "sm" }))}>
                <Plus />
                <span>Add New Course</span>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveCourses.length > 0 && (
        <DataTableShell
          title="Course Catalog"
          description={`${effectiveTotalCount} ${
            effectiveTotalCount === 1 ? "course" : "courses"
          } total`}
          headerBadge={
            isSampleMode ? (
              <SampleDataBadge />
            ) : (
              <Badge variant="brand">Live API</Badge>
            )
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
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                <tr>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {effectiveCourses.map((course) => (
                  <tr
                    key={course.id}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3.5">
                        {course.thumbnail_url ? (
                          <img
                            src={course.thumbnail_url}
                            alt={course.title}
                            className="h-10 w-16 shrink-0 rounded-lg border border-[#E2E8F0] object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                            <BookOpen className="size-4" />
                          </div>
                        )}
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
                    <td className="px-4 py-3.5 text-[#171717]">
                      {course.category}
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-[#171717]">
                      {formatRevenue(course.price, course.currency) ?? "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <CourseStatusBadge status={course.status} />
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {formatShortDate(course.updated_at ?? course.created_at ?? "")}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/courses/${encodeURIComponent(course.id)}`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" })
                          )}
                        >
                          <Eye />
                          <span>View</span>
                        </Link>
                        {!isSampleMode && (
                          <Link
                            to={`/courses/${encodeURIComponent(course.id)}/edit`}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "xs" })
                            )}
                          >
                            <Pencil className="text-[#6D28D9]" />
                            <span>Edit</span>
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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
                    {course.thumbnail_url ? (
                      <img
                        src={course.thumbnail_url}
                        alt={course.title}
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-[#6D28D9]">
                        <BookOpen className="size-8" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3">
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
                        {!isSampleMode && (
                          <Link
                            to={`/courses/${encodeURIComponent(course.id)}/edit`}
                            className={cn(
                              buttonVariants({ variant: "outline", size: "xs" })
                            )}
                          >
                            <Pencil className="text-[#6D28D9]" />
                            <span>Edit</span>
                          </Link>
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
    </div>
  );
}
