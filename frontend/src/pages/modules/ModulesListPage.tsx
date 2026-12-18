import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileEdit,
  Film,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { DeleteModuleDialog } from "@/components/modules/DeleteModuleDialog";
import { MediaTypeBadge } from "@/components/modules/MediaTypeBadge";
import { ModuleStatusBadge } from "@/components/modules/ModuleStatusBadge";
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
import { Select } from "@/components/ui/select";
import { SampleDataNotice } from "@/components/ui/sample-data-badge";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/useAuth";
import {
  markResourceBackendMode,
  reorderDemoModules,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import {
  querySampleCourses,
  querySampleModules,
} from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { fetchCourses, type CourseRecord } from "@/lib/courses-api";
import {
  formatCount,
  formatDuration,
  formatFileSize,
} from "@/lib/formatters";
import {
  MODULES_ENDPOINT,
  fetchModules,
  updateModule,
  type CourseModuleRecord,
  type ModuleStatusFilter,
  type PaginatedModulesResponse,
} from "@/lib/modules-api";
import { cn } from "@/lib/utils";

type ListLoadState = "loading" | "ready" | "unavailable" | "error";

interface CourseModuleGroup {
  courseId: string;
  courseTitle: string;
  modules: CourseModuleRecord[];
}

const PAGE_SIZE = 10;

const STATUS_TABS: readonly { value: ModuleStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
];

function groupModulesByCourse(
  items: CourseModuleRecord[]
): CourseModuleGroup[] {
  const map = new Map<string, CourseModuleGroup>();

  for (const mod of items) {
    const key = mod.course_id || "unassigned";
    const existing = map.get(key);
    if (existing) {
      existing.modules.push(mod);
    } else {
      map.set(key, {
        courseId: mod.course_id,
        courseTitle: mod.course_title,
        modules: [mod],
      });
    }
  }

  return Array.from(map.values()).map((group) => ({
    ...group,
    modules: [...group.modules].sort((a, b) => a.order_index - b.order_index),
  }));
}

export function ModulesListPage() {
  const { user } = useAuth();
  const location = useLocation();
  const demoStore = useDemoPlatformStore();
  const locationNotice =
    (location.state as { demoNotice?: string } | null)?.demoNotice ?? null;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<ModuleStatusFilter>("all");
  const [page, setPage] = useState(1);

  const [courses, setCourses] = useState<CourseRecord[]>([]);

  const [loadState, setLoadState] = useState<ListLoadState>("loading");
  const [modules, setModules] = useState<CourseModuleRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [showApi404Details, setShowApi404Details] = useState(false);
  const [reorderError, setReorderError] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(
    locationNotice
  );

  const [moduleToDelete, setModuleToDelete] =
    useState<CourseModuleRecord | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCourses({ page: 1, pageSize: 100 }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setCourses(res.results);
        }
      })
      .catch(() => {
        // Graceful fallback when courses endpoint is unavailable
      });
    return () => controller.abort();
  }, []);

  const applyModulesSuccess = useCallback(
    (data: PaginatedModulesResponse, targetPage: number) => {
      markResourceBackendMode("modules", "live");
      setModules(data.results);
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

  const applyModulesFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      setStatusCode(err.status);
      setErrorMessage(err.message);
      if (err.status === 404) {
        markResourceBackendMode("modules", "demo");
      }
      setLoadState(err.status === 404 ? "unavailable" : "error");
    } else {
      setStatusCode(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to connect to the Modules & Media API."
      );
      setLoadState("unavailable");
    }
    setModules([]);
    setTotalCount(0);
  }, []);

  const loadModules = useCallback(
    async (targetPage = page) => {
      setLoadState("loading");
      setErrorMessage(null);
      setStatusCode(null);

      try {
        const data = await fetchModules({
          search: debouncedSearch,
          courseId: courseFilter,
          status: statusFilter,
          page: targetPage,
          pageSize: PAGE_SIZE,
        });
        applyModulesSuccess(data, targetPage);
      } catch (err) {
        applyModulesFailure(err);
      }
    },
    [
      debouncedSearch,
      courseFilter,
      statusFilter,
      page,
      applyModulesSuccess,
      applyModulesFailure,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetchModules(
      {
        search: debouncedSearch,
        courseId: courseFilter,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      },
      controller.signal
    )
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          applyModulesSuccess(data, page);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!cancelled && !controller.signal.aborted) {
          applyModulesFailure(err);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    debouncedSearch,
    courseFilter,
    statusFilter,
    page,
    applyModulesSuccess,
    applyModulesFailure,
  ]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
  };

  const handleCourseChange = (nextCourseId: string) => {
    setLoadState("loading");
    setCourseFilter(nextCourseId);
    setPage(1);
  };

  const handleStatusChange = (nextStatus: ModuleStatusFilter) => {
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
    setCourseFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  const handleMoveModule = async (
    groupModules: CourseModuleRecord[],
    index: number,
    direction: "up" | "down"
  ) => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= groupModules.length) {
      return;
    }

    const current = groupModules[index];
    const neighbor = groupModules[targetIndex];
    setReorderError(null);
    setActionMessage(null);
    setReorderingId(current.id);

    if (isSampleMode) {
      reorderDemoModules(current.id, neighbor.id, user?.email);
      setActionMessage(
        `Updated module order for "${current.title}" in Demo Mode.`
      );
      setReorderingId(null);
      return;
    }

    try {
      await Promise.all([
        updateModule(current.id, { order_index: neighbor.order_index }),
        updateModule(neighbor.id, { order_index: current.order_index }),
      ]);
      await loadModules(page);
    } catch (err) {
      setReorderError(
        err instanceof Error
          ? err.message
          : "Failed to update module order."
      );
    } finally {
      setReorderingId(null);
    }
  };

  const handleDeleted = () => {
    const deletedTitle = moduleToDelete?.title ?? "Module";
    const shouldStepBack = effectiveModules.length === 1 && page > 1;
    setModuleToDelete(null);

    if (isSampleMode) {
      setActionMessage(`"${deletedTitle}" deleted from Demo Mode curriculum.`);
      if (shouldStepBack) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      return;
    }

    if (shouldStepBack) {
      setLoadState("loading");
      setPage((prev) => Math.max(1, prev - 1));
    } else {
      void loadModules(page);
    }
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    courseFilter !== "all" ||
    statusFilter !== "all";
  const isSampleMode =
    loadState === "unavailable" && statusCode === 404 && !showApi404Details;
  const samplePageData = useMemo(() => {
    if (!isSampleMode) return null;
    void demoStore.modules;
    return querySampleModules({
      search: debouncedSearch,
      courseId: courseFilter,
      status: statusFilter,
      page,
      pageSize: PAGE_SIZE,
    });
  }, [
    isSampleMode,
    demoStore.modules,
    debouncedSearch,
    courseFilter,
    statusFilter,
    page,
  ]);
  const sampleAllModules = isSampleMode ? demoStore.modules : null;
  const effectiveCourseOptions =
    courses.length > 0
      ? courses
      : isSampleMode
        ? demoStore.courses.length > 0
          ? demoStore.courses
          : querySampleCourses({ page: 1, pageSize: 100 }).results
        : [];

  const effectiveLoadState: ListLoadState = isSampleMode ? "ready" : loadState;
  const effectiveModules = samplePageData ? samplePageData.results : modules;
  const effectiveTotalCount = samplePageData ? samplePageData.count : totalCount;
  const effectiveHasNext = samplePageData
    ? Boolean(samplePageData.next)
    : hasNext;
  const effectiveHasPrevious = samplePageData
    ? Boolean(samplePageData.previous)
    : hasPrevious;

  const groupedModules = useMemo(
    () => groupModulesByCourse(effectiveModules),
    [effectiveModules]
  );

  const totalPages = Math.max(1, Math.ceil(effectiveTotalCount / PAGE_SIZE));
  const hasExactBreakdown =
    isSampleMode ||
    (effectiveLoadState === "ready" &&
      !hasActiveFilters &&
      effectiveTotalCount === effectiveModules.length);
  const kpiSourceModules = sampleAllModules ?? effectiveModules;
  const kpiTotalModules = sampleAllModules
    ? sampleAllModules.length
    : effectiveTotalCount;
  const totalMediaCount = hasExactBreakdown
    ? kpiSourceModules.reduce((sum, m) => sum + m.media_items.length, 0)
    : null;
  const isKpiLoading = effectiveLoadState === "loading";

  const moduleKpis: KpiMetricItem[] = [
    {
      id: "total-modules",
      label: "Total Modules",
      value:
        effectiveLoadState === "ready" && (isSampleMode || !hasActiveFilters)
          ? (formatCount(kpiTotalModules) ?? "--")
          : "--",
      caption:
        effectiveLoadState === "ready"
          ? isSampleMode
            ? "Sample curriculum count"
            : hasActiveFilters
              ? "Clear filters for curriculum total"
              : "Live curriculum count"
          : "Awaiting modules API",
      icon: Layers,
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
      id: "published-modules",
      label: "Published",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceModules.filter((m) => m.status === "published").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Visible to learners"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting modules API",
      icon: CheckCircle2,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactBreakdown
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "success",
      isAvailable: hasExactBreakdown,
      loading: isKpiLoading,
    },
    {
      id: "draft-modules",
      label: "Draft",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceModules.filter((m) => m.status === "draft").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Pending publication"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting modules API",
      icon: FileEdit,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactBreakdown
          ? "Live"
          : undefined,
      badgeVariant: "warning",
      isAvailable: hasExactBreakdown,
      loading: isKpiLoading,
    },
    {
      id: "media-files",
      label: "Media Files",
      value:
        totalMediaCount !== null
          ? (formatCount(totalMediaCount) ?? "--")
          : "--",
      caption:
        totalMediaCount !== null
          ? "Video, PDF & asset items"
          : effectiveLoadState === "ready"
            ? "Multi-page summary pending"
            : "Awaiting modules API",
      icon: Film,
      badgeText: isSampleMode
        ? "Sample Data"
        : totalMediaCount !== null
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "teal",
      isAvailable: totalMediaCount !== null,
      loading: isKpiLoading,
    },
  ];

  const addModuleHref =
    courseFilter !== "all"
      ? `/modules-media/new?courseId=${encodeURIComponent(courseFilter)}`
      : "/modules-media/new";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Curriculum & Assets"
        title="Modules & Media"
        description="Organize curriculum modules under courses, manage ordering, and govern video and document media metadata."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadModules()}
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
            <Link to={addModuleHref} className={cn(buttonVariants({ size: "sm" }))}>
              <Plus />
              <span>Add Module</span>
            </Link>
          </>
        }
      />

      {/* Summary KPI Cards */}
      <KpiCardGrid
        items={moduleKpis}
        ariaLabel="Modules summary metrics"
        showInlineBadges={false}
      />

      {actionMessage && (
        <div
          role="status"
          className="rounded-xl border border-[#16A36A]/30 bg-[#16A36A]/10 px-4 py-3 text-sm text-[#182638]"
        >
          {actionMessage}
        </div>
      )}

      {/* Search, Course Filter & Status Filter Toolbar */}
      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search modules or media..."
        searchAriaLabel="Search modules and media"
        clearAriaLabel="Clear module search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={handleStatusChange}
        tabsAriaLabel="Module status filter"
        extraControls={
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filter by course"
              value={courseFilter}
              onChange={(e) => handleCourseChange(e.target.value)}
            >
              <option value="all">All Courses</option>
              {effectiveCourseOptions.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      {reorderError && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader className="py-3">
            <CardTitle className="flex items-center gap-2 text-sm text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>{reorderError}</span>
            </CardTitle>
          </CardHeader>
        </Card>
      )}

      {/* Listing States */}
      {effectiveLoadState === "loading" && (
        <TableSkeleton
          rows={5}
          columns={6}
          titleLabel="Loading modules and media from backend API"
        />
      )}

      {effectiveLoadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>
                {statusCode === 404
                  ? "Modules & Media API Not Implemented (404)"
                  : "Modules & Media API Unavailable"}
              </span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage ??
                "The backend modules and media endpoints are not available yet."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-warning-foreground/90">
            <p>
              <span className="font-semibold">
                Expected List / Create Endpoint:
              </span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / POST {MODULES_ENDPOINT}
              </code>
            </p>
            <p>
              <span className="font-semibold">
                Expected Detail / Update / Delete Endpoint:
              </span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / PATCH / DELETE {MODULES_ENDPOINT}:id/
              </code>
            </p>
            <p className="text-[11px] text-warning-foreground/80">
              No mock modules or hardcoded media records are displayed.
            </p>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Modules</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage ?? "An unexpected API error occurred."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadModules()}
            >
              <RefreshCw className="text-[#6D28D9]" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveModules.length === 0 && (
        <Card>
          <CardContent className="flex min-h-60 flex-col items-center justify-center space-y-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
              <Layers className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                {hasActiveFilters
                  ? "No modules match your filters"
                  : "No modules created yet"}
              </h2>
              <p className="max-w-md text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Adjust your search query, course selection, or status filter."
                  : "Add a course module with video or document media metadata."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Link
                to={addModuleHref}
                className={cn(buttonVariants({ size: "sm" }))}
              >
                <Plus />
                <span>Add Module</span>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {/* Course-Grouped Modules Listing */}
      {effectiveLoadState === "ready" && groupedModules.length > 0 && (
        <div className="space-y-5">
          {groupedModules.map((group) => (
            <Card
              key={group.courseId || group.courseTitle}
              className="gap-0 overflow-hidden py-0"
            >
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 items-center justify-center rounded-lg border border-[#DDD6FE] bg-white text-[#6D28D9]">
                    <BookOpen className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-bold text-[#171717]">
                      {group.courseTitle}
                    </CardTitle>
                    <CardDescription className="text-xs text-[#64748B]">
                      {group.modules.length}{" "}
                      {group.modules.length === 1 ? "module" : "modules"} in
                      this course
                    </CardDescription>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {group.courseId && (
                    <Link
                      to={`/courses/${encodeURIComponent(group.courseId)}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" })
                      )}
                    >
                      View Course
                    </Link>
                  )}
                </div>
              </CardHeader>

              <div>
                <table className="block w-full text-left text-sm lg:table">
                  <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC]/70 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
                    <tr>
                      <th className="px-5 py-2.5">Order</th>
                      <th className="px-4 py-2.5">Module</th>
                      <th className="px-4 py-2.5">Primary Media</th>
                      <th className="px-4 py-2.5">Duration / Size</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-5 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
                    {group.modules.map((mod, idx) => {
                      const primaryMedia = mod.media_items[0];
                      const extraMediaCount = Math.max(
                        0,
                        mod.media_items.length - 1
                      );
                      const isFirst = idx === 0;
                      const isLast = idx === group.modules.length - 1;

                      return (
                        <tr
                          key={mod.id}
                          className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                        >
                          <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-5 lg:py-3.5">
                            <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                              Order
                            </span>
                            <div className="inline-flex items-center gap-1.5">
                              <Badge variant="brand" className="tabular-nums">
                                #{mod.order_index}
                              </Badge>
                              <div className="inline-flex items-center gap-0.5">
                                <button
                                  type="button"
                                  aria-label={`Move ${mod.title} up`}
                                  disabled={
                                    isFirst ||
                                    reorderingId === mod.id
                                  }
                                  onClick={() =>
                                    void handleMoveModule(
                                      group.modules,
                                      idx,
                                      "up"
                                    )
                                  }
                                  className="rounded p-1 text-[#64748B] hover:bg-[#F5F3FF] hover:text-[#6D28D9] disabled:opacity-35"
                                >
                                  <ArrowUp className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${mod.title} down`}
                                  disabled={
                                    isLast ||
                                    reorderingId === mod.id
                                  }
                                  onClick={() =>
                                    void handleMoveModule(
                                      group.modules,
                                      idx,
                                      "down"
                                    )
                                  }
                                  className="rounded p-1 text-[#64748B] hover:bg-[#F5F3FF] hover:text-[#6D28D9] disabled:opacity-35"
                                >
                                  <ArrowDown className="size-3.5" />
                                </button>
                              </div>
                            </div>
                          </td>

                          <td className="block py-1.5 lg:table-cell lg:px-4 lg:py-3.5">
                            <Link
                              to={`/modules-media/${encodeURIComponent(mod.id)}`}
                              className="font-semibold text-[#171717] hover:text-[#6D28D9]"
                            >
                              {mod.title}
                            </Link>
                            <p className="line-clamp-1 max-w-xs text-xs text-[#64748B]">
                              {mod.description || "No description provided."}
                            </p>
                          </td>

                          <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                            <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                              Media
                            </span>
                            {primaryMedia ? (
                              <div className="space-y-1 text-right lg:text-left">
                                <div className="flex flex-wrap justify-end gap-1.5 lg:justify-start">
                                  <MediaTypeBadge
                                    mediaType={primaryMedia.media_type}
                                  />
                                  {extraMediaCount > 0 && (
                                    <Badge variant="outline">
                                      +{extraMediaCount} more
                                    </Badge>
                                  )}
                                </div>
                                <p className="max-w-[200px] truncate text-xs text-[#171717]">
                                  {primaryMedia.title}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-[#64748B]">
                                No media attached
                              </span>
                            )}
                          </td>

                          <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                            <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                              Duration
                            </span>
                            {primaryMedia ? (
                              <div className="space-y-0.5 text-right lg:text-left">
                                <p className="text-sm font-medium text-[#171717]">
                                  {formatDuration(
                                    primaryMedia.duration_seconds
                                  )}
                                </p>
                                <p className="text-xs text-[#64748B]">
                                  {formatFileSize(primaryMedia.file_size_bytes)}
                                </p>
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>

                          <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                            <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                              Status
                            </span>
                            <ModuleStatusBadge status={mod.status} />
                          </td>

                          <td className="block border-t border-[#E2E8F0] pt-2.5 text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                            <div className="inline-flex items-center gap-1.5">
                              <Link
                                to={`/modules-media/${encodeURIComponent(mod.id)}`}
                                className={cn(
                                  buttonVariants({
                                    variant: "outline",
                                    size: "xs",
                                  })
                                )}
                              >
                                <Eye />
                                <span>View</span>
                              </Link>
                              <Link
                                to={`/modules-media/${encodeURIComponent(mod.id)}/edit`}
                                className={cn(
                                  buttonVariants({
                                    variant: "outline",
                                    size: "xs",
                                  })
                                )}
                              >
                                <Pencil className="text-[#6D28D9]" />
                                <span>Edit</span>
                              </Link>
                              <Button
                                type="button"
                                variant="destructive"
                                size="xs"
                                onClick={() => setModuleToDelete(mod)}
                              >
                                <Trash2 />
                                <span>Delete</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}

          {/* Pagination Bar */}
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <span className="text-muted-foreground tabular-nums">
                Page {page} of {totalPages} ({effectiveTotalCount}{" "}
                {effectiveTotalCount === 1 ? "module" : "modules"})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={!effectiveHasPrevious || page <= 1}
                >
                  <ChevronLeft />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!effectiveHasNext}
                >
                  <span>Next</span>
                  <ChevronRight />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {loadState === "unavailable" && statusCode === 404 && (
        <SampleDataNotice
          endpoint={MODULES_ENDPOINT}
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((v) => !v)}
        />
      )}

      <DeleteModuleDialog
        key={moduleToDelete?.id ?? "none"}
        moduleRecord={moduleToDelete}
        isDemoMode={isSampleMode}
        onClose={() => setModuleToDelete(null)}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
