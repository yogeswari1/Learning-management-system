import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FolderTree,
  FolderX,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { CategoryStatusBadge } from "@/components/categories/CategoryStatusBadge";
import { DeleteCategoryDialog } from "@/components/categories/DeleteCategoryDialog";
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
import { SampleDataNotice } from "@/components/ui/sample-data-badge";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  markResourceBackendMode,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { querySampleCategories } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import {
  CATEGORIES_ENDPOINT,
  fetchCategories,
  type CategoryRecord,
  type CategoryStatusFilter,
  type PaginatedCategoriesResponse,
} from "@/lib/categories-api";
import { formatCount, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type ListLoadState = "loading" | "ready" | "unavailable" | "error";

const PAGE_SIZE = 10;

const STATUS_TABS: readonly { value: CategoryStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export function CategoriesListPage() {
  const location = useLocation();
  const { categories: demoStoreCategories } = useDemoPlatformStore();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>("all");
  const [page, setPage] = useState(1);

  const [loadState, setLoadState] = useState<ListLoadState>("loading");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [showApi404Details, setShowApi404Details] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(
    () => (location.state as { demoNotice?: string } | null)?.demoNotice ?? null
  );

  const [categoryToDelete, setCategoryToDelete] =
    useState<CategoryRecord | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const applyCategoriesSuccess = useCallback(
    (data: PaginatedCategoriesResponse, targetPage: number) => {
      setCategories(data.results);
      setTotalCount(data.count);
      const totalPages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
      setHasNext(Boolean(data.next) || targetPage < totalPages);
      setHasPrevious(Boolean(data.previous) || targetPage > 1);
      setErrorMessage(null);
      setStatusCode(null);
      markResourceBackendMode("categories", "live");
      setLoadState("ready");
    },
    []
  );

  const applyCategoriesFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      setStatusCode(err.status);
      setErrorMessage(err.message);
      if (err.status === 404) {
        markResourceBackendMode("categories", "demo");
      }
      setLoadState(err.status === 404 ? "unavailable" : "error");
    } else {
      setStatusCode(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to connect to the Categories API."
      );
      setLoadState("unavailable");
    }
    setCategories([]);
    setTotalCount(0);
  }, []);

  const loadCategories = useCallback(
    async (targetPage = page) => {
      setLoadState("loading");
      setErrorMessage(null);
      setStatusCode(null);

      try {
        const data = await fetchCategories({
          search: debouncedSearch,
          status: statusFilter,
          page: targetPage,
          pageSize: PAGE_SIZE,
        });
        applyCategoriesSuccess(data, targetPage);
      } catch (err) {
        applyCategoriesFailure(err);
      }
    },
    [
      debouncedSearch,
      statusFilter,
      page,
      applyCategoriesSuccess,
      applyCategoriesFailure,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetchCategories(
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
          applyCategoriesSuccess(data, page);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!cancelled && !controller.signal.aborted) {
          applyCategoriesFailure(err);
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
    applyCategoriesSuccess,
    applyCategoriesFailure,
  ]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
  };

  const handleStatusChange = (nextStatus: CategoryStatusFilter) => {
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

  const isSampleMode =
    loadState === "unavailable" && statusCode === 404 && !showApi404Details;

  const handleDeleted = () => {
    const deletedName = categoryToDelete?.name;
    const shouldStepBack =
      (isSampleMode ? effectiveCategories.length : categories.length) === 1 &&
      page > 1;
    setCategoryToDelete(null);
    if (isSampleMode) {
      setActionMessage(
        deletedName
          ? `Deleted category "${deletedName}" in Demo Mode.`
          : "Category deleted in Demo Mode."
      );
      if (shouldStepBack) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      return;
    }
    if (shouldStepBack) {
      setLoadState("loading");
      setPage((prev) => Math.max(1, prev - 1));
    } else {
      void loadCategories(page);
    }
  };

  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";
  const samplePageData = isSampleMode
    ? querySampleCategories({
        search: debouncedSearch,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      })
    : null;
  const sampleAllCategories = isSampleMode ? demoStoreCategories : null;

  const effectiveLoadState: ListLoadState = isSampleMode ? "ready" : loadState;
  const effectiveCategories = samplePageData
    ? samplePageData.results
    : categories;
  const effectiveTotalCount = samplePageData ? samplePageData.count : totalCount;
  const effectiveHasNext = samplePageData
    ? Boolean(samplePageData.next)
    : hasNext;
  const effectiveHasPrevious = samplePageData
    ? Boolean(samplePageData.previous)
    : hasPrevious;

  const totalPages = Math.max(1, Math.ceil(effectiveTotalCount / PAGE_SIZE));
  const showCourseCountColumn = effectiveCategories.some(
    (c) => c.course_count !== null
  );
  const hasExactBreakdown =
    isSampleMode ||
    (effectiveLoadState === "ready" &&
      !hasActiveFilters &&
      effectiveTotalCount === effectiveCategories.length);
  const kpiSourceCategories = sampleAllCategories ?? effectiveCategories;
  const kpiTotalCategories = sampleAllCategories
    ? sampleAllCategories.length
    : effectiveTotalCount;
  const hasCompleteCourseCounts =
    hasExactBreakdown &&
    kpiSourceCategories.every((c) => c.course_count !== null);
  const assignedCoursesSum = hasCompleteCourseCounts
    ? kpiSourceCategories.reduce((sum, c) => sum + (c.course_count ?? 0), 0)
    : null;
  const isKpiLoading = effectiveLoadState === "loading";

  const categoryKpis: KpiMetricItem[] = [
    {
      id: "total-categories",
      label: "Total Categories",
      value:
        effectiveLoadState === "ready" && (isSampleMode || !hasActiveFilters)
          ? (formatCount(kpiTotalCategories) ?? "--")
          : "--",
      caption:
        effectiveLoadState === "ready"
          ? isSampleMode
            ? "Sample taxonomy count"
            : hasActiveFilters
              ? "Clear filters for taxonomy total"
              : "Live taxonomy count"
          : "Awaiting categories API",
      icon: FolderTree,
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
      id: "active-categories",
      label: "Active",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceCategories.filter((c) => c.status === "active").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Selectable in catalog"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting categories API",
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
      id: "inactive-categories",
      label: "Inactive",
      value: hasExactBreakdown
        ? (formatCount(
            kpiSourceCategories.filter((c) => c.status === "inactive").length
          ) ?? "--")
        : "--",
      caption: hasExactBreakdown
        ? "Hidden from new courses"
        : effectiveLoadState === "ready"
          ? "Multi-page summary pending"
          : "Awaiting categories API",
      icon: FolderX,
      badgeText: isSampleMode
        ? "Sample Data"
        : hasExactBreakdown
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "secondary",
      isAvailable: hasExactBreakdown,
      loading: isKpiLoading,
    },
    {
      id: "courses-assigned",
      label: "Courses Assigned",
      value:
        assignedCoursesSum !== null
          ? (formatCount(assignedCoursesSum) ?? "--")
          : "--",
      caption:
        assignedCoursesSum !== null
          ? "Mapped across categories"
          : effectiveLoadState === "ready"
            ? "Requires API course counts"
            : "Awaiting categories API",
      icon: BookOpen,
      badgeText: isSampleMode
        ? "Sample Data"
        : assignedCoursesSum !== null
          ? "Live"
          : undefined,
      badgeVariant: isSampleMode ? "warning" : "teal",
      isAvailable: assignedCoursesSum !== null,
      loading: isKpiLoading,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="HRX LMS · Taxonomy Governance"
        title="Categories"
        description="Organize and govern course catalog categories, slugs, and active lifecycle status."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCategories()}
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
              to="/categories/new"
              className={cn(buttonVariants({ size: "sm" }))}
            >
              <Plus />
              <span>Add New Category</span>
            </Link>
          </>
        }
      />

      {/* Summary KPI Cards */}
      <KpiCardGrid
        items={categoryKpis}
        ariaLabel="Category summary metrics"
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

      {/* Filters & Search Toolbar */}
      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        searchPlaceholder="Search categories by name or slug..."
        searchAriaLabel="Search categories"
        clearAriaLabel="Clear category search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={handleStatusChange}
        tabsAriaLabel="Category status filter"
      />

      {/* Listing States */}
      {effectiveLoadState === "loading" && (
        <TableSkeleton
          rows={5}
          columns={5}
          titleLabel="Loading categories from backend API"
        />
      )}

      {effectiveLoadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>
                {statusCode === 404
                  ? "Categories API Not Implemented (404)"
                  : "Categories API Unavailable"}
              </span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage ??
                "The backend category management endpoints are not available yet."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-warning-foreground/90">
            <p>
              <span className="font-semibold">
                Expected List / Create Endpoint:
              </span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / POST {CATEGORIES_ENDPOINT}
              </code>
            </p>
            <p>
              <span className="font-semibold">
                Expected Detail / Update / Delete Endpoint:
              </span>{" "}
              <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                GET / PATCH / DELETE {CATEGORIES_ENDPOINT}:id/
              </code>
            </p>
            <p className="text-[11px] text-warning-foreground/80">
              No mock categories or hardcoded taxonomy data are displayed.
            </p>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Failed to Load Categories</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage ?? "An unexpected API error occurred."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCategories()}
            >
              <RefreshCw className="text-[#6D28D9]" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveCategories.length === 0 && (
        <Card>
          <CardContent className="flex min-h-60 flex-col items-center justify-center space-y-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
              <FolderTree className="size-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                {hasActiveFilters
                  ? "No categories match your filters"
                  : "No categories created yet"}
              </h2>
              <p className="max-w-md text-xs text-muted-foreground">
                {hasActiveFilters
                  ? "Adjust your search query or status filter to view available categories."
                  : "Create your first course category to organize the HRX LMS catalog."}
              </p>
            </div>
            {hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            ) : (
              <Link
                to="/categories/new"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                <Plus />
                <span>Add New Category</span>
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {effectiveLoadState === "ready" && effectiveCategories.length > 0 && (
        <DataTableShell
          title="Category Taxonomy"
          description={`${effectiveTotalCount} ${
            effectiveTotalCount === 1 ? "category" : "categories"
          } total`}
          headerBadge={
            !isSampleMode ? <Badge variant="brand">Live API</Badge> : undefined
          }
          page={page}
          totalPages={totalPages}
          totalCount={effectiveTotalCount}
          itemLabelSingular="category"
          itemLabelPlural="categories"
          hasPrevious={effectiveHasPrevious}
          hasNext={effectiveHasNext}
          onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
          onNextPage={() => setPage((p) => p + 1)}
        >
          <table className="block w-full text-left text-sm lg:table">
            <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
              <tr>
                <th className="px-5 py-3">Category</th>
                <th className="px-4 py-3">Slug</th>
                {showCourseCountColumn && (
                  <th className="px-4 py-3">Courses</th>
                )}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Updated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
              {effectiveCategories.map((category) => (
                <tr
                  key={category.id}
                  className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                >
                  <td className="block pb-2.5 lg:table-cell lg:px-5 lg:py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                        <FolderTree className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#171717]">
                          {category.name}
                        </p>
                        <p className="line-clamp-1 max-w-xs text-xs text-[#64748B]">
                          {category.description || "No description provided."}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Slug
                    </span>
                    <code className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-xs text-[#171717]">
                      {category.slug}
                    </code>
                  </td>
                  {showCourseCountColumn && (
                    <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold tabular-nums text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Courses
                      </span>
                      <span>{formatCount(category.course_count) ?? "—"}</span>
                    </td>
                  )}
                  <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Status
                    </span>
                    <CategoryStatusBadge status={category.status} />
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Last Updated
                    </span>
                    <span>
                      {formatShortDate(
                        category.updated_at ?? category.created_at ?? ""
                      )}
                    </span>
                  </td>
                  <td className="block border-t border-[#E2E8F0] pt-2.5 text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        to={`/categories/${encodeURIComponent(category.id)}/edit`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "xs" })
                        )}
                      >
                        <Pencil className="text-[#6D28D9]" />
                        <span>Edit</span>
                      </Link>
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        onClick={() => setCategoryToDelete(category)}
                      >
                        <Trash2 />
                        <span>Delete</span>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {loadState === "unavailable" && statusCode === 404 && (
        <SampleDataNotice
          endpoint={CATEGORIES_ENDPOINT}
          showingApiDetails={showApi404Details}
          onToggleApiDetails={() => setShowApi404Details((v) => !v)}
        />
      )}

      <DeleteCategoryDialog
        key={categoryToDelete?.id ?? "none"}
        category={categoryToDelete}
        isDemoMode={isSampleMode}
        onClose={() => setCategoryToDelete(null)}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
