import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";

import { CategoryStatusBadge } from "@/components/categories/CategoryStatusBadge";
import { DeleteCategoryDialog } from "@/components/categories/DeleteCategoryDialog";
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
      setLoadState("ready");
    },
    []
  );

  const applyCategoriesFailure = useCallback((err: unknown) => {
    if (err instanceof ApiError) {
      setStatusCode(err.status);
      setErrorMessage(err.message);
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

  const handleDeleted = () => {
    const shouldStepBack = categories.length === 1 && page > 1;
    setCategoryToDelete(null);
    if (shouldStepBack) {
      setLoadState("loading");
      setPage((prev) => Math.max(1, prev - 1));
    } else {
      void loadCategories(page);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";
  const showCourseCountColumn = categories.some((c) => c.course_count !== null);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Taxonomy Governance
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Categories
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize and govern course catalog categories, slugs, and active
            lifecycle status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadCategories()}
            disabled={loadState === "loading"}
          >
            <RefreshCw
              className={
                loadState === "loading"
                  ? "animate-spin text-teal"
                  : "text-teal"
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
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 pt-4 lg:flex-row lg:items-center">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search categories"
              placeholder="Search categories by name or slug..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9 pr-9"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear category search"
                onClick={() => handleSearchChange("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Category status filter"
            className="inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleStatusChange(tab.value)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-card hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Listing States */}
      {loadState === "loading" && (
        <Card>
          <CardContent className="flex min-h-56 items-center justify-center py-12 text-sm text-muted-foreground">
            Loading categories from backend API...
          </CardContent>
        </Card>
      )}

      {loadState === "unavailable" && (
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

      {loadState === "error" && (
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
              <RefreshCw className="text-teal" />
              <span>Try Again</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && categories.length === 0 && (
        <Card>
          <CardContent className="flex min-h-60 flex-col items-center justify-center space-y-3 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border border-teal-soft/45 bg-teal-muted text-teal">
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

      {loadState === "ready" && categories.length > 0 && (
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 py-4">
            <div className="space-y-0.5">
              <CardTitle className="text-base">Category Taxonomy</CardTitle>
              <CardDescription className="text-xs">
                {totalCount} {totalCount === 1 ? "category" : "categories"} total
              </CardDescription>
            </div>
            <Badge variant="teal">Live API</Badge>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-border bg-background text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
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
              <tbody className="divide-y divide-border bg-card">
                {categories.map((category) => (
                  <tr
                    key={category.id}
                    className="transition-colors hover:bg-background/70"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-teal-soft/45 bg-teal-muted/60 text-teal">
                          <FolderTree className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">
                            {category.name}
                          </p>
                          <p className="line-clamp-1 max-w-xs text-[11px] text-muted-foreground">
                            {category.description || "No description provided."}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <code className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                        {category.slug}
                      </code>
                    </td>
                    {showCourseCountColumn && (
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-foreground">
                        {formatCount(category.course_count) ?? "—"}
                      </td>
                    )}
                    <td className="px-4 py-3.5">
                      <CategoryStatusBadge status={category.status} />
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                      {formatShortDate(
                        category.updated_at ?? category.created_at ?? ""
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/categories/${encodeURIComponent(category.id)}/edit`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" })
                          )}
                        >
                          <Pencil className="text-teal" />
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
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/60 px-5 py-3 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Page {page} of {totalPages} ({totalCount}{" "}
              {totalCount === 1 ? "category" : "categories"})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="xs"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={!hasPrevious || page <= 1}
              >
                <ChevronLeft />
                <span>Previous</span>
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setPage((p) => p + 1)}
                disabled={!hasNext}
              >
                <span>Next</span>
                <ChevronRight />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <DeleteCategoryDialog
        key={categoryToDelete?.id ?? "none"}
        category={categoryToDelete}
        onClose={() => setCategoryToDelete(null)}
        onDeleted={handleDeleted}
      />
    </div>
  );
}
