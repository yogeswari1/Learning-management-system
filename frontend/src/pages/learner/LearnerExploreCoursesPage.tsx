import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Heart,
  Search,
  Star,
  X,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import {
  DEMO_PUBLIC_COURSES,
  PUBLIC_MARKETPLACE_CATEGORIES,
  type CourseLevel,
  type DemoPublicCourse,
} from "@/data/demoPublicCourses";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type PriceFilter = "all" | "free" | "under_100" | "100_to_150" | "over_150";
type SortOption = "newest" | "popular" | "highest_rated" | "price_asc" | "price_desc";

export function LearnerExploreCoursesPage() {
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("search") ?? "";
  return <LearnerExploreCoursesInner key={urlQuery} initialQuery={urlQuery} />;
}

function LearnerExploreCoursesInner({
  initialQuery,
}: {
  initialQuery: string;
}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const { enrollments, wishlistIds, enrollCourse, toggleWishlist } =
    useLearnerDemo();

  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState<"all" | CourseLevel>("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [selectedCourse, setSelectedCourse] =
    useState<DemoPublicCourse | null>(null);

  const enrolledIds = useMemo(
    () => new Set(enrollments.map((e) => e.courseId)),
    [enrollments]
  );

  const filteredCourses = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = DEMO_PUBLIC_COURSES.filter((course) => {
      if (
        categoryFilter !== "all" &&
        course.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (levelFilter !== "all" && course.level !== levelFilter) {
        return false;
      }
      if (priceFilter === "free" && course.price !== 0) return false;
      if (priceFilter === "under_100" && course.price >= 100) return false;
      if (
        priceFilter === "100_to_150" &&
        (course.price < 100 || course.price > 150)
      ) {
        return false;
      }
      if (priceFilter === "over_150" && course.price <= 150) return false;

      if (needle) {
        return (
          course.title.toLowerCase().includes(needle) ||
          course.description.toLowerCase().includes(needle) ||
          course.category.toLowerCase().includes(needle)
        );
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "highest_rated") {
      sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    } else if (sortBy === "popular") {
      sorted.sort(
        (a, b) => (b.enrollments_count ?? 0) - (a.enrollments_count ?? 0)
      );
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort(
        (a, b) =>
          (Date.parse(b.created_at ?? "") || 0) -
          (Date.parse(a.created_at ?? "") || 0)
      );
    }
    return sorted;
  }, [search, categoryFilter, levelFilter, priceFilter, sortBy]);

  const handleReset = () => {
    setSearch("");
    setCategoryFilter("all");
    setLevelFilter("all");
    setPriceFilter("all");
    setSortBy("newest");
    if (searchParams.has("search")) {
      const next = new URLSearchParams(searchParams);
      next.delete("search");
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Catalog"
        title="Explore Courses"
        description="Discover enterprise tracks across 12 specializations, save courses to your wishlist, or enroll in Demo Mode."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SampleDataBadge />
            <Link
              to="/learn/my-learning"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              My Learning ({enrollments.length})
            </Link>
          </div>
        }
      />

      <SlideOverDrawer
        open={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title ?? "Course Details"}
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
            <img
              src={selectedCourse.thumbnail_url ?? ""}
              alt={selectedCourse.title}
              className="aspect-video w-full rounded-xl border border-[#E2E8F0] object-cover"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{selectedCourse.level}</Badge>
              <Badge variant="outline">{selectedCourse.duration_label}</Badge>
              {typeof selectedCourse.rating === "number" && (
                <Badge variant="outline">
                  {selectedCourse.rating.toFixed(1)} ({selectedCourse.reviews_count} demo reviews)
                </Badge>
              )}
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#64748B]">
                Course Overview
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#171717]">
                {selectedCourse.description}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              {enrolledIds.has(selectedCourse.id) ? (
                <Link
                  to="/learn/my-learning"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "w-full"
                  )}
                >
                  Open in My Learning
                </Link>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  onClick={() => enrollCourse(selectedCourse.id)}
                >
                  Enroll Now (Demo)
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => toggleWishlist(selectedCourse.id)}
              >
                <Heart
                  className={cn(
                    "size-4",
                    wishlistIds.includes(selectedCourse.id)
                      ? "fill-[#6D28D9] text-[#6D28D9]"
                      : ""
                  )}
                />
                <span>
                  {wishlistIds.includes(selectedCourse.id)
                    ? "Saved in Wishlist"
                    : "Add to Wishlist"}
                </span>
              </Button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Filters Toolbar */}
      <Card className="border-[#E2E8F0] bg-white py-0">
        <CardContent className="grid gap-3 p-4 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              type="search"
              aria-label="Search learner explore courses"
              placeholder="Search course title, topic, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 pl-9"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#171717]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {PUBLIC_MARKETPLACE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by level"
              value={levelFilter}
              onChange={(e) =>
                setLevelFilter(e.target.value as "all" | CourseLevel)
              }
            >
              <option value="all">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Filter by price"
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as PriceFilter)}
            >
              <option value="all">All Prices</option>
              <option value="free">Free</option>
              <option value="under_100">Under $100</option>
              <option value="100_to_150">$100 – $150</option>
              <option value="over_150">Over $150</option>
            </Select>
          </div>

          <div className="md:col-span-2">
            <Select
              aria-label="Sort catalog"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="newest">Sort: Newest</option>
              <option value="popular">Sort: Popular</option>
              <option value="highest_rated">Sort: Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {filteredCourses.length === 0 ? (
        <Card className="border-dashed border-[#CBD5E1] bg-white">
          <CardContent className="flex flex-col items-center justify-center space-y-3 py-12 text-center">
            <p className="text-sm font-bold text-[#171717]">
              No courses match your active filters
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              Reset All Filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredCourses.map((course) => {
            const isEnrolled = enrolledIds.has(course.id);
            const isSaved = wishlistIds.includes(course.id);
            return (
              <Card
                key={course.id}
                className="group flex h-full flex-col overflow-hidden border-[#E2E8F0] bg-white py-0 transition-all hover:-translate-y-0.5 hover:border-[#DDD6FE] hover:shadow-md"
              >
                <div className="relative aspect-video w-full overflow-hidden border-b border-[#E2E8F0]">
                  <img
                    src={course.thumbnail_url ?? ""}
                    alt={course.title}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <button
                    type="button"
                    aria-label={
                      isSaved
                        ? `Remove ${course.title} from wishlist`
                        : `Add ${course.title} to wishlist`
                    }
                    onClick={() => toggleWishlist(course.id)}
                    className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white/95 text-[#64748B] shadow-xs transition-colors hover:text-[#6D28D9]"
                  >
                    <Heart
                      className={cn(
                        "size-4",
                        isSaved ? "fill-[#6D28D9] text-[#6D28D9]" : ""
                      )}
                    />
                  </button>
                </div>

                <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="brand">{course.category}</Badge>
                      <Badge variant="outline">{course.level}</Badge>
                    </div>
                    <h3 className="line-clamp-2 text-base font-bold text-[#171717]">
                      {course.title}
                    </h3>
                    <p className="line-clamp-2 text-xs text-[#64748B]">
                      {course.description}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#64748B]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3.5 text-[#6D28D9]" />
                        {course.duration_label}
                      </span>
                      {typeof course.rating === "number" && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#171717] tabular-nums">
                          <Star className="size-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {course.rating.toFixed(1)}
                          <span className="font-normal text-[#64748B]">
                            ({course.reviews_count} demo)
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-[#E2E8F0] pt-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-extrabold text-[#171717] tabular-nums">
                        {course.price === 0
                          ? "Free"
                          : (formatRevenue(course.price, course.currency) ??
                            "—")}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setSelectedCourse(course)}
                      >
                        View Course Details
                      </Button>
                    </div>
                    {isEnrolled ? (
                      <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-[#16A34A]">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="size-3.5" />
                          Enrolled
                        </span>
                        <Link
                          to="/learn/my-learning"
                          className="underline hover:text-[#15803D]"
                        >
                          Open Course
                        </Link>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        size="xs"
                        className="w-full"
                        onClick={() => enrollCourse(course.id)}
                      >
                        Enroll Now
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
