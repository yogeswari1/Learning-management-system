import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Search, ShoppingCart, X } from "lucide-react";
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
  doesCourseMatchDomainSelection,
  findDomainBySlug,
  findSubcategoryBySlug,
  findTopicBySlug,
} from "@/data/domainCategories";
import {
  addDemoCartCourse,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { PUBLIC_MARKETPLACE_CATEGORIES } from "@/data/demoPublicCourses";
import { fetchPublicCourses, type CourseRecord } from "@/lib/courses-api";
import {
  fetchPublicInstructorCourses,
  type InstructorCourseRecord,
} from "@/lib/instructors-api";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type LoadState = "loading" | "ready" | "unavailable";
type CourseSortOption =
  | "newest"
  | "popular"
  | "highest_rated"
  | "price_asc"
  | "price_desc";
type PriceFilter = "all" | "free" | "under_500" | "500_to_699" | "over_699";

function mapInstructorCourseToCatalog(c: InstructorCourseRecord): CourseRecord {
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    category: c.category,
    category_id: null,
    thumbnail_url: c.thumbnail_url || null,
    price: Number(c.price) || 0,
    currency: c.currency || "INR",
    status: c.status,
    created_at: c.created_at,
    updated_at: c.updated_at,
    rating: c.average_rating,
    reviews_count: c.reviews_count,
    instructor_name: c.instructor_name,
    enrollments_count: c.enrollments_count,
  };
}

/** Public course catalog explorer prioritizing live PostgreSQL courses with separate demo catalog preview when unavailable. */
export function ExploreCoursesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const initialCategory = searchParams.get("category") ?? "all";
  const urlDomain = searchParams.get("domain") ?? "";
  const urlSubcategory = searchParams.get("subcategory") ?? "";
  const urlTopic = searchParams.get("topic") ?? "";
  const initialSortParam = searchParams.get("sort");
  const initialSort: CourseSortOption =
    initialSortParam === "popular" ||
    initialSortParam === "highest_rated" ||
    initialSortParam === "price_asc" ||
    initialSortParam === "price_desc"
      ? initialSortParam
      : "newest";

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim());
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [levelFilter, setLevelFilter] = useState("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [sortBy, setSortBy] = useState<CourseSortOption>(initialSort);

  // Synchronize search & category state cleanly whenever URL parameters change (e.g., via header search/DomainCategoryBar)
  const [prevSearchParam, setPrevSearchParam] = useState(initialSearch);
  const [prevCatParam, setPrevCatParam] = useState(initialCategory);
  if (initialSearch !== prevSearchParam) {
    setPrevSearchParam(initialSearch);
    setSearchInput(initialSearch);
    setDebouncedSearch(initialSearch.trim());
  }
  if (initialCategory !== prevCatParam) {
    setPrevCatParam(initialCategory);
    setCategoryFilter(initialCategory);
  }

  const activeDomainObj = useMemo(
    () => findDomainBySlug(urlDomain),
    [urlDomain]
  );
  const activeSubObj = useMemo(
    () => findSubcategoryBySlug(activeDomainObj, urlSubcategory),
    [activeDomainObj, urlSubcategory]
  );
  const activeTopicObj = useMemo(
    () => findTopicBySlug(activeSubObj, urlTopic),
    [activeSubObj, urlTopic]
  );
  const hasHierarchyFilter = Boolean(urlDomain || urlSubcategory || urlTopic);

  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    Promise.allSettled([
      fetchPublicCourses(
        { search: debouncedSearch, page: 1, pageSize: 24 },
        controller.signal
      ),
      fetchPublicInstructorCourses(),
    ]).then(([legacyRes, instructorRes]) => {
      if (controller.signal.aborted) return;

      const legacyCourses =
        legacyRes.status === "fulfilled" ? legacyRes.value.results : [];
      const instructorCourses =
        instructorRes.status === "fulfilled"
          ? instructorRes.value.map(mapInstructorCourseToCatalog)
          : [];

      const seen = new Set<string>();
      const merged: CourseRecord[] = [];
      for (const course of [...instructorCourses, ...legacyCourses]) {
        if (!seen.has(course.id)) {
          seen.add(course.id);
          merged.push(course);
        }
      }

      if (
        legacyRes.status === "fulfilled" ||
        instructorCourses.length > 0
      ) {
        setCourses(merged);
        setLoadState("ready");
      } else {
        setCourses([]);
        setLoadState("unavailable");
      }
    });

    return () => controller.abort();
  }, [debouncedSearch]);

  const {
    courses: demoStoreCourses,
    categories: demoStoreCategories,
    learnerCartIds = [],
  } = useDemoPlatformStore();

  const publishedDemoCourses = useMemo(
    () => demoStoreCourses.filter((c) => c.status === "published"),
    [demoStoreCourses]
  );

  const hasLiveCatalog = loadState === "ready" && courses.length > 0;
  const isDemoMode = loadState !== "loading" && !hasLiveCatalog;

  const catalogCourses = useMemo<PublicCourseCardCourse[]>(
    () =>
      hasLiveCatalog
        ? courses
        : isDemoMode
          ? publishedDemoCourses
          : [],
    [courses, hasLiveCatalog, isDemoMode, publishedDemoCourses]
  );

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(PUBLIC_MARKETPLACE_CATEGORIES);
    demoStoreCategories
      .filter((c) => c.status === "active")
      .forEach((c) => set.add(c.name));
    catalogCourses.forEach((c) => {
      if (c.category && c.category !== "â€”") {
        set.add(c.category);
      }
    });
    return Array.from(set);
  }, [catalogCourses, demoStoreCategories]);

  const visibleCourses = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase();
    const filtered = catalogCourses.filter((course) => {
      if (
        hasHierarchyFilter &&
        !doesCourseMatchDomainSelection(course, {
          domain: urlDomain || undefined,
          subcategory: urlSubcategory || undefined,
          topic: urlTopic || undefined,
        })
      ) {
        return false;
      }
      const matchesCategory =
        categoryFilter === "all" ||
        course.category.trim().toLowerCase() ===
          categoryFilter.trim().toLowerCase();
      if (!matchesCategory) return false;
      if (
        levelFilter !== "all" &&
        (course.level ?? "").toLowerCase() !== levelFilter.toLowerCase()
      ) {
        return false;
      }
      if (priceFilter === "free" && course.price !== 0) return false;
      if (priceFilter === "under_500" && course.price >= 500) return false;
      if (
        priceFilter === "500_to_699" &&
        (course.price < 500 || course.price > 699)
      ) {
        return false;
      }
      if (priceFilter === "over_699" && course.price <= 699) return false;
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
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => {
        const aTime = Date.parse(a.created_at ?? a.updated_at ?? "") || 0;
        const bTime = Date.parse(b.created_at ?? b.updated_at ?? "") || 0;
        return bTime - aTime;
      });
    }
    return sorted;
  }, [
    catalogCourses,
    hasHierarchyFilter,
    urlDomain,
    urlSubcategory,
    urlTopic,
    categoryFilter,
    levelFilter,
    priceFilter,
    debouncedSearch,
    hasLiveCatalog,
    sortBy,
  ]);

  const handleClearHierarchy = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("domain");
    next.delete("subcategory");
    next.delete("topic");
    setSearchParams(next, { replace: true });
  };

  const clearAllFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setCategoryFilter("all");
    setLevelFilter("all");
    setPriceFilter("all");
    const next = new URLSearchParams(searchParams);
    next.delete("search");
    next.delete("category");
    next.delete("domain");
    next.delete("subcategory");
    next.delete("topic");
    setSearchParams(next, { replace: true });
  };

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
            HRX LMS Â· Public Catalog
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

      {hasHierarchyFilter && (
        <div
          aria-label="Active domain filter"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[#171717]">
            <span className="font-semibold text-[#6D28D9]">Domain filter:</span>
            {activeDomainObj ? (
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set("domain", activeDomainObj.slug);
                  next.delete("subcategory");
                  next.delete("topic");
                  setSearchParams(next, { replace: true });
                }}
                className="font-semibold hover:text-[#6D28D9] hover:underline"
              >
                {activeDomainObj.label}
              </button>
            ) : (
              urlDomain && <span className="font-semibold">{urlDomain}</span>
            )}
            {(activeSubObj || urlSubcategory) && (
              <>
                <span className="text-[#64748B]">/</span>
                <button
                  type="button"
                  onClick={() => {
                    if (!activeDomainObj || !activeSubObj) return;
                    const next = new URLSearchParams(searchParams);
                    next.set("domain", activeDomainObj.slug);
                    next.set("subcategory", activeSubObj.slug);
                    next.delete("topic");
                    setSearchParams(next, { replace: true });
                  }}
                  className="font-semibold hover:text-[#6D28D9] hover:underline"
                >
                  {activeSubObj?.label ?? urlSubcategory}
                </button>
              </>
            )}
            {(activeTopicObj || urlTopic) && (
              <>
                <span className="text-[#64748B]">/</span>
                <Badge variant="brand">
                  {activeTopicObj?.label ?? urlTopic}
                </Badge>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleClearHierarchy}
            className="inline-flex items-center gap-1 font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
          >
            <X className="size-3.5" />
            <span>Clear domain filter</span>
          </button>
        </div>
      )}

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

          <div className="md:col-span-3">
            <Select
              aria-label="Filter catalog by category"
              value={categoryFilter}
              onChange={(e) => {
                const nextCat = e.target.value;
                setCategoryFilter(nextCat);
                const next = new URLSearchParams(searchParams);
                next.delete("domain");
                next.delete("subcategory");
                next.delete("topic");
                if (nextCat === "all") {
                  next.delete("category");
                } else {
                  next.set("category", nextCat);
                }
                setSearchParams(next, { replace: true });
              }}
            >
              <option value="all">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter catalog by level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter catalog by price"
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as PriceFilter)}
            >
              <option value="all">All Prices</option>
              <option value="free">Free</option>
              <option value="under_500">Below 500</option>
              <option value="500_to_699">500 - 699</option>
              <option value="over_699">700 and above</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <span className="font-semibold text-[#171717]">
            {visibleCourses.length}{" "}
            {visibleCourses.length === 1 ? "course" : "courses"}
          </span>
          {isDemoMode && <Badge variant="brand">Sample Demo Catalog</Badge>}
        </div>

        <div className="w-48">
          <Select
            aria-label="Sort catalog courses"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as CourseSortOption)}
          >
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Popular</option>
            <option value="highest_rated">Sort: Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </Select>
        </div>
      </div>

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
                  ) ?? "â€”")}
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
            <div className="flex flex-wrap items-center gap-2">
              {selectedCourse.level && (
                <Badge variant="outline">{selectedCourse.level}</Badge>
              )}
              {selectedCourse.duration_label && (
                <Badge variant="outline">{selectedCourse.duration_label}</Badge>
              )}
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#64748B]">Description</p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#171717]">
                {selectedCourse.description || "No description provided."}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              {learnerCartIds.includes(selectedCourse.id) ? (
                <Link
                  to="/learn/cart"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "w-full"
                  )}
                >
                  <Check className="size-4" />
                  <span>In Cart â€” Sign In to Checkout</span>
                </Link>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  onClick={() => addDemoCartCourse(selectedCourse.id)}
                >
                  <ShoppingCart className="size-4" />
                  <span>Add to Cart</span>
                </Button>
              )}
              <Link
                to="/learn/register"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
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
              {debouncedSearch ||
              hasHierarchyFilter ||
              categoryFilter !== "all" ||
              levelFilter !== "all" ||
              priceFilter !== "all"
                ? "No courses match your filters"
                : "No courses available yet"}
            </h2>
            <p className="max-w-md text-xs text-[#64748B]">
              {debouncedSearch ||
              hasHierarchyFilter ||
              categoryFilter !== "all" ||
              levelFilter !== "all" ||
              priceFilter !== "all"
                ? "Try adjusting your search keywords, domain/category, level, or price filters."
                : "Published courses created by a Super Admin will appear here automatically."}
            </p>
            {(debouncedSearch ||
              hasHierarchyFilter ||
              categoryFilter !== "all" ||
              levelFilter !== "all" ||
              priceFilter !== "all") && (
              <Button variant="outline" size="sm" onClick={clearAllFilters}>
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
              isInCart={learnerCartIds.includes(course.id)}
              onAddToCart={(c) => addDemoCartCourse(c.id)}
              onSelectCourse={handleOpenCourse}
            />
          ))}
        </div>
      )}
    </div>
  );
}




