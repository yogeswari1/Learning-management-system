import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Eye,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { LearnerStatusBadge } from "@/components/learners/LearnerStatusBadge";
import {
  LearnerStatusConfirmDialog,
  type LearnerStatusActionTarget,
} from "@/components/learners/LearnerStatusConfirmDialog";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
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
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { SampleDataNotice } from "@/components/ui/sample-data-badge";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/context/useAuth";
import {
  markResourceBackendMode,
  updateDemoLearnerStatus,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { querySampleLearners } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { formatCount, formatShortDate } from "@/lib/formatters";
import {
  LEARNERS_ENDPOINT,
  fetchLearners,
  type LearnerRecord,
  type LearnerStatus,
  type LearnerStatusFilter,
  type PaginatedLearnersResponse,
} from "@/lib/learners-api";
import { cn } from "@/lib/utils";

type ListLoadState = "loading" | "ready" | "unavailable" | "error";

const PAGE_SIZE = 10;

const STATUS_TABS: readonly { value: LearnerStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "suspended", label: "Suspended" },
];

function getInitials(fullName: string, email: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (email.slice(0, 2) || "LR").toUpperCase();
}

function getAvgLearnerProgress(learner: LearnerRecord): number | null {
  const list = learner.enrollments ?? [];
  const valid = list
    .map((e) => e.progress_percent)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, v) => sum + v, 0) / valid.length);
}

export function LearnersListPage() {
  const { user } = useAuth();
  const location = useLocation();
  const demoStore = useDemoPlatformStore();
  const locationNotice =
    (location.state as { demoNotice?: string } | null)?.demoNotice ?? null;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LearnerStatusFilter>("all");
  const [page, setPage] = useState(1);

  const [loadState, setLoadState] = useState<ListLoadState>("loading");
  const [learners, setLearners] = useState<LearnerRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [showApi404Details, setShowApi404Details] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(
    locationNotice
  );

  const [statusTarget, setStatusTarget] =
    useState<LearnerStatusActionTarget | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const applyLearnersSuccess = useCallback(
    (data: PaginatedLearnersResponse, targetPage: number) => {
      markResourceBackendMode("learners", "live");
      setLearners(data.results);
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

  const applyLearnersFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      setStatusCode(err.status);
      setErrorMessage(err.message);
      if (err.status === 404) {
        markResourceBackendMode("learners", "demo");
      }
      setLoadState(err.status === 404 ? "unavailable" : "error");
    } else {
      setStatusCode(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to connect to the Learners API."
      );
      setLoadState("unavailable");
    }
    setLearners([]);
    setTotalCount(0);
  }, []);

  const loadLearners = useCallback(
    async (targetPage = page) => {
      setLoadState("loading");
      setErrorMessage(null);
      setStatusCode(null);

      try {
        const data = await fetchLearners({
          search: debouncedSearch,
          status: statusFilter,
          page: targetPage,
          pageSize: PAGE_SIZE,
        });
        applyLearnersSuccess(data, targetPage);
      } catch (err) {
        applyLearnersFailure(err);
      }
    },
    [
      debouncedSearch,
      statusFilter,
      page,
      applyLearnersSuccess,
      applyLearnersFailure,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetchLearners(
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
          applyLearnersSuccess(data, page);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!cancelled && !controller.signal.aborted) {
          applyLearnersFailure(err);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    debouncedSearch,
    statusFilter,
    page,
    applyLearnersSuccess,
    applyLearnersFailure,
  ]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
  };

  const handleStatusChange = (nextStatus: LearnerStatusFilter) => {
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
  };

  const handleStatusUpdated = () => {
    const updatedLearner = statusTarget?.learner;
    const nextStatus = statusTarget?.nextStatus;
    setStatusTarget(null);
    if (isSampleMode) {
      if (updatedLearner && nextStatus) {
        setActionMessage(
          `Updated ${updatedLearner.full_name} to "${nextStatus}" in Demo Mode.`
        );
      }
      return;
    }
    void loadLearners(page);
  };

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";
  const isSampleMode =
    loadState === "unavailable" && statusCode === 404 && !showApi404Details;
  const sampleAllRaw = isSampleMode
    ? (void demoStore.learners, querySampleLearners({ page: 1, pageSize: 100 }).results)
    : null;
  const sampleFiltered = sampleAllRaw
    ? sampleAllRaw.filter((learner) => {
        if (statusFilter !== "all" && learner.status !== statusFilter) return false;
        const q = debouncedSearch.toLowerCase();
        if (!q) return true;
        return (
          learner.full_name.toLowerCase().includes(q) ||
          learner.email.toLowerCase().includes(q) ||
          (learner.organization ?? "").toLowerCase().includes(q)
        );
      })
    : null;
  const samplePaged = sampleFiltered
    ? sampleFiltered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : null;
  const sampleAllLearners = sampleAllRaw;

  const effectiveLoadState: ListLoadState = isSampleMode ? "ready" : loadState;
  const effectiveLearners = samplePaged ?? learners;
  const effectiveTotalCount = sampleFiltered
    ? sampleFiltered.length
    : totalCount;
  const effectiveHasNext = sampleFiltered
    ? page * PAGE_SIZE < sampleFiltered.length
    : hasNext;
  const effectiveHasPrevious = sampleFiltered ? page > 1 : hasPrevious;

  const handleSampleLearnerStatus = (
    learner: LearnerRecord,
    nextStatus: LearnerStatus
  ) => {
    updateDemoLearnerStatus(learner.id, nextStatus, user?.email);
    setActionMessage(
      `Updated ${learner.full_name} to "${nextStatus}" in Demo Mode.`
    );
  };

  const totalPages = Math.max(1, Math.ceil(effectiveTotalCount / PAGE_SIZE));
  const hasExactBreakdown =
    isSampleMode ||
    (effectiveLoadState === "ready" &&
      !hasActiveFilters &&
      effectiveTotalCount === effectiveLearners.length);
  const kpiSourceLearners = sampleAllLearners ?? effectiveLearners;
  const kpiTotalLearners = sampleAllLearners
    ? sampleAllLearners.length
    : effectiveTotalCount;
  const isKpiLoading = effectiveLoadState === "loading";

  const learnerKpis: KpiMetricItem[] = [
    {
      id: "total-learners",
      label: "Total Learners",
      value:
        effectiveLoadState === "ready" && (isSampleMode || !hasActiveFilters)
          ? (formatCount(kpiTotalLearners) ?? "--")
          : "--",
      caption:
        effectiveLoadState === "ready"
          ? isSampleMode
            ? "Sample directory count"
            : hasActiveFilters
              ? "Clear filters for directory total"
              : "Live directory count"
          : "Awaiting learners API",
      icon: Users,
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
      id: "active-learners",
      label: "Active",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceLearners.filter((l) => l.status === "active").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Enabled portal accounts"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting learners API",
      icon: UserCheck,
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
      id: "inactive-learners",
      label: "Inactive",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceLearners.filter((l) => l.status === "inactive").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Deactivated accounts"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting learners API",
      icon: UserX,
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
      id: "suspended-learners",
      label: "Suspended",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceLearners.filter((l) => l.status === "suspended").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Blocked accounts"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting learners API",
      icon: ShieldAlert,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactBreakdown
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "error",
      isAvailable: hasExactBreakdown,
      loading: isKpiLoading,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Learner Directory"
        title="Learners"
        description="Monitor learner accounts, enrollment activity, and account access states."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadLearners()}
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
            <Link to="/learners/new" className={cn(buttonVariants({ size: "sm" }))}>
              <Plus />
              <span>Add Learner</span>
            </Link>
          </>
        }
      />

      {/* Summary KPI Cards */}
      <KpiCardGrid
        items={learnerKpis}
        ariaLabel="Learner summary metrics"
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

      {/* Search & Status Filters */}
      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search learners by name or email..."
        searchAriaLabel="Search learners"
        clearAriaLabel="Clear learner search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={handleStatusChange}
        tabsAriaLabel="Learner status filter"
      />

      {/* Listing States */}
      {effectiveLoadState === "loading" && (
        <TableSkeleton
          rows={5}
          columns={5}
          titleLabel="Loading learners from backend API"
        />
      )}

      {effectiveLoadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>
                {statusCode === 404
                  ? "Learners API Not Implemented (404)"
                  : "Learners API Unavailable"}
              </span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage ??
                "The backend learner directory endpoints are not available yet."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-warning-foreground/90">
            <p>
              <span className="font-semibold">
                Expected List / Create Endpoint:
              </span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / POST {LEARNERS_ENDPOINT}
              </code>
            </p>
            <p>
              <span className="font-semibold">
                Expected Detail / Status Update Endpoint:
              </span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / PATCH {LEARNERS_ENDPOINT}:id/
              </code>
            </p>
            <p className="text-[11px] text-warning-foreground/80">
              No mock learners or hardcoded user records are displayed.
            </p>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Learners</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage ?? "An unexpected API error occurred."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadLearners()}
            >
              <RefreshCw className="text-[#6D28D9]" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveLearners.length === 0 && (
        <Card>
          <CardContent className="flex min-h-60 flex-col items-center justify-center space-y-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
              <Users className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                {hasActiveFilters
                  ? "No learners match your filters"
                  : "No learners registered yet"}
              </h2>
              <p className="max-w-md text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Adjust your search query or account status filter."
                  : "Provision a learner manually or connect learner registration."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Link
                to="/learners/new"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                <Plus />
                <span>Add Learner</span>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveLearners.length > 0 && (
        <DataTableShell
          title="Learner Directory"
          description={`${effectiveTotalCount} ${
            effectiveTotalCount === 1 ? "learner" : "learners"
          } total`}
          headerBadge={
            !isSampleMode ? <Badge variant="brand">Live API</Badge> : undefined
          }
          page={page}
          totalPages={totalPages}
          totalCount={effectiveTotalCount}
          itemLabelSingular="learner"
          itemLabelPlural="learners"
          hasPrevious={effectiveHasPrevious}
          hasNext={effectiveHasNext}
          onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
          onNextPage={() => setPage((p) => p + 1)}
        >
          <table className="block w-full text-left text-sm lg:table">
            <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
              <tr>
                <th className="px-5 py-3">Learner</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Enrollments</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
              {effectiveLearners.map((learner) => {
                const enrolledCount =
                  learner.enrollments_count ?? learner.enrollments?.length ?? 0;
                const avgProgress = getAvgLearnerProgress(learner);

                return (
                  <tr
                    key={learner.id}
                    className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                  >
                    <td className="block pb-2.5 lg:table-cell lg:px-5 lg:py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[#DDD6FE] bg-[#F5F3FF] text-xs font-bold text-[#6D28D9]">
                          {getInitials(learner.full_name, learner.email)}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/learners/${encodeURIComponent(learner.id)}`}
                            className="block truncate font-semibold text-[#171717] hover:text-[#6D28D9]"
                          >
                            {learner.full_name}
                          </Link>
                          {learner.organization && (
                            <p className="truncate text-xs text-[#64748B]">
                              {learner.organization}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Email
                      </span>
                      <span className="truncate">{learner.email}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold tabular-nums text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Enrollments
                      </span>
                      <span>
                        {enrolledCount} {enrolledCount === 1 ? "course" : "courses"}
                      </span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Progress
                      </span>
                      {avgProgress !== null ? (
                        <ProgressBar value={avgProgress} className="w-28" />
                      ) : (
                        <span className="text-xs text-[#64748B]">—</span>
                      )}
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Registered
                      </span>
                      <span>{formatShortDate(learner.registered_at ?? "")}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Status
                      </span>
                      <LearnerStatusBadge status={learner.status} />
                    </td>
                    <td className="block border-t border-[#E2E8F0] pt-2.5 text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          to={`/learners/${encodeURIComponent(learner.id)}`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" })
                          )}
                        >
                          <Eye />
                          <span>View</span>
                        </Link>
                        {learner.status !== "active" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() =>
                              isSampleMode
                                ? handleSampleLearnerStatus(learner, "active")
                                : setStatusTarget({ learner, nextStatus: "active" })
                            }
                          >
                            <UserCheck className="text-[#16A34A]" />
                            <span>Activate</span>
                          </Button>
                        )}
                        {learner.status !== "inactive" && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() =>
                              isSampleMode
                                ? handleSampleLearnerStatus(learner, "inactive")
                                : setStatusTarget({
                                    learner,
                                    nextStatus: "inactive",
                                  })
                            }
                          >
                            <UserX className="text-[#64748B]" />
                            <span>Deactivate</span>
                          </Button>
                        )}
                        {learner.status !== "suspended" && (
                          <Button
                            type="button"
                            variant="destructive"
                            size="xs"
                            onClick={() =>
                              isSampleMode
                                ? handleSampleLearnerStatus(learner, "suspended")
                                : setStatusTarget({
                                    learner,
                                    nextStatus: "suspended",
                                  })
                            }
                          >
                            <ShieldAlert />
                            <span>Suspend</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {loadState === "unavailable" && statusCode === 404 && (
        <SampleDataNotice
          endpoint={LEARNERS_ENDPOINT}
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((v) => !v)}
        />
      )}

      <LearnerStatusConfirmDialog
        key={
          statusTarget
            ? `${statusTarget.learner.id}-${statusTarget.nextStatus}`
            : "none"
        }
        target={statusTarget}
        isDemoMode={isSampleMode}
        onClose={() => setStatusTarget(null)}
        onUpdated={handleStatusUpdated}
      />
    </div>
  );
}
