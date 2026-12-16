import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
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
  COURSES_ENDPOINT,
  fetchCourses,
  type CourseRecord,
  type CourseStatusFilter,
} from "@/lib/courses-api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type ListLoadState = "loading" | "ready" | "unavailable" | "error";

const PAGE_SIZE = 10;

const STATUS_TABS: readonly { value: CourseStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

export function CoursesListPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>("all");
  const [page, setPage] = useState(1);

  const [loadState, setLoadState] = useState<ListLoadState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);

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
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const hasActiveFilters = Boolean(debouncedSearch) || statusFilter !== "all";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Catalog Governance
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Course Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Create, filter, and manage enterprise courses across draft,
            published, and archived lifecycles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadCourses()}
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
          <Link to="/courses/new" className={cn(buttonVariants({ size: "sm" }))}>
            <Plus />
            <span>Add New Course</span>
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
              aria-label="Search courses"
              placeholder="Search courses by title or category..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9 pr-9"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => handleSearchChange("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Course status filter"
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
            Loading courses from backend API...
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

      {loadState === "error" && (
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

      {loadState === "ready" && courses.length === 0 && (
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

      {loadState === "ready" && courses.length > 0 && (
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border px-5 py-4">
            <div className="space-y-0.5">
              <CardTitle className="text-base">Course Catalog</CardTitle>
              <CardDescription className="text-xs">
                {totalCount} {totalCount === 1 ? "course" : "courses"} total
              </CardDescription>
            </div>
            <Badge variant="teal">Live API</Badge>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-border bg-background text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {courses.map((course) => (
                  <tr
                    key={course.id}
                    className="transition-colors hover:bg-background/70"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {course.thumbnail_url ? (
                          <img
                            src={course.thumbnail_url}
                            alt={course.title}
                            className="size-10 shrink-0 rounded-md border border-border object-cover"
                          />
                        ) : (
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-teal-soft/45 bg-teal-muted/60 text-teal">
                            <BookOpen className="size-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <Link
                            to={`/courses/${encodeURIComponent(course.id)}`}
                            className="block truncate font-semibold text-foreground hover:text-teal"
                          >
                            {course.title}
                          </Link>
                          <p className="line-clamp-1 max-w-xs text-[11px] text-muted-foreground">
                            {course.description || "No description provided."}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-foreground">
                      {course.category}
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-foreground">
                      {formatRevenue(course.price, course.currency) ?? "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <CourseStatusBadge status={course.status} />
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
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
                        <Link
                          to={`/courses/${encodeURIComponent(course.id)}/edit`}
                          className={cn(
                            buttonVariants({ variant: "outline", size: "xs" })
                          )}
                        >
                          <Pencil className="text-teal" />
                          <span>Edit</span>
                        </Link>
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
              {totalCount === 1 ? "course" : "courses"})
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
    </div>
  );
}
