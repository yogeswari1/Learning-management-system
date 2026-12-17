import { useEffect, useMemo, useState } from "react";
import { BookOpen, Info, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import {
  PublicCourseCard,
  type PublicCourseCardCourse,
} from "@/components/landing/PublicCourseCard";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  DEMO_PUBLIC_COURSES,
  PUBLIC_MARKETPLACE_CATEGORIES,
} from "@/data/demoPublicCourses";
import {
  COURSES_ENDPOINT,
  fetchPublicCourses,
  type CourseRecord,
} from "@/lib/courses-api";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type LoadState = "loading" | "ready" | "unavailable";
type CourseSortOption = "newest" | "popular" | "highest_rated";

/** Public course catalog explorer prioritizing live PostgreSQL courses with separate demo catalog preview when unavailable. */
export function ExploreCoursesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const initialCategory = searchParams.get("category") ?? "all";
  const initialSortParam = searchParams.get("sort");
  const initialSort: CourseSortOption =
    initialSortParam === "popular" || initialSortParam === "highest_rated"
      ? initialSortParam
      : "newest";

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim());
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [sortBy, setSortBy] = useState<CourseSortOption>(initialSort);

  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    fetchPublicCourses(
      { search: debouncedSearch, page: 1, pageSize: 24 },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          setCourses(res.results);
          setStatusMessage(null);
          setLoadState("ready");
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setCourses([]);
          setStatusMessage(
            err instanceof Error
              ? err.message
              : "Live course catalog endpoint is unavailable."
          );
          setLoadState("unavailable");
        }
      });

    return () => controller.abort();
  }, [debouncedSearch]);

  const hasLiveCatalog = loadState === "ready" && courses.length > 0;
  const isDemoMode = loadState !== "loading" && !hasLiveCatalog;

  const catalogCourses = useMemo<PublicCourseCardCourse[]>(
    () =>
      hasLiveCatalog
        ? courses
        : isDemoMode
          ? DEMO_PUBLIC_COURSES
          : [],
    [courses, hasLiveCatalog, isDemoMode]
  );

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(PUBLIC_MARKETPLACE_CATEGORIES);
    catalogCourses.forEach((c) => {
      if (c.category && c.category !== "—") {
        set.add(c.category);
      }
    });
    return Array.from(set);
  }, [catalogCourses]);

  const visibleCourses = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase();
    const filtered = catalogCourses.filter((course) => {
      const matchesCategory =
        categoryFilter === "all" ||
        course.category.trim().toLowerCase() ===
          categoryFilter.trim().toLowerCase();
      if (!matchesCategory) return false;
      if (!hasLiveCatalog && needle) {
        return (
          course.title.toLowerCase().includes(needle) ||
          course.description.toLowerCase().includes(needle) ||
          course.category.toLowerCase().includes(needle) ||
          (course.level?.toLowerCase().includes(needle) ?? false)
        );
      }
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === "highest_rated") {
      sorted.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    } else if (sortBy === "popular") {
      sorted.sort(
        (a, b) =>
          (b.enrollments_count ?? (b.is_trending ? 1 : 0)) -
          (a.enrollments_count ?? (a.is_trending ? 1 : 0))
      );
    } else {
      sorted.sort((a, b) => {
        const aTime = Date.parse(a.created_at ?? a.updated_at ?? "") || 0;
        const bTime = Date.parse(b.created_at ?? b.updated_at ?? "") || 0;
        return bTime - aTime;
      });
    }
    return sorted;
  }, [catalogCourses, categoryFilter, debouncedSearch, hasLiveCatalog, sortBy]);

  const selectedCourseId = searchParams.get("course");
  const selectedCourse = selectedCourseId
    ? (catalogCourses.find((c) => c.id === selectedCourseId) ?? null)
    : null;

  const closeCourseDrawer = () => {
    if (searchParams.has("course")) {
      const next = new URLSearchParams(searchParams);
      next.delete("course");
      setSearchParams(next, { replace: true });
    }
  };

  const handleOpenCourse = (course: PublicCourseCardCourse) => {
    const next = new URLSearchParams(searchParams);
    next.set("course", course.id);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-[0.12em] text-[#6D28D9] uppercase">
            HRX LMS · Public Catalog
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
            Explore Courses
          </h1>
          <p className="text-sm text-[#64748B]">
            Browse published HRX LMS courses directly from the backend database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/learn/register"
            className={cn(buttonVariants({ variant: "default", size: "sm" }))}
          >
            Register as Learner
          </Link>
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="grid gap-3 p-4 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              type="search"
              aria-label="Search public courses"
              placeholder="Search published courses..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pr-9 pl-9"
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear public course search"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-[#64748B] hover:text-[#171717]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-4">
            <Select
              aria-label="Filter catalog by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <Select
              aria-label="Sort catalog courses"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CourseSortOption)}
            >
              <option value="newest">Sort: Newest</option>
              <option value="popular">Sort: Popular</option>
              <option value="highest_rated">Sort: Highest Rated</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <SlideOverDrawer
        open={Boolean(selectedCourse)}
        onClose={closeCourseDrawer}
        title={selectedCourse?.title ?? "Course Overview"}
        subtitle={selectedCourse?.category}
        headerBadge={
          selectedCourse ? (
            <Badge variant="brand">
              {selectedCourse.price === 0
                ? "Free"
                : (formatRevenue(
                    selectedCourse.price,
                    selectedCourse.currency
                  ) ?? "—")}
            </Badge>
          ) : undefined
        }
      >
        {selectedCourse && (
          <div className="space-y-4 text-sm">
            {selectedCourse.thumbnail_url && (
              <img
                src={selectedCourse.thumbnail_url}
                alt={selectedCourse.title}
                className="aspect-video w-full rounded-xl border border-[#E2E8F0] object-cover"
              />
            )}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#64748B]">Description</p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#171717]">
                {selectedCourse.description || "No description provided."}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Link
                to="/learn/register"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "w-full"
                )}
              >
                Register as Learner to Enroll
              </Link>
              <Link
                to="/login"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "w-full"
                )}
              >
                Sign In to Account
              </Link>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {isDemoMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-3 text-xs text-[#5B21B6]">
          <div className="flex items-center gap-2">
            <Info className="size-4 shrink-0 text-[#6D28D9]" />
            <span>
              <strong>Sample Demo Catalog:</strong>{" "}
              {statusMessage ??
                `Live catalog (${COURSES_ENDPOINT}) is unavailable or empty. Showing frontend sample demo courses (never stored in PostgreSQL).`}
            </span>
          </div>
          <Badge variant="brand">Demo Data Only</Badge>
        </div>
      )}

      {loadState === "loading" && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
            >
              <div className="aspect-video w-full animate-pulse bg-slate-100" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      )}

      {loadState !== "loading" && visibleCourses.length === 0 && (
        <Card className="border-dashed border-[#CBD5E1] bg-white">
          <CardContent className="flex flex-col items-center justify-center space-y-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
              <BookOpen className="size-5" />
            </div>
            <h2 className="text-base font-bold text-[#171717]">
              {debouncedSearch || categoryFilter !== "all"
                ? "No courses match your filters"
                : "No courses available yet"}
            </h2>
            <p className="max-w-md text-xs text-[#64748B]">
              {debouncedSearch || categoryFilter !== "all"
                ? "Try adjusting your search keywords or selected category."
                : "Published courses created by a Super Admin will appear here automatically."}
            </p>
            {(debouncedSearch || categoryFilter !== "all") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedSearch("");
                  setCategoryFilter("all");
                }}
              >
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {loadState !== "loading" && visibleCourses.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleCourses.map((course) => (
            <PublicCourseCard
              key={course.id}
              course={course}
              onSelectCourse={handleOpenCourse}
            />
          ))}
        </div>
      )}
    </div>
  );
}
