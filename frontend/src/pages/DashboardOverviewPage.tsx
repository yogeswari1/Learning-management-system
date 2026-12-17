import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Database,
  PlusCircle,
  RefreshCw,
  Server,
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
import {
  KpiCardGrid,
  type KpiMetricItem,
} from "@/components/ui/kpi-card";
import {
  SampleDataBadge,
  SampleDataNotice,
} from "@/components/ui/sample-data-badge";
import { useAuth } from "@/context/useAuth";
import {
  getSampleDashboardOverview,
  getSampleDashboardTrends,
  getSampleRecentEnrollments,
  getSampleRecentTransactions,
} from "@/data/sampleData/sampleDataService";
import {
  ApiError,
  DASHBOARD_METRICS_ENDPOINT,
  fetchDashboardOverviewMetrics,
  fetchDashboardTrends,
  fetchRecentEnrollments,
  fetchRecentTransactions,
  fetchSystemHealth,
  getApiBaseDisplay,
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
    { value: "7d", label: "7 days" },
    { value: "30d", label: "30 days" },
    { value: "90d", label: "90 days" },
  ];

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
  const { user } = useAuth();

  const [selectedRange, setSelectedRange] = useState<AnalyticsRange>("30d");

  const [healthLoadState, setHealthLoadState] =
    useState<HealthLoadState>("loading");
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [healthHttpStatus, setHealthHttpStatus] = useState<number | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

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
    (result: PromiseSettledResult<{ httpStatus: number; data: HealthCheckResponse }>) => {
      if (result.status === "fulfilled") {
        setHealth(result.value.data);
        setHealthHttpStatus(result.value.httpStatus);
        setHealthError(null);
        setLastChecked(new Date().toLocaleTimeString());
        setHealthLoadState("ready");
      } else if (!isAbortError(result.reason)) {
        setHealth(null);
        setHealthHttpStatus(null);
        setHealthError(
          result.reason instanceof Error
            ? result.reason.message
            : "Failed to reach backend API."
        );
        setLastChecked(new Date().toLocaleTimeString());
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

  // Fetch range-scoped trends & recent tables whenever selectedRange changes
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    Promise.allSettled([
      fetchDashboardTrends(selectedRange, controller.signal),
      fetchRecentEnrollments(selectedRange, controller.signal),
      fetchRecentTransactions(selectedRange, controller.signal),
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
  }, [selectedRange, applyAnalyticsResults]);

  const handleRangeChange = (nextRange: AnalyticsRange) => {
    if (nextRange === selectedRange) {
      return;
    }
    setTrendsLoadState("loading");
    setEnrollmentsLoadState("loading");
    setTransactionsLoadState("loading");
    setTrendsFailure(null);
    setEnrollmentsFailure(null);
    setTransactionsFailure(null);
    setSelectedRange(nextRange);
  };

  const handleRefreshAll = useCallback(async () => {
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
        fetchDashboardTrends(selectedRange),
        fetchRecentEnrollments(selectedRange),
        fetchRecentTransactions(selectedRange),
      ]);

    applyHealthResult(healthRes);
    applyMetricsResult(metricsRes);
    applyAnalyticsResults(trendsRes, enrollmentsRes, transactionsRes);
  }, [
    selectedRange,
    applyHealthResult,
    applyMetricsResult,
    applyAnalyticsResults,
  ]);

  const isHealthy = healthLoadState === "ready" && health?.status === "ok";
  const isDegraded = healthLoadState === "ready" && health?.status !== "ok";
  const isRefreshing =
    healthLoadState === "loading" ||
    metricsLoadState === "loading" ||
    trendsLoadState === "loading" ||
    enrollmentsLoadState === "loading" ||
    transactionsLoadState === "loading";

  const dbCheck = health?.checks?.database;
  const apiCheck = health?.checks?.api;
  const displayName = user?.full_name?.trim() || "Super Administrator";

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

  const effectiveMetrics = usingMetricsSample
    ? getSampleDashboardOverview()
    : metrics;
  const effectiveMetricsState: SectionLoadState = usingMetricsSample
    ? "ready"
    : metricsLoadState;

  const formattedCourses = formatCount(effectiveMetrics?.total_courses);
  const formattedLearners = formatCount(effectiveMetrics?.total_learners);
  const formattedEnrollments = formatCount(effectiveMetrics?.total_enrollments);
  const formattedRevenue = formatRevenue(
    effectiveMetrics?.total_revenue,
    effectiveMetrics?.currency
  );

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
            ? "Sample LMS catalog"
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
            ? "Sample learner directory"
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
            ? "Sample course enrollments"
            : "Live backend count"
          : "Requires enrollments summary API",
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
            ? `Sample Currency: ${effectiveMetrics?.currency ?? "USD"}`
            : `Currency: ${effectiveMetrics?.currency ?? "USD"}`
          : "Requires orders & billing API",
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
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Super Admin Overview"
        title="Super Admin Dashboard"
        description="Live platform KPIs, analytics trends, recent activity, and system readiness."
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
              <span>Refresh Overview</span>
            </Button>
            <Link to="/courses/new" className={cn(buttonVariants({ size: "sm" }))}>
              <PlusCircle />
              <span>Create Course</span>
            </Link>
            <Link
              to="/reports"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <BarChart3 className="text-[#6D28D9]" />
              <span>Reports</span>
            </Link>
          </>
        }
      />

      {hasAnySampleFallback && (
        <SampleDataNotice
          endpoint="/api/v1/dashboard/*"
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((prev) => !prev)}
        />
      )}

      {/* Platform KPI Overview Cards */}
      <section aria-label="Platform Key Metrics" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight text-[#171717]">
            Platform Metrics
          </h2>
          {effectiveMetricsState === "loading" && (
            <Badge variant="secondary">Loading metrics...</Badge>
          )}
          {effectiveMetricsState === "ready" &&
            (usingMetricsSample ? (
              <SampleDataBadge />
            ) : (
              <Badge variant="success">
                <CheckCircle2 />
                Live API Data
              </Badge>
            ))}
          {effectiveMetricsState === "unavailable" && (
            <Badge variant={isMetricsMissingEndpoint ? "warning" : "error"}>
              <AlertTriangle />
              {isMetricsMissingEndpoint
                ? "Metrics API Not Implemented (404)"
                : "Metrics API Unavailable"}
            </Badge>
          )}
        </div>

        <KpiCardGrid
          items={kpiItems}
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
                  total_revenue
                </code>
              </p>
              <p className="text-[11px] text-[#B45309]/80">
                No mock statistics or hardcoded fallback values are displayed.
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Dashboard Analytics & Activity Section */}
      <section aria-label="Dashboard Analytics" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-[#171717]">
              Analytics &amp; Recent Activity
            </h2>
            <p className="text-xs text-[#64748B]">
              Filter revenue trends, enrollment trends, and recent records by
              time window.
            </p>
          </div>

          <div
            role="group"
            aria-label="Analytics date range"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1 shadow-2xs"
          >
            <CalendarDays className="mx-1.5 size-3.5 text-[#6D28D9]" />
            {DATE_FILTER_OPTIONS.map((option) => {
              const isSelected = selectedRange === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleRangeChange(option.value)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                    isSelected
                      ? "bg-[#6D28D9] text-white shadow-2xs"
                      : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#171717]"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <AnalyticsTrendCharts
          range={selectedRange}
          loadState={usingTrendsSample ? "ready" : trendsLoadState}
          trends={
            usingTrendsSample ? getSampleDashboardTrends(selectedRange) : trends
          }
          statusCode={trendsFailure?.statusCode ?? null}
          errorMessage={trendsFailure?.message ?? null}
          isSampleData={usingTrendsSample}
        />

        <RecentActivityTables
          range={selectedRange}
          enrollments={{
            loadState: usingEnrollmentsSample ? "ready" : enrollmentsLoadState,
            rows: usingEnrollmentsSample
              ? getSampleRecentEnrollments()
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
              ? getSampleRecentTransactions()
              : transactions,
            statusCode: transactionsFailure?.statusCode ?? null,
            errorMessage: transactionsFailure?.message ?? null,
            isSampleData: usingTransactionsSample,
          }}
        />
      </section>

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

      {/* Compact Platform Readiness & Session Diagnostics Footer */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div className="space-y-0.5">
            <CardTitle className="text-sm font-bold text-[#171717]">
              System &amp; Session Readiness
            </CardTitle>
            <CardDescription className="text-xs text-[#64748B]">
              Signed in as {displayName} ({user?.email ?? "—"})
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {healthLoadState === "loading" && (
              <Badge variant="secondary">Checking System...</Badge>
            )}
            {isHealthy && (
              <Badge variant="success">
                <CheckCircle2 />
                System Operational
              </Badge>
            )}
            {isDegraded && (
              <Badge variant="warning">
                <AlertTriangle />
                Degraded (HTTP {healthHttpStatus})
              </Badge>
            )}
            {healthLoadState === "unreachable" && (
              <Badge variant="error">
                <XCircle />
                API Unreachable
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="grid gap-4 p-5 text-xs md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-[#171717]">
                <Server className="size-4 text-[#6D28D9]" />
                Backend API
              </span>
              {apiCheck?.status === "ok" ? (
                <Badge variant="success">Connected</Badge>
              ) : (
                <Badge variant="outline">
                  {healthLoadState === "loading" ? "Checking" : "Unavailable"}
                </Badge>
              )}
            </div>
            <div className="flex items-center justify-between text-[#64748B]">
              <span>Service</span>
              <span className="font-mono text-[#171717]">
                {health?.service ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#64748B]">
              <span>API Target</span>
              <span className="truncate font-mono text-[#171717]">
                {getApiBaseDisplay()}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-bold text-[#171717]">
                <Database className="size-4 text-[#6D28D9]" />
                PostgreSQL Datastore
              </span>
              {dbCheck?.status === "ok" ? (
                <Badge variant="success">Connected</Badge>
              ) : dbCheck?.status === "error" ? (
                <Badge variant="error">Error</Badge>
              ) : (
                <Badge variant="outline">
                  {healthLoadState === "loading" ? "Checking" : "Unknown"}
                </Badge>
              )}
            </div>
            <div className="flex items-center justify-between text-[#64748B]">
              <span>Query Latency</span>
              <span className="font-mono tabular-nums text-[#171717]">
                {dbCheck ? `${dbCheck.latency_ms} ms` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#64748B]">
              <span>Last Checked</span>
              <span className="tabular-nums text-[#171717]">
                {lastChecked ?? "—"}
              </span>
            </div>
            {dbCheck?.error && (
              <div className="rounded-md border border-red-200 bg-red-50 p-2 font-mono text-[11px] text-[#B91C1C]">
                {dbCheck.error}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
