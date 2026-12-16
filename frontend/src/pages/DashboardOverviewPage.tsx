import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Database,
  RefreshCw,
  Server,
  UserCheck,
  Users,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  AnalyticsTrendCharts,
  type SectionLoadState,
} from "@/components/dashboard/AnalyticsTrendCharts";
import { RecentActivityTables } from "@/components/dashboard/RecentActivityTables";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SIDEBAR_NAV_ITEMS } from "@/config/navigation";
import { useAuth } from "@/context/useAuth";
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

interface KpiItem {
  id: string;
  label: string;
  value: string;
  caption: string;
  icon: LucideIcon;
  isAvailable: boolean;
}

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

  const dbCheck = health?.checks.database;
  const apiCheck = health?.checks.api;
  const displayName = user?.full_name?.trim() || "Super Administrator";
  const upcomingModules = SIDEBAR_NAV_ITEMS.filter((item) => item.path !== "/");

  const formattedCourses = formatCount(metrics?.total_courses);
  const formattedLearners = formatCount(metrics?.total_learners);
  const formattedEnrollments = formatCount(metrics?.total_enrollments);
  const formattedRevenue = formatRevenue(
    metrics?.total_revenue,
    metrics?.currency
  );

  const isMetricsMissingEndpoint = metricsFailure?.statusCode === 404;

  const kpiItems: KpiItem[] = [
    {
      id: "total-courses",
      label: "Total Courses",
      value:
        metricsLoadState === "loading"
          ? "Loading..."
          : (formattedCourses ?? "Unavailable"),
      caption:
        metricsLoadState === "ready" && formattedCourses !== null
          ? "Live backend count"
          : "Requires courses summary API",
      icon: BookOpen,
      isAvailable: metricsLoadState === "ready" && formattedCourses !== null,
    },
    {
      id: "total-learners",
      label: "Total Learners",
      value:
        metricsLoadState === "loading"
          ? "Loading..."
          : (formattedLearners ?? "Unavailable"),
      caption:
        metricsLoadState === "ready" && formattedLearners !== null
          ? "Live backend count"
          : "Requires learners summary API",
      icon: Users,
      isAvailable: metricsLoadState === "ready" && formattedLearners !== null,
    },
    {
      id: "total-enrollments",
      label: "Total Enrollments",
      value:
        metricsLoadState === "loading"
          ? "Loading..."
          : (formattedEnrollments ?? "Unavailable"),
      caption:
        metricsLoadState === "ready" && formattedEnrollments !== null
          ? "Live backend count"
          : "Requires enrollments summary API",
      icon: ClipboardCheck,
      isAvailable:
        metricsLoadState === "ready" && formattedEnrollments !== null,
    },
    {
      id: "total-revenue",
      label: "Total Revenue",
      value:
        metricsLoadState === "loading"
          ? "Loading..."
          : (formattedRevenue ?? "Unavailable"),
      caption:
        metricsLoadState === "ready" && formattedRevenue !== null
          ? `Currency: ${metrics?.currency ?? "USD"}`
          : "Requires orders & billing API",
      icon: CreditCard,
      isAvailable: metricsLoadState === "ready" && formattedRevenue !== null,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Super Admin Overview
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Super Admin Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Live platform KPIs, analytics trends, recent activity, and system
            readiness.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleRefreshAll()}
          disabled={isRefreshing}
          className="w-fit"
        >
          <RefreshCw
            className={isRefreshing ? "animate-spin text-teal" : "text-teal"}
          />
          <span>Refresh Overview</span>
        </Button>
      </div>

      {/* Platform KPI Overview Cards */}
      <section aria-label="Platform Key Metrics" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Platform Metrics
          </h2>
          {metricsLoadState === "loading" && (
            <Badge variant="secondary">Loading metrics...</Badge>
          )}
          {metricsLoadState === "ready" && (
            <Badge variant="success">
              <CheckCircle2 />
              Live API Data
            </Badge>
          )}
          {metricsLoadState === "unavailable" && (
            <Badge variant={isMetricsMissingEndpoint ? "warning" : "error"}>
              <AlertTriangle />
              {isMetricsMissingEndpoint
                ? "Metrics API Not Implemented (404)"
                : "Metrics API Unavailable"}
            </Badge>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiItems.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.id} className="gap-3 py-4">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 px-5 pb-0">
                  <CardTitle className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {item.label}
                  </CardTitle>
                  <div className="flex size-8 items-center justify-center rounded-lg border border-teal-soft/45 bg-teal-muted/60 text-teal">
                    <Icon className="size-4" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 px-5">
                  <p
                    className={
                      item.isAvailable
                        ? "text-2xl font-semibold tracking-tight tabular-nums text-foreground"
                        : "text-lg font-semibold tracking-tight text-muted-foreground"
                    }
                  >
                    {item.value}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {item.caption}
                    </span>
                    {metricsLoadState !== "loading" && (
                      <Badge
                        variant={item.isAvailable ? "teal" : "outline"}
                        className="text-[10px]"
                      >
                        {item.isAvailable ? "Live" : "Unavailable"}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {metricsLoadState === "unavailable" && (
          <Card className="border-warning/35 bg-warning-muted/70">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm text-warning-foreground">
                <AlertTriangle className="size-4 shrink-0 text-warning" />
                <span>Dashboard Summary Endpoint Unavailable</span>
              </CardTitle>
              <CardDescription className="text-xs text-warning-foreground/90">
                {metricsFailure?.message ??
                  "The backend dashboard overview metrics API is not available yet."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs text-warning-foreground/90">
              <p>
                <span className="font-semibold">Expected Endpoint:</span>{" "}
                <code className="rounded bg-card/80 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  GET {DASHBOARD_METRICS_ENDPOINT}
                </code>{" "}
                (JWT Bearer protected)
              </p>
              <p>
                <span className="font-semibold">Expected Fields:</span>{" "}
                <code className="rounded bg-card/80 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  total_courses, total_learners, total_enrollments,
                  total_revenue
                </code>
              </p>
              <p className="text-[11px] text-warning-foreground/80">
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
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              Analytics &amp; Recent Activity
            </h2>
            <p className="text-xs text-muted-foreground">
              Filter revenue trends, enrollment trends, and recent records by
              time window.
            </p>
          </div>

          <div
            role="group"
            aria-label="Analytics date range"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-xs"
          >
            <CalendarDays className="mx-1.5 size-3.5 text-teal" />
            {DATE_FILTER_OPTIONS.map((option) => {
              const isSelected = selectedRange === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleRangeChange(option.value)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-background hover:text-foreground"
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
          loadState={trendsLoadState}
          trends={trends}
          statusCode={trendsFailure?.statusCode ?? null}
          errorMessage={trendsFailure?.message ?? null}
        />

        <RecentActivityTables
          range={selectedRange}
          enrollments={{
            loadState: enrollmentsLoadState,
            rows: enrollments,
            statusCode: enrollmentsFailure?.statusCode ?? null,
            errorMessage: enrollmentsFailure?.message ?? null,
          }}
          transactions={{
            loadState: transactionsLoadState,
            rows: transactions,
            statusCode: transactionsFailure?.statusCode ?? null,
            errorMessage: transactionsFailure?.message ?? null,
          }}
        />
      </section>

      {/* Super Admin Session Card */}
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col sm:flex-row">
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-teal sm:h-auto sm:w-1.5"
          />
          <div className="flex-1 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-teal/25 bg-teal-muted px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-teal-muted-foreground uppercase">
                  <UserCheck className="size-3 text-teal" />
                  <span>Authenticated Super Admin</span>
                </div>
                <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                  Welcome, {displayName}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Active HRX LMS Super Admin control plane session.
                </p>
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
            </div>

            <div className="mt-5 grid gap-4 rounded-lg border border-border bg-background p-4 text-xs sm:grid-cols-3">
              <div>
                <p className="font-medium text-muted-foreground">
                  Operator Email
                </p>
                <p className="mt-1 truncate font-mono text-foreground">
                  {user?.email ?? "—"}
                </p>
              </div>
              <div>
                <p className="font-medium text-muted-foreground">
                  Access Policy
                </p>
                <p className="mt-1 font-medium text-foreground">
                  Super Admin · JWT Auto-Refresh
                </p>
              </div>
              <div>
                <p className="font-medium text-muted-foreground">
                  Last Sign In
                </p>
                <p className="mt-1 font-medium tabular-nums text-foreground">
                  {user?.last_login
                    ? new Date(user.last_login).toLocaleString()
                    : "Current session"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {healthError && (
        <Card className="border-error/30 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              Backend Connection Error
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {healthError}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {/* System Readiness Diagnostics */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Server className="size-4 text-teal" />
                Backend API
              </CardTitle>
              <CardDescription>Django + Django REST Framework</CardDescription>
            </div>
            {apiCheck?.status === "ok" ? (
              <Badge variant="success">Connected</Badge>
            ) : (
              <Badge variant="outline">
                {healthLoadState === "loading" ? "Checking" : "Unavailable"}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5 border-t border-border pt-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Service</span>
              <span className="font-mono text-foreground">
                {health?.service ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Environment</span>
              <span className="text-foreground capitalize">
                {health?.environment ?? "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">API Target</span>
              <span className="truncate font-mono text-foreground">
                {getApiBaseDisplay()}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Health Endpoint</span>
              <span className="font-mono text-foreground">/api/v1/health/</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Database className="size-4 text-teal" />
                PostgreSQL Datastore
              </CardTitle>
              <CardDescription>Primary relational database</CardDescription>
            </div>
            {dbCheck?.status === "ok" ? (
              <Badge variant="success">Connected</Badge>
            ) : dbCheck?.status === "error" ? (
              <Badge variant="error">Error</Badge>
            ) : (
              <Badge variant="outline">
                {healthLoadState === "loading" ? "Checking" : "Unknown"}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5 border-t border-border pt-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Engine</span>
              <span className="font-mono text-foreground">
                {dbCheck?.engine ?? "postgresql"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Query Latency</span>
              <span className="font-mono tabular-nums text-foreground">
                {dbCheck ? `${dbCheck.latency_ms} ms` : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Last Checked</span>
              <span className="tabular-nums text-foreground">
                {lastChecked ?? "—"}
              </span>
            </div>
            {dbCheck?.error && (
              <div className="rounded-md border border-error/25 bg-error-muted p-2.5 font-mono text-[11px] text-error-foreground">
                {dbCheck.error}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Portal Module Structure Directory (Zero Fake Stats) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4 text-teal" />
            Portal Navigation Modules
          </CardTitle>
          <CardDescription>
            Registered HRX LMS Super Admin modules scheduled beyond the Phase 1
            foundation shell.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-3">
          {upcomingModules.map((moduleItem) => {
            const Icon = moduleItem.icon;
            return (
              <Link
                key={moduleItem.id}
                to={moduleItem.path}
                className="group flex flex-col justify-between rounded-lg border border-border bg-background/70 p-4 transition-colors hover:border-teal/50 hover:bg-teal-muted/35"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 items-center justify-center rounded-md border border-teal-soft/45 bg-card text-teal">
                        <Icon className="size-4" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">
                        {moduleItem.label}
                      </span>
                    </div>
                    <Badge variant="teal" className="text-[10px]">
                      <Clock3 className="size-3" />
                      Shell
                    </Badge>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {moduleItem.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-1 text-xs font-medium text-teal">
                  <span>Open shell</span>
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
