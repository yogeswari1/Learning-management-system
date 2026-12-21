import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  PlusCircle,
  RefreshCw,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  AnalyticsTrendCharts,
  type SectionLoadState,
} from "@/components/dashboard/AnalyticsTrendCharts";
import { RecentActivityTables } from "@/components/dashboard/RecentActivityTables";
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
import {
  KpiCardGrid,
  type KpiMetricItem,
} from "@/components/ui/kpi-card";
import { SampleDataNotice } from "@/components/ui/sample-data-badge";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { getSampleDashboardData } from "@/data/sampleData/sampleDataService";
import {
  ApiError,
  DASHBOARD_METRICS_ENDPOINT,
  fetchDashboardOverviewMetrics,
  fetchDashboardTrends,
  fetchRecentEnrollments,
  fetchRecentTransactions,
  fetchSystemHealth,
  type AnalyticsRange,
  type DashboardOverviewMetrics,
  type DashboardTrendsResponse,
  type HealthCheckResponse,
  type RecentEnrollmentRecord,
  type RecentTransactionRecord,
} from "@/lib/api";
import { formatCount, formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type HealthLoadState = "loading" | "ready" | "unreachable";

interface EndpointFailure {
  statusCode: number | null;
  message: string;
}

const DATE_FILTER_OPTIONS: readonly { value: AnalyticsRange; label: string }[] =
  [
    { value: "today", label: "Today" },
    { value: "7d", label: "Last 7 Days" },
    { value: "30d", label: "Last 30 Days" },
    { value: "90d", label: "Last 90 Days" },
    { value: "year", label: "This Year" },
    { value: "custom", label: "Custom Range" },
  ];

function getDefaultCustomDates(): { start: string; end: string } {
  const now = new Date();
  const end = now.toISOString().slice(0, 10);
  const startDate = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  return { start: startDate.toISOString().slice(0, 10), end };
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

function extractFailure(err: unknown, fallback: string): EndpointFailure {
  if (err instanceof ApiError) {
    return { statusCode: err.status, message: err.message };
  }
  return {
    statusCode: null,
    message: err instanceof Error ? err.message : fallback,
  };
}

export function DashboardOverviewPage() {
  const demoStore = useDemoPlatformStore();
  const demoAnalyticsLockedRef = useRef(false);

  const defaultCustom = useMemo(() => getDefaultCustomDates(), []);
  const [selectedRange, setSelectedRange] = useState<AnalyticsRange>("30d");
  const [customStart, setCustomStart] = useState(defaultCustom.start);
  const [customEnd, setCustomEnd] = useState(defaultCustom.end);

  const [healthLoadState, setHealthLoadState] =
    useState<HealthLoadState>("loading");
  const [healthError, setHealthError] = useState<string | null>(null);

  const [metricsLoadState, setMetricsLoadState] =
    useState<SectionLoadState>("loading");
  const [metrics, setMetrics] = useState<DashboardOverviewMetrics | null>(null);
  const [metricsFailure, setMetricsFailure] = useState<EndpointFailure | null>(
    null
  );

  const [trendsLoadState, setTrendsLoadState] =
    useState<SectionLoadState>("loading");
  const [trends, setTrends] = useState<DashboardTrendsResponse | null>(null);
  const [trendsFailure, setTrendsFailure] = useState<EndpointFailure | null>(
    null
  );

  const [enrollmentsLoadState, setEnrollmentsLoadState] =
    useState<SectionLoadState>("loading");
  const [enrollments, setEnrollments] = useState<RecentEnrollmentRecord[]>([]);
  const [enrollmentsFailure, setEnrollmentsFailure] =
    useState<EndpointFailure | null>(null);

  const [transactionsLoadState, setTransactionsLoadState] =
    useState<SectionLoadState>("loading");
  const [transactions, setTransactions] = useState<RecentTransactionRecord[]>(
    []
  );
  const [transactionsFailure, setTransactionsFailure] =
    useState<EndpointFailure | null>(null);
  const [showApi404Details, setShowApi404Details] = useState(false);

  const applyHealthResult = useCallback(
    (
      result: PromiseSettledResult<{
        httpStatus: number;
        data: HealthCheckResponse;
      }>
    ) => {
      if (result.status === "fulfilled") {
        setHealthError(null);
        setHealthLoadState("ready");
      } else if (!isAbortError(result.reason)) {
        setHealthError(
          result.reason instanceof Error
            ? result.reason.message
            : "Failed to reach backend API."
        );
        setHealthLoadState("unreachable");
      }
    },
    []
  );

  const applyMetricsResult = useCallback(
    (result: PromiseSettledResult<DashboardOverviewMetrics>) => {
      if (result.status === "fulfilled") {
        setMetrics(result.value);
        setMetricsFailure(null);
        setMetricsLoadState("ready");
      } else if (!isAbortError(result.reason)) {
        setMetrics(null);
        setMetricsFailure(
          extractFailure(
            result.reason,
            "Dashboard overview API is currently unavailable."
          )
        );
        setMetricsLoadState("unavailable");
      }
    },
    []
  );

  const applyAnalyticsResults = useCallback(
    (
      trendsRes: PromiseSettledResult<DashboardTrendsResponse>,
      enrollmentsRes: PromiseSettledResult<RecentEnrollmentRecord[]>,
      transactionsRes: PromiseSettledResult<RecentTransactionRecord[]>
    ) => {
      const allAnalytics404 =
        trendsRes.status === "rejected" &&
        trendsRes.reason instanceof ApiError &&
        trendsRes.reason.status === 404 &&
        enrollmentsRes.status === "rejected" &&
        enrollmentsRes.reason instanceof ApiError &&
        enrollmentsRes.reason.status === 404 &&
        transactionsRes.status === "rejected" &&
        transactionsRes.reason instanceof ApiError &&
        transactionsRes.reason.status === 404;

      if (allAnalytics404) {
        demoAnalyticsLockedRef.current = true;
      } else if (
        trendsRes.status === "fulfilled" ||
        enrollmentsRes.status === "fulfilled" ||
        transactionsRes.status === "fulfilled"
      ) {
        demoAnalyticsLockedRef.current = false;
      }

      if (trendsRes.status === "fulfilled") {
        setTrends(trendsRes.value);
        setTrendsFailure(null);
        setTrendsLoadState("ready");
      } else if (!isAbortError(trendsRes.reason)) {
        setTrends(null);
        setTrendsFailure(
          extractFailure(
            trendsRes.reason,
            "Dashboard trends API is currently unavailable."
          )
        );
        setTrendsLoadState("unavailable");
      }

      if (enrollmentsRes.status === "fulfilled") {
        setEnrollments(enrollmentsRes.value);
        setEnrollmentsFailure(null);
        setEnrollmentsLoadState("ready");
      } else if (!isAbortError(enrollmentsRes.reason)) {
        setEnrollments([]);
        setEnrollmentsFailure(
          extractFailure(
            enrollmentsRes.reason,
            "Recent enrollments API is currently unavailable."
          )
        );
        setEnrollmentsLoadState("unavailable");
      }

      if (transactionsRes.status === "fulfilled") {
        setTransactions(transactionsRes.value);
        setTransactionsFailure(null);
        setTransactionsLoadState("ready");
      } else if (!isAbortError(transactionsRes.reason)) {
        setTransactions([]);
        setTransactionsFailure(
          extractFailure(
            transactionsRes.reason,
            "Recent transactions API is currently unavailable."
          )
        );
        setTransactionsLoadState("unavailable");
      }
    },
    []
  );

  // Fetch core health & KPI summary on mount
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    Promise.allSettled([
      fetchSystemHealth(controller.signal),
      fetchDashboardOverviewMetrics(controller.signal),
    ]).then(([healthRes, metricsRes]) => {
      if (cancelled || controller.signal.aborted) {
        return;
      }
      applyHealthResult(healthRes);
      applyMetricsResult(metricsRes);
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [applyHealthResult, applyMetricsResult]);

  // Fetch range-scoped trends & recent tables when not already locked in Demo 404 mode
  useEffect(() => {
    if (demoAnalyticsLockedRef.current) {
      return;
    }
    if (
      selectedRange === "custom" &&
      (!customStart || !customEnd || customStart > customEnd)
    ) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    Promise.allSettled([
      fetchDashboardTrends(selectedRange, controller.signal, customStart, customEnd),
      fetchRecentEnrollments(selectedRange, controller.signal, customStart, customEnd),
      fetchRecentTransactions(selectedRange, controller.signal, customStart, customEnd),
    ]).then(([trendsRes, enrollmentsRes, transactionsRes]) => {
      if (cancelled || controller.signal.aborted) {
        return;
      }
      applyAnalyticsResults(trendsRes, enrollmentsRes, transactionsRes);
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedRange, customStart, customEnd, applyAnalyticsResults]);

  const handleRangeChange = (nextRange: AnalyticsRange) => {
    if (nextRange === selectedRange) {
      return;
    }
    const alreadyDemo =
      metricsFailure?.statusCode === 404 &&
      trendsFailure?.statusCode === 404 &&
      enrollmentsFailure?.statusCode === 404 &&
      transactionsFailure?.statusCode === 404;

    if (!alreadyDemo) {
      setTrendsLoadState("loading");
      setEnrollmentsLoadState("loading");
      setTransactionsLoadState("loading");
      setTrendsFailure(null);
      setEnrollmentsFailure(null);
      setTransactionsFailure(null);
    }
    setSelectedRange(nextRange);
  };

  const handleRefreshAll = useCallback(async () => {
    demoAnalyticsLockedRef.current = false;
    setHealthLoadState("loading");
    setMetricsLoadState("loading");
    setTrendsLoadState("loading");
    setEnrollmentsLoadState("loading");
    setTransactionsLoadState("loading");
    setHealthError(null);
    setMetricsFailure(null);
    setTrendsFailure(null);
    setEnrollmentsFailure(null);
    setTransactionsFailure(null);

    const [healthRes, metricsRes, trendsRes, enrollmentsRes, transactionsRes] =
      await Promise.allSettled([
        fetchSystemHealth(),
        fetchDashboardOverviewMetrics(),
        fetchDashboardTrends(selectedRange, undefined, customStart, customEnd),
        fetchRecentEnrollments(selectedRange, undefined, customStart, customEnd),
        fetchRecentTransactions(selectedRange, undefined, customStart, customEnd),
      ]);

    applyHealthResult(healthRes);
    applyMetricsResult(metricsRes);
    applyAnalyticsResults(trendsRes, enrollmentsRes, transactionsRes);
  }, [
    selectedRange,
    customStart,
    customEnd,
    applyHealthResult,
    applyMetricsResult,
    applyAnalyticsResults,
  ]);

  const isRefreshing =
    healthLoadState === "loading" ||
    metricsLoadState === "loading" ||
    trendsLoadState === "loading" ||
    enrollmentsLoadState === "loading" ||
    transactionsLoadState === "loading";

  const isMetricsMissingEndpoint = metricsFailure?.statusCode === 404;
  const usingMetricsSample =
    metricsLoadState === "unavailable" &&
    isMetricsMissingEndpoint &&
    !showApi404Details;
  const usingTrendsSample =
    trendsLoadState === "unavailable" &&
    trendsFailure?.statusCode === 404 &&
    !showApi404Details;
  const usingEnrollmentsSample =
    enrollmentsLoadState === "unavailable" &&
    enrollmentsFailure?.statusCode === 404 &&
    !showApi404Details;
  const usingTransactionsSample =
    transactionsLoadState === "unavailable" &&
    transactionsFailure?.statusCode === 404 &&
    !showApi404Details;
  const hasAnySampleFallback =
    isMetricsMissingEndpoint ||
    trendsFailure?.statusCode === 404 ||
    enrollmentsFailure?.statusCode === 404 ||
    transactionsFailure?.statusCode === 404;

  const sampleAnalytics = useMemo(() => {
    void demoStore;
    return getSampleDashboardData(selectedRange, customStart, customEnd);
  }, [demoStore, selectedRange, customStart, customEnd]);

  const activeRangeLabel =
    selectedRange === "custom"
      ? sampleAnalytics.rangeLabel
      : (DATE_FILTER_OPTIONS.find((o) => o.value === selectedRange)?.label ??
        sampleAnalytics.rangeLabel);

  const effectiveMetricsState: SectionLoadState = usingMetricsSample
    ? "ready"
    : metricsLoadState;

  const formattedCourses = formatCount(
    usingMetricsSample ? sampleAnalytics.kpis.totalCourses : metrics?.total_courses
  );
  const formattedLearners = formatCount(
    usingMetricsSample ? sampleAnalytics.kpis.totalLearners : metrics?.total_learners
  );
  const formattedEnrollments = formatCount(
    usingMetricsSample
      ? sampleAnalytics.kpis.totalEnrollments
      : metrics?.total_enrollments
  );
  const formattedRevenue = formatRevenue(
    usingMetricsSample ? sampleAnalytics.kpis.totalRevenue : metrics?.total_revenue,
    metrics?.currency ?? "INR"
  );
  const formattedActiveLearners = formatCount(
    usingMetricsSample
      ? sampleAnalytics.kpis.activeLearners
      : metrics?.active_learners
  );
  const completionRateValue = usingMetricsSample
    ? `${sampleAnalytics.kpis.completionRate}%`
    : typeof metrics?.completion_rate === "number"
      ? `${metrics.completion_rate}%`
      : null;

  const kpiItems: KpiMetricItem[] = [
    {
      id: "total-courses",
      label: "Total Courses",
      value:
        effectiveMetricsState === "loading"
          ? "Loading..."
          : (formattedCourses ?? "Unavailable"),
      caption:
        effectiveMetricsState === "ready" && formattedCourses !== null
          ? usingMetricsSample
            ? `${sampleAnalytics.kpis.publishedCourses} published Â· ${sampleAnalytics.kpis.draftCourses} draft`
            : "Live backend count"
          : "Requires courses summary API",
      icon: BookOpen,
      tone: "brand",
      badgeText:
        effectiveMetricsState === "loading"
          ? undefined
          : usingMetricsSample
            ? "Sample"
            : formattedCourses !== null
              ? "Live"
              : "Unavailable",
      badgeVariant: usingMetricsSample
        ? "warning"
        : formattedCourses !== null
          ? "brand"
          : "outline",
      isAvailable:
        effectiveMetricsState === "ready" && formattedCourses !== null,
      loading: effectiveMetricsState === "loading",
    },
    {
      id: "total-learners",
      label: "Total Learners",
      value:
        effectiveMetricsState === "loading"
          ? "Loading..."
          : (formattedLearners ?? "Unavailable"),
      caption:
        effectiveMetricsState === "ready" && formattedLearners !== null
          ? usingMetricsSample
            ? `${sampleAnalytics.kpis.activeLearners} active Â· ${sampleAnalytics.kpis.inactiveOrSuspendedLearners} paused`
            : "Live backend count"
          : "Requires learners summary API",
      icon: Users,
      tone: "brand",
      badgeText:
        effectiveMetricsState === "loading"
          ? undefined
          : usingMetricsSample
            ? "Sample"
            : formattedLearners !== null
              ? "Live"
              : "Unavailable",
      badgeVariant: usingMetricsSample
        ? "warning"
        : formattedLearners !== null
          ? "brand"
          : "outline",
      isAvailable:
        effectiveMetricsState === "ready" && formattedLearners !== null,
      loading: effectiveMetricsState === "loading",
    },
    {
      id: "total-enrollments",
      label: "Total Enrollments",
      value:
        effectiveMetricsState === "loading"
          ? "Loading..."
          : (formattedEnrollments ?? "Unavailable"),
      caption:
        effectiveMetricsState === "ready" && formattedEnrollments !== null
          ? usingMetricsSample
            ? `${sampleAnalytics.kpis.periodEnrollments} in ${activeRangeLabel}`
            : "Live backend count"
          : "Requires enrollments summary API",
      comparison: usingMetricsSample
        ? sampleAnalytics.kpis.enrollmentsComparison?.label
        : undefined,
      comparisonTone: usingMetricsSample
        ? sampleAnalytics.kpis.enrollmentsComparison?.tone
        : undefined,
      icon: ClipboardCheck,
      tone: "success",
      badgeText:
        effectiveMetricsState === "loading"
          ? undefined
          : usingMetricsSample
            ? "Sample"
            : formattedEnrollments !== null
              ? "Live"
              : "Unavailable",
      badgeVariant: usingMetricsSample
        ? "warning"
        : formattedEnrollments !== null
          ? "brand"
          : "outline",
      isAvailable:
        effectiveMetricsState === "ready" && formattedEnrollments !== null,
      loading: effectiveMetricsState === "loading",
    },
    {
      id: "total-revenue",
      label: "Total Revenue",
      value:
        effectiveMetricsState === "loading"
          ? "Loading..."
          : (formattedRevenue ?? "Unavailable"),
      caption:
        effectiveMetricsState === "ready" && formattedRevenue !== null
          ? usingMetricsSample
            ? `${sampleAnalytics.kpis.paidOrdersCount} paid ${sampleAnalytics.kpis.paidOrdersCount === 1 ? "order" : "orders"} Â· ${activeRangeLabel}`
            : `Currency: ${metrics?.currency ?? "INR"}`
          : "Requires orders & billing API",
      comparison: usingMetricsSample
        ? sampleAnalytics.kpis.revenueComparison?.label
        : undefined,
      comparisonTone: usingMetricsSample
        ? sampleAnalytics.kpis.revenueComparison?.tone
        : undefined,
      icon: CreditCard,
      tone: "success",
      badgeText:
        effectiveMetricsState === "loading"
          ? undefined
          : usingMetricsSample
            ? "Sample"
            : formattedRevenue !== null
              ? "Live"
              : "Unavailable",
      badgeVariant: usingMetricsSample
        ? "warning"
        : formattedRevenue !== null
          ? "brand"
          : "outline",
      isAvailable:
        effectiveMetricsState === "ready" && formattedRevenue !== null,
      loading: effectiveMetricsState === "loading",
    },
    {
      id: "active-learners",
      label: "Active Learners",
      value:
        effectiveMetricsState === "loading"
          ? "Loading..."
          : (formattedActiveLearners ?? "â€”"),
      caption: usingMetricsSample
        ? "Enabled portal accounts"
        : formattedActiveLearners !== null
          ? "Live active accounts"
          : "Requires active learners field",
      icon: UserCheck,
      tone: "success",
      isAvailable:
        effectiveMetricsState === "ready" && formattedActiveLearners !== null,
      loading: effectiveMetricsState === "loading",
    },
    {
      id: "course-completion-rate",
      label: "Course Completion Rate",
      value:
        effectiveMetricsState === "loading"
          ? "Loading..."
          : (completionRateValue ?? "â€”"),
      caption: usingMetricsSample
        ? `${sampleAnalytics.kpis.completedEnrollments} of ${sampleAnalytics.kpis.nonCancelledEnrollments} active tracks`
        : completionRateValue !== null
          ? "Live completion ratio"
          : "Requires completion rate field",
      icon: Award,
      tone: "brand",
      isAvailable:
        effectiveMetricsState === "ready" && completionRateValue !== null,
      loading: effectiveMetricsState === "loading",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="HRX LMS Â· Super Admin Overview"
        title="Dashboard"
        description="Platform overview and performance."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleRefreshAll()}
              disabled={isRefreshing}
            >
              <RefreshCw
                className={
                  isRefreshing ? "animate-spin text-[#6D28D9]" : "text-[#6D28D9]"
                }
              />
              <span>Refresh</span>
            </Button>
            <Link to="/courses/new" className={cn(buttonVariants({ size: "sm" }))}>
              <PlusCircle />
              <span>Create Course</span>
            </Link>
          </>
        }
      />

      {/* Unified Date Range Control Strip */}
      <section
        aria-label="Dashboard Date Filter"
        className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171717]">
            <CalendarDays className="size-3.5 text-[#6D28D9]" />
            <span>Period:</span>
          </span>

          <div
            role="group"
            aria-label="Analytics date range"
            className="flex flex-wrap items-center gap-1"
          >
            {DATE_FILTER_OPTIONS.map((option) => {
              const isSelected = selectedRange === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleRangeChange(option.value)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                    isSelected
                      ? "bg-[#6D28D9] text-white shadow-2xs"
                      : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedRange === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="dashboard-custom-start"
                  className="text-[11px] font-medium text-[#64748B]"
                >
                  From
                </label>
                <Input
                  id="dashboard-custom-start"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 w-36 text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="dashboard-custom-end"
                  className="text-[11px] font-medium text-[#64748B]"
                >
                  To
                </label>
                <Input
                  id="dashboard-custom-end"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 w-36 text-xs"
                />
              </div>
            </div>
          )}

          {effectiveMetricsState === "loading" && (
            <Badge variant="secondary">Loading metrics...</Badge>
          )}
          {effectiveMetricsState === "ready" && !usingMetricsSample && (
            <Badge variant="success">
              <Award className="size-3" />
              Live API Data
            </Badge>
          )}
          {effectiveMetricsState === "unavailable" && (
            <Badge variant={isMetricsMissingEndpoint ? "warning" : "error"}>
              <AlertTriangle />
              {isMetricsMissingEndpoint
                ? "Metrics API Not Implemented (404)"
                : "Metrics API Unavailable"}
            </Badge>
          )}
        </div>
      </section>

      {selectedRange === "custom" && !sampleAnalytics.isValidRange && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-[#B45309]"
        >
          Please select a valid custom date range where the start date is on or
          before the end date.
        </div>
      )}

      {/* Platform KPI Overview Cards (6 Required Compact KPIs) */}
      <section aria-label="Platform Key Metrics" className="space-y-2">
        <KpiCardGrid
          items={kpiItems}
          columns={6}
          ariaLabel="Platform KPI summary cards"
          showInlineBadges={!usingMetricsSample}
        />

        {effectiveMetricsState === "unavailable" && (
          <Card className="border-amber-200 bg-amber-50/70">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-[#B45309]">
                <AlertTriangle className="size-4 shrink-0 text-[#D97706]" />
                <span>Dashboard Summary Endpoint Unavailable</span>
              </CardTitle>
              <CardDescription className="text-xs text-[#B45309]/90">
                {metricsFailure?.message ??
                  "The backend dashboard overview metrics API is not available yet."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs text-[#B45309]/90">
              <p>
                <span className="font-semibold">Expected Endpoint:</span>{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#171717]">
                  GET {DASHBOARD_METRICS_ENDPOINT}
                </code>{" "}
                (JWT Bearer protected)
              </p>
              <p>
                <span className="font-semibold">Expected Fields:</span>{" "}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#171717]">
                  total_courses, total_learners, total_enrollments,
                  total_revenue, active_learners, completion_rate
                </code>
              </p>
              <p className="text-[11px] text-[#B45309]/80">
                No mock statistics or hardcoded fallback values are displayed.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Dashboard Charts & Recent Activity Tables */}
      <section aria-label="Dashboard Analytics" className="space-y-4">
        <AnalyticsTrendCharts
          range={selectedRange}
          rangeLabel={activeRangeLabel}
          loadState={usingTrendsSample ? "ready" : trendsLoadState}
          trends={usingTrendsSample ? sampleAnalytics.trends : trends}
          coursePerformance={
            usingTrendsSample ? sampleAnalytics.coursePerformance : []
          }
          learnerActivity={
            usingTrendsSample ? sampleAnalytics.learnerActivity : []
          }
          statusCode={trendsFailure?.statusCode ?? null}
          errorMessage={trendsFailure?.message ?? null}
          isSampleData={usingTrendsSample}
        />

        <RecentActivityTables
          range={selectedRange}
          rangeLabel={activeRangeLabel}
          enrollments={{
            loadState: usingEnrollmentsSample ? "ready" : enrollmentsLoadState,
            rows: usingEnrollmentsSample
              ? sampleAnalytics.recentEnrollments
              : enrollments,
            statusCode: enrollmentsFailure?.statusCode ?? null,
            errorMessage: enrollmentsFailure?.message ?? null,
            isSampleData: usingEnrollmentsSample,
          }}
          transactions={{
            loadState: usingTransactionsSample
              ? "ready"
              : transactionsLoadState,
            rows: usingTransactionsSample
              ? sampleAnalytics.recentOrders
              : transactions,
            statusCode: transactionsFailure?.statusCode ?? null,
            errorMessage: transactionsFailure?.message ?? null,
            isSampleData: usingTransactionsSample,
          }}
          topCourses={usingMetricsSample ? sampleAnalytics.topCourses : []}
          recentActivities={
            usingMetricsSample ? sampleAnalytics.recentActivities : []
          }
        />
      </section>

      {hasAnySampleFallback && (
        <SampleDataNotice
          endpoint="/api/v1/dashboard/*"
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((prev) => !prev)}
        />
      )}

      {healthError && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-[#B91C1C]">
              <XCircle className="size-4 shrink-0 text-[#DC2626]" />
              Backend Connection Error
            </CardTitle>
            <CardDescription className="text-[#B91C1C]/90">
              {healthError}
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}

