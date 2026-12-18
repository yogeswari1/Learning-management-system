import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Eye,
  Plus,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { CancelEnrollmentDialog } from "@/components/enrollments/CancelEnrollmentDialog";
import { EnrollmentStatusBadge } from "@/components/enrollments/EnrollmentStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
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
import { Select } from "@/components/ui/select";
import { SampleDataNotice } from "@/components/ui/sample-data-badge";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  markResourceBackendMode,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import {
  querySampleCourses,
  querySampleEnrollments,
} from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { fetchCourses, type CourseRecord } from "@/lib/courses-api";
import {
  ENROLLMENTS_ENDPOINT,
  fetchEnrollments,
  type EnrollmentRecord,
  type EnrollmentStatus,
  type PaginatedEnrollmentsResponse,
} from "@/lib/enrollments-api";
import { formatCount, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type ListLoadState = "loading" | "ready" | "unavailable" | "error";
type EnrollmentStatusFilter = "all" | EnrollmentStatus;

const PAGE_SIZE = 10;

const STATUS_TABS: readonly { value: EnrollmentStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function EnrollmentsListPage() {
  const location = useLocation();
  const demoStore = useDemoPlatformStore();
  const locationNotice =
    (location.state as { demoNotice?: string } | null)?.demoNotice ?? null;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatusFilter>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [loadState, setLoadState] = useState<ListLoadState>("loading");
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [showApi404Details, setShowApi404Details] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(
    locationNotice
  );

  const [cancelTarget, setCancelTarget] = useState<EnrollmentRecord | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchCourses({ page: 1, pageSize: 100 }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setCourses(res.results);
        }
      })
      .catch(() => {
        // Course filter falls back cleanly to "All Courses" if /api/v1/courses/ is unavailable.
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedSearch(next);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const applyEnrollmentsSuccess = useCallback(
    (data: PaginatedEnrollmentsResponse, targetPage: number) => {
      markResourceBackendMode("enrollments", "live");
      setEnrollments(data.results);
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

  useEffect(() => {
    const controller = new AbortController();

    fetchEnrollments(
      {
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
        courseId: courseFilter,
        status: statusFilter,
      },
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          applyEnrollmentsSuccess(data, page);
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          markResourceBackendMode("enrollments", "demo");
          setEnrollments([]);
          setTotalCount(0);
          setStatusCode(404);
          setErrorMessage(
            error.message || "Enrollments API endpoint returned 404 Not Found."
          );
          setLoadState("unavailable");
          return;
        }
        setEnrollments([]);
        setStatusCode(error instanceof ApiError ? error.status : null);
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load enrollments."
        );
        setLoadState("error");
      });

    return () => controller.abort();
  }, [
    page,
    debouncedSearch,
    courseFilter,
    statusFilter,
    reloadNonce,
    applyEnrollmentsSuccess,
  ]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
    if (value.trim() !== debouncedSearch) {
      setLoadState("loading");
    }
  };

  const handleStatusChange = (nextStatus: EnrollmentStatusFilter) => {
    setStatusFilter(nextStatus);
    setPage(1);
    setLoadState("loading");
    setErrorMessage(null);
  };

  const handleCourseChange = (nextCourseId: string) => {
    setCourseFilter(nextCourseId);
    setPage(1);
    setLoadState("loading");
    setErrorMessage(null);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setCourseFilter("all");
    setPage(1);
    setLoadState("loading");
    setErrorMessage(null);
  };

  const handleRetry = () => {
    setLoadState("loading");
    setErrorMessage(null);
    setReloadNonce((n) => n + 1);
  };

  const handleCancelled = (updated: EnrollmentRecord) => {
    setCancelTarget(null);
    if (isSampleMode) {
      setActionMessage(
        `Cancelled enrollment for ${updated.learner_name} in "${updated.course_title}" (Demo Mode).`
      );
      return;
    }
    setEnrollments((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setLoadState("loading");
    setReloadNonce((n) => n + 1);
  };

  const hasActiveFilters =
    Boolean(debouncedSearch) || statusFilter !== "all" || courseFilter !== "all";
  const isSampleMode =
    loadState === "unavailable" && statusCode === 404 && !showApi404Details;
  const samplePageData = isSampleMode
    ? (void demoStore.enrollments,
      querySampleEnrollments({
        search: debouncedSearch,
        courseId: courseFilter,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      }))
    : null;
  const sampleAllEnrollments = isSampleMode ? demoStore.enrollments : null;
  const effectiveCourseOptions =
    courses.length > 0
      ? courses
      : isSampleMode
        ? demoStore.courses.length > 0
          ? demoStore.courses
          : querySampleCourses({ page: 1, pageSize: 100 }).results
        : [];

  const effectiveLoadState: ListLoadState = isSampleMode ? "ready" : loadState;
  const effectiveEnrollments = samplePageData
    ? samplePageData.results
    : enrollments;
  const effectiveTotalCount = samplePageData ? samplePageData.count : totalCount;
  const effectiveHasNext = samplePageData
    ? Boolean(samplePageData.next)
    : hasNext;
  const effectiveHasPrevious = samplePageData
    ? Boolean(samplePageData.previous)
    : hasPrevious;

  const totalPages = Math.max(1, Math.ceil(effectiveTotalCount / PAGE_SIZE));
  const startItem =
    effectiveTotalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(page * PAGE_SIZE, effectiveTotalCount);
  const hasExactBreakdown =
    isSampleMode ||
    (effectiveLoadState === "ready" &&
      !hasActiveFilters &&
      effectiveTotalCount === effectiveEnrollments.length);
  const kpiSourceEnrollments = sampleAllEnrollments ?? effectiveEnrollments;
  const kpiTotalEnrollments = sampleAllEnrollments
    ? sampleAllEnrollments.length
    : effectiveTotalCount;
  const isKpiLoading = effectiveLoadState === "loading";

  const enrollmentKpis: KpiMetricItem[] = [
    {
      id: "total-enrollments",
      label: "Total Enrollments",
      value:
        effectiveLoadState === "ready" && (isSampleMode || !hasActiveFilters)
          ? (formatCount(kpiTotalEnrollments) ?? "--")
          : "--",
      caption:
        effectiveLoadState === "ready"
          ? isSampleMode
            ? "Sample enrollment count"
            : hasActiveFilters
              ? "Clear filters for total count"
              : "Live enrollment count"
          : "Awaiting enrollments API",
      icon: ClipboardList,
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
      id: "active-enrollments",
      label: "Active",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceEnrollments.filter((e) => e.status === "active").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "In progress assignments"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting enrollments API",
      icon: ClipboardCheck,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactBreakdown
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "teal",
      isAvailable: hasExactBreakdown,
      loading: isKpiLoading,
    },
    {
      id: "completed-enrollments",
      label: "Completed",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceEnrollments.filter((e) => e.status === "completed").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Finished coursework"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting enrollments API",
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
      id: "pending-enrollments",
      label: "Pending",
      value: isSampleMode
        ? formatCount(
            kpiSourceEnrollments.filter((e) => e.status === "cancelled").length
          ) ?? "0"
        : effectiveLoadState === "ready" &&
            !hasActiveFilters &&
            effectiveTotalCount === 0
          ? "0"
          : "--",
      caption: isSampleMode
        ? "Paused / cancelled review"
        : effectiveLoadState === "ready"
          ? "Requires pending summary API"
          : "Awaiting enrollments API",
      icon: Clock3,
      badgeText: isSampleMode ? "Sample Data" : undefined,
      badgeVariant: "warning",
      isAvailable:
        isSampleMode ||
        (effectiveLoadState === "ready" &&
          !hasActiveFilters &&
          effectiveTotalCount === 0),
      loading: isKpiLoading,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="HRX LMS · Enrollment Administration"
        title="Enrollments"
        description="Monitor learner course assignments, completion progress, and manual enrollments across the enterprise catalog."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRetry}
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
            <Link
              to="/enrollments/new"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              <Plus />
              <span>Enroll Learner</span>
            </Link>
          </>
        }
      />

      <KpiCardGrid
        items={enrollmentKpis}
        ariaLabel="Enrollment summary metrics"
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

      <Card className="py-0">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  type="search"
                  value={searchInput}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Search learner, email, or course..."
                  aria-label="Search enrollments"
                  className="pr-8 pl-9"
                />
                {searchInput && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => handleSearchChange("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#171717]"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <div className="sm:w-56">
                <Select
                  aria-label="Filter by course"
                  value={courseFilter}
                  onChange={(event) => handleCourseChange(event.target.value)}
                >
                  <option value="all">All Courses</option>
                  {effectiveCourseOptions.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div
              className="inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
              role="tablist"
              aria-label="Enrollment status filter"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleStatusChange(tab.value)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                      active
                        ? "bg-[#6D28D9] text-white shadow-xs"
                        : "text-[#64748B] hover:bg-white hover:text-[#171717]"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {effectiveLoadState === "loading" && (
        <TableSkeleton
          rows={5}
          columns={6}
          titleLabel="Loading enrollments from backend API"
        />
      )}

      {effectiveLoadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="size-5 text-warning" />
                <CardTitle className="text-base">
                  Enrollments API Unavailable (HTTP 404)
                </CardTitle>
              </div>
              <Badge variant="warning" className="font-mono text-[11px]">
                404 Not Found
              </Badge>
            </div>
            <CardDescription>
              {errorMessage ||
                `The backend endpoint ${ENROLLMENTS_ENDPOINT} is not currently available.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-background/70 p-4 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">
                Expected Backend Endpoints
              </p>
              <ul className="mt-2 space-y-1 font-mono text-[11px]">
                <li>
                  GET {ENROLLMENTS_ENDPOINT}?page=&amp;page_size=&amp;search=&amp;course_id=&amp;status=
                </li>
                <li>POST {ENROLLMENTS_ENDPOINT}</li>
                <li>GET {ENROLLMENTS_ENDPOINT}:id/</li>
                <li>PATCH {ENROLLMENTS_ENDPOINT}:id/</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleRetry}>
                <RefreshCw className="text-[#6D28D9]" />
                <span>Retry Connection</span>
              </Button>
              <Link
                to="/enrollments/new"
                className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
              >
                <Plus className="text-[#6D28D9]" />
                <span>Open Manual Enrollment Form</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <XCircle className="size-5 text-error" />
                <CardTitle className="text-base">
                  Unable to Load Enrollments
                </CardTitle>
              </div>
              {statusCode !== null && (
                <Badge variant="error" className="font-mono text-[11px]">
                  HTTP {statusCode}
                </Badge>
              )}
            </div>
            <CardDescription>{errorMessage}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={handleRetry}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveEnrollments.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-[#F5F3FF] text-[#6D28D9]">
              <ClipboardList className="size-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                {hasActiveFilters
                  ? "No enrollments match your filters"
                  : "No enrollments recorded yet"}
              </h2>
              <p className="max-w-md text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Adjust the search query, status tab, or selected course to view matching records."
                  : "Enroll an existing learner into an available course to begin tracking progress."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={handleClearFilters}>
                  Clear Filters
                </Button>
              )}
              <Link
                to="/enrollments/new"
                className={cn(buttonVariants({ variant: "default", size: "sm" }))}
              >
                <Plus />
                <span>Enroll Learner</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveEnrollments.length > 0 && (
        <Card className="gap-0 overflow-hidden py-0">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-[#171717]">
                Enrollment Ledger
              </h2>
              <p className="text-xs text-[#64748B]">
                {effectiveTotalCount}{" "}
                {effectiveTotalCount === 1 ? "enrollment" : "enrollments"} total
              </p>
            </div>
            {!isSampleMode && <Badge variant="brand">Live API</Badge>}
          </div>
          <div>
            <table className="block w-full border-collapse text-left text-sm lg:table">
              <thead className="hidden lg:table-header-group">
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Enrolled</th>
                  <th className="px-5 py-3">Progress</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
                {effectiveEnrollments.map((enrollment) => (
                  <tr
                    key={enrollment.id}
                    className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                  >
                    <td className="block pb-2 align-middle lg:table-cell lg:px-5 lg:py-3.5">
                      <div className="font-semibold text-[#171717]">
                        {enrollment.learner_name || "Unnamed Learner"}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {enrollment.learner_email || "—"}
                      </div>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 align-middle lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Course
                      </span>
                      <div className="text-right lg:text-left">
                        <div className="font-semibold text-[#171717]">
                          {enrollment.course_title || "Untitled Course"}
                        </div>
                        {enrollment.course_category && (
                          <div className="text-xs text-[#64748B]">
                            {enrollment.course_category}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 align-middle text-xs text-[#64748B] tabular-nums lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Enrolled
                      </span>
                      <span>{formatShortDate(enrollment.enrolled_at)}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 align-middle lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Progress
                      </span>
                      <ProgressBar
                        value={enrollment.progress_percent}
                        tone={
                          enrollment.status === "cancelled"
                            ? "error"
                            : enrollment.progress_percent >= 100
                              ? "success"
                              : "brand"
                        }
                        className="w-32"
                      />
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 align-middle lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Status
                      </span>
                      <EnrollmentStatusBadge status={enrollment.status} />
                    </td>
                    <td className="block border-t border-[#E2E8F0] pt-2.5 align-middle text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Link
                          to={`/enrollments/${encodeURIComponent(enrollment.id)}`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" })
                          )}
                        >
                          <Eye className="text-[#6D28D9]" />
                          <span>Details</span>
                        </Link>
                        {enrollment.status !== "cancelled" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            className="border-error/30 text-error hover:bg-error/10 hover:text-error"
                            onClick={() => setCancelTarget(enrollment)}
                          >
                            <Ban />
                            <span>Cancel</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-xs text-[#64748B] sm:flex-row">
            <p className="tabular-nums">
              Showing <span className="font-semibold text-[#171717]">{startItem}</span>–
              <span className="font-semibold text-[#171717]">{endItem}</span> of{" "}
              <span className="font-semibold text-[#171717]">
                {effectiveTotalCount}
              </span>{" "}
              enrollments
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={!effectiveHasPrevious}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  if (!isSampleMode) {
                    setLoadState("loading");
                  }
                }}
              >
                <ChevronLeft />
                <span>Previous</span>
              </Button>
              <span className="px-2 font-semibold text-[#171717] tabular-nums">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={!effectiveHasNext}
                onClick={() => {
                  setPage((p) => p + 1);
                  if (!isSampleMode) {
                    setLoadState("loading");
                  }
                }}
              >
                <span>Next</span>
                <ChevronRight />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {loadState === "unavailable" && statusCode === 404 && (
        <SampleDataNotice
          endpoint={ENROLLMENTS_ENDPOINT}
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((v) => !v)}
        />
      )}

      <CancelEnrollmentDialog
        enrollment={cancelTarget}
        isDemoMode={isSampleMode}
        onClose={() => setCancelTarget(null)}
        onCancelled={handleCancelled}
      />
    </div>
  );
}
