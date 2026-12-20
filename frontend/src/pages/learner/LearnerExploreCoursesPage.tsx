import { useEffect, useMemo, useState } from "react";
import { Heart, Search, ShoppingCart, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { CourseCard } from "@/components/shared/CourseCard";
import { CourseCarousel } from "@/components/shared/CourseCarousel";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import {
  doesCourseMatchDomainSelection,
  findDomainBySlug,
  findSubcategoryBySlug,
  findTopicBySlug,
} from "@/data/domainCategories";
import {
  useDemoPlatformStore,
  type DemoUnifiedCourse,
} from "@/data/demoPlatformStore";
import {
  PUBLIC_MARKETPLACE_CATEGORIES,
  type CourseLevel,
} from "@/data/demoPublicCourses";
import { formatRevenue } from "@/lib/formatters";
import {
  fetchPublicInstructorCourses,
  type InstructorCourseRecord,
} from "@/lib/instructors-api";
import { cn } from "@/lib/utils";

type PriceFilter = "all" | "free" | "under_100" | "100_to_150" | "over_150";
type SortOption =
  | "newest"
  | "popular"
  | "highest_rated"
  | "price_asc"
  | "price_desc";

export function LearnerExploreCoursesPage() {
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("search") ?? "";
  const urlCategory = searchParams.get("category") ?? "all";
  const urlDomain = searchParams.get("domain") ?? "";
  const urlSubcategory = searchParams.get("subcategory") ?? "";
  const urlTopic = searchParams.get("topic") ?? "";
  const rawSort = searchParams.get("sort");
  const urlSort: SortOption =
    rawSort === "popular" ||
    rawSort === "highest_rated" ||
    rawSort === "price_asc" ||
    rawSort === "price_desc"
      ? rawSort
      : "newest";

  return (
    <LearnerExploreCoursesInner
      key={`${urlQuery}::${urlCategory}::${urlSort}`}
      initialQuery={urlQuery}
      initialCategory={urlCategory}
      initialSort={urlSort}
      urlDomain={urlDomain}
      urlSubcategory={urlSubcategory}
      urlTopic={urlTopic}
    />
  );
}

function LearnerExploreCoursesInner({
  initialQuery,
  initialCategory,
  initialSort,
  urlDomain,
  urlSubcategory,
  urlTopic,
}: {
  initialQuery: string;
  initialCategory: string;
  initialSort: SortOption;
  urlDomain: string;
  urlSubcategory: string;
  urlTopic: string;
}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    enrollments,
    wishlistIds,
    cartIds,
    enrollCourse,
    addToCart,
    toggleWishlist,
  } = useLearnerDemo();

  const { courses: demoStoreCourses, categories: demoStoreCategories } =
    useDemoPlatformStore();
  const [liveInstructorCourses, setLiveInstructorCourses] = useState<
    DemoUnifiedCourse[]
  >([]);

  useEffect(() => {
    let active = true;
    fetchPublicInstructorCourses().then((items: InstructorCourseRecord[]) => {
      if (!active || items.length === 0) return;
      const mapped: DemoUnifiedCourse[] = items.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description,
        category: c.category,
        category_id: null,
        thumbnail_url: c.thumbnail_url || null,
        price: Number(c.price) || 0,
        currency: c.currency || "USD",
        status: "published",
        created_at: c.created_at,
        updated_at: c.updated_at,
        level: c.level,
        durationLabel: c.duration_label || "Self-paced",
        instructor: c.instructor_name,
        instructor_name: c.instructor_name,
        rating: c.average_rating ?? 0,
        reviews_count: c.reviews_count,
        enrollments_count: c.enrollments_count,
        is_trending: false,
        is_demo: true,
        modulesCount: c.sections?.length ?? 0,
      }));
      setLiveInstructorCourses(mapped);
    });
    return () => {
      active = false;
    };
  }, []);

  const publishedCourses = useMemo(() => {
    const demoPublished = demoStoreCourses.filter((c) => c.status === "published");
    const seen = new Set(liveInstructorCourses.map((c) => c.id));
    return [
      ...liveInstructorCourses,
      ...demoPublished.filter((c) => !seen.has(c.id)),
    ];
  }, [demoStoreCourses, liveInstructorCourses]);

  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [levelFilter, setLevelFilter] = useState<"all" | CourseLevel>("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [selectedCourse, setSelectedCourse] =
    useState<DemoUnifiedCourse | null>(null);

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

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(PUBLIC_MARKETPLACE_CATEGORIES);
    demoStoreCategories
      .filter((c) => c.status === "active")
      .forEach((c) => set.add(c.name));
    publishedCourses.forEach((c) => {
      if (c.category && c.category !== "—") set.add(c.category);
    });
    return Array.from(set);
  }, [demoStoreCategories, publishedCourses]);

  const enrolledIds = useMemo(
    () => new Set(enrollments.map((e) => e.courseId)),
    [enrollments]
  );

  const hasActiveFilter =
    Boolean(search.trim()) ||
    categoryFilter !== "all" ||
    hasHierarchyFilter ||
    levelFilter !== "all" ||
    priceFilter !== "all";

  const trendingCourses = useMemo(
    () => publishedCourses.filter((c) => c.is_trending).slice(0, 8),
    [publishedCourses]
  );
  const topRankedCourses = useMemo(
    () =>
      [...publishedCourses]
        .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        .slice(0, 8),
    [publishedCourses]
  );
  const recommendedCourses = useMemo(
    () => publishedCourses.filter((c) => !enrolledIds.has(c.id)).slice(0, 8),
    [enrolledIds, publishedCourses]
  );

  const filteredCourses = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = publishedCourses.filter((course) => {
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
  }, [
    publishedCourses,
    hasHierarchyFilter,
    urlDomain,
    urlSubcategory,
    urlTopic,
    search,
    categoryFilter,
    levelFilter,
    priceFilter,
    sortBy,
  ]);

  const handleSelectFlatCategory = (nextCat: string) => {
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
  };

  const handleClearDomainHierarchy = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("domain");
    next.delete("subcategory");
    next.delete("topic");
    setSearchParams(next, { replace: true });
  };

  const handleReset = () => {
    setSearch("");
    setCategoryFilter("all");
    setLevelFilter("all");
    setPriceFilter("all");
    setSortBy("newest");
    if (
      searchParams.has("search") ||
      searchParams.has("category") ||
      searchParams.has("domain") ||
      searchParams.has("subcategory") ||
      searchParams.has("topic") ||
      searchParams.has("sort")
    ) {
      const next = new URLSearchParams(searchParams);
      next.delete("search");
      next.delete("category");
      next.delete("domain");
      next.delete("subcategory");
      next.delete("topic");
      next.delete("sort");
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Catalog"
        title="Explore Courses"
        description="Browse career-ready specializations, save courses to your wishlist, or enroll instantly."
        actions={
          <Link
            to="/learn/my-learning"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            My Learning ({enrollments.length})
          </Link>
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
            <CourseThumbnail
              src={selectedCourse.thumbnail_url}
              alt={selectedCourse.title}
              className="aspect-video w-full rounded-xl border border-[#E2E8F0]"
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
                  to={`/learn/courses/${encodeURIComponent(selectedCourse.id)}/play`}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "w-full"
                  )}
                >
                  Open Course Player
                </Link>
              ) : (
                <>
                  {cartIds.includes(selectedCourse.id) ? (
                    <Link
                      to="/learn/cart"
                      className={cn(
                        buttonVariants({ variant: "default", size: "sm" }),
                        "w-full"
                      )}
                    >
                      <ShoppingCart className="size-4" />
                      <span>Go to Cart</span>
                    </Link>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={() => addToCart(selectedCourse.id)}
                    >
                      <ShoppingCart className="size-4" />
                      <span>Add to Cart</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={() => enrollCourse(selectedCourse.id)}
                  >
                    Enroll Now (Demo)
                  </Button>
                </>
              )}
              <Link
                to={`/learn/courses/${encodeURIComponent(selectedCourse.id)}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "w-full"
                )}
              >
                Open Full Syllabus Page
              </Link>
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

      {/* Active Domain Hierarchy Bar when filtered via Domain Navigation */}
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
            onClick={handleClearDomainHierarchy}
            className="inline-flex items-center gap-1 font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
          >
            <X className="size-3.5" />
            <span>Clear domain filter</span>
          </button>
        </div>
      )}

      {/* Compact Category Pills + Filter Bar */}
      <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4">
        <div
          role="group"
          aria-label="Category filter pills"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => handleSelectFlatCategory("all")}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
              categoryFilter === "all" && !hasHierarchyFilter
                ? "bg-[#6D28D9] text-white"
                : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
            )}
          >
            All Categories
          </button>
          {categoryOptions.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectFlatCategory(cat)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                categoryFilter === cat && !hasHierarchyFilter
                  ? "bg-[#6D28D9] font-semibold text-white"
                  : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-12">
          <div className="relative col-span-2 md:col-span-6">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              type="search"
              aria-label="Search learner explore courses"
              placeholder="Search course title, topic, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pr-8 pl-9 text-xs sm:text-sm"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear course search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#171717]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="col-span-1 md:col-span-2">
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

          <div className="col-span-1 md:col-span-2">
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

          <div className="col-span-2 md:col-span-2">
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
        </div>
      </div>

      {/* Discovery Carousels (Trending, Top-Ranked, Recommended) */}
      {!hasActiveFilter && (
        <div className="space-y-6">
          {trendingCourses.length > 0 && (
            <CourseCarousel
              title="Trending Courses"
              subtitle="High-momentum technical courses gaining team enrollments."
              ariaLabel="Trending Courses"
            >
              {trendingCourses.map((course) => {
                const isEnrolled = enrolledIds.has(course.id);
                return (
                  <CourseCard
                    key={course.id}
                    variant="catalog"
                    course={course}
                    badgeText="Trending"
                    to={`/learn/courses/${encodeURIComponent(course.id)}`}
                    isEnrolled={isEnrolled}
                    isWishlisted={wishlistIds.includes(course.id)}
                    isInCart={cartIds.includes(course.id)}
                    onAddToCart={addToCart}
                    onToggleWishlist={toggleWishlist}
                  />
                );
              })}
            </CourseCarousel>
          )}

          {topRankedCourses.length > 0 && (
            <CourseCarousel
              title="Top-Ranked Courses"
              subtitle="Highest-rated engineering and cloud tracks across the catalog."
              ariaLabel="Top-Ranked Courses"
            >
              {topRankedCourses.map((course, idx) => {
                const isEnrolled = enrolledIds.has(course.id);
                return (
                  <CourseCard
                    key={course.id}
                    variant="catalog"
                    course={course}
                    rankIndex={idx + 1}
                    to={`/learn/courses/${encodeURIComponent(course.id)}`}
                    isEnrolled={isEnrolled}
                    isWishlisted={wishlistIds.includes(course.id)}
                    isInCart={cartIds.includes(course.id)}
                    onAddToCart={addToCart}
                    onToggleWishlist={toggleWishlist}
                  />
                );
              })}
            </CourseCarousel>
          )}

          {recommendedCourses.length > 0 && (
            <CourseCarousel
              title="Recommended for You"
              subtitle="Next skill tracks to expand your active engineering portfolio."
              ariaLabel="Recommended Courses"
            >
              {recommendedCourses.map((course) => (
                <CourseCard
                  key={course.id}
                  variant="catalog"
                  course={course}
                  to={`/learn/courses/${encodeURIComponent(course.id)}`}
                  isWishlisted={wishlistIds.includes(course.id)}
                  isInCart={cartIds.includes(course.id)}
                  onAddToCart={addToCart}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </CourseCarousel>
          )}
        </div>
      )}

      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No courses match your active filters"
          description="Clear your search query or adjust category, level, or price filters."
          action={
            <Button type="button" variant="outline" size="sm" onClick={handleReset}>
              Reset All Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCourses.map((course) => {
            const isEnrolled = enrolledIds.has(course.id);
            const isSaved = wishlistIds.includes(course.id);
            return (
              <CourseCard
                key={course.id}
                variant="catalog"
                course={course}
                to={
                  isEnrolled
                    ? `/learn/courses/${encodeURIComponent(course.id)}/play`
                    : `/learn/courses/${encodeURIComponent(course.id)}`
                }
                isEnrolled={isEnrolled}
                isWishlisted={isSaved}
                isInCart={cartIds.includes(course.id)}
                onAddToCart={addToCart}
                onToggleWishlist={toggleWishlist}
                ctaLabel={isEnrolled ? "Open Course" : "Enroll Now"}
                onPrimaryAction={
                  isEnrolled ? undefined : () => enrollCourse(course.id)
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
