<<<<<<< HEAD
import { useEffect, useMemo, useState } from "react";
import { Heart, Search, ShoppingCart, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
=======
>>>>>>> 15c8cc2 (Implement manual payment and checkout integration)

import { useEffect, useMemo, useState } from "react";
import { Heart, Search, X } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  CourseCard,
  type UnifiedCourseCardData,
} from "@/components/shared/CourseCard";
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
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  PUBLIC_MARKETPLACE_CATEGORIES,
  type CourseLevel,
} from "@/data/demoPublicCourses";
import {
  createEnrollment,
  fetchEnrollments,
} from "@/lib/enrollments-api";
import { fetchPublicCourses } from "@/lib/courses-api";
import { formatRevenue } from "@/lib/formatters";
import {
  fetchPublicInstructorCourses,
  type InstructorCourseRecord,
} from "@/lib/instructors-api";
import { cn } from "@/lib/utils";
import {
  getBackendCourseId,
  getDemoCourseId,
} from "@/data/demoCourseBackendMap";

type PriceFilter =
  | "all"
  | "free"
  | "under_500"
  | "500_to_700"
  | "over_700";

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
  const navigate = useNavigate();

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
<<<<<<< HEAD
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
=======

  const [backendCourses, setBackendCourses] = useState<
    UnifiedCourseCardData[]
  >([]);

  const [backendEnrolledIds, setBackendEnrolledIds] = useState<string[]>([]);
  const [backendLoading, setBackendLoading] = useState(true);
  const [backendError, setBackendError] = useState("");
  const [enrollingCourseId, setEnrollingCourseId] = useState<string | null>(
    null
  );
>>>>>>> 15c8cc2 (Implement manual payment and checkout integration)

  // Load published backend courses and learner enrollments.
  useEffect(() => {
    let active = true;

    async function loadBackendData() {
      setBackendLoading(true);
      setBackendError("");

      const [coursesResult, enrollmentsResult] = await Promise.allSettled([
        fetchPublicCourses(),
        fetchEnrollments({ pageSize: 100 }),
      ]);

      if (!active) return;

      if (coursesResult.status === "fulfilled") {
        const realCourses = coursesResult.value.results
          .filter((course) => course.status === "published")
          .map(
            (course): UnifiedCourseCardData => ({
              ...course,
              category: course.category || "Uncategorized",
              description: course.description || "",
              price: Number(course.price ?? 0),
              currency: course.currency || "INR",
            })
          );

        setBackendCourses(realCourses);
      } else {
        setBackendError(
          coursesResult.reason instanceof Error
            ? coursesResult.reason.message
            : "Unable to load published courses from the server."
        );
      }

      if (enrollmentsResult.status === "fulfilled") {
        const realEnrollmentIds = enrollmentsResult.value.results
          .filter(
            (enrollment) =>
              enrollment.status === "active" ||
              enrollment.status === "completed"
          )
          .map((enrollment) => enrollment.course_id);

        setBackendEnrolledIds(
          realEnrollmentIds.map(
            (backendId) => getDemoCourseId(backendId) ?? backendId
          )
        );
      } else {
        setBackendError((previous) =>
          previous
            ? `${previous} Unable to load your backend enrollments.`
            : "Unable to load your existing enrollments."
        );
      }

      setBackendLoading(false);
    }

    void loadBackendData();

    return () => {
      active = false;
    };
  }, []);

  // Combine demo courses with backend courses.
  // Imported demo courses use their mapped backend UUID for payment/enrollment.
  const publishedCourses = useMemo<UnifiedCourseCardData[]>(() => {
    const backendById = new Map(
      backendCourses.map((course) => [course.id, course])
    );

    const demoCourses = demoStoreCourses
      .filter((course) => course.status === "published")
      .map((course) => {
        const backendId = getBackendCourseId(course.id);
        const backendCourse = backendId
          ? backendById.get(backendId)
          : undefined;

        const level = course.level ?? "Beginner";

        const fallbackPrice =
          level === "Advanced"
            ? 899
            : level === "Intermediate"
              ? 699
              : 499;

        return {
          ...course,
          price: Number(backendCourse?.price ?? fallbackPrice),
          currency: backendCourse?.currency ?? "INR",
          category: backendCourse?.category || course.category,
          description:
            backendCourse?.description || course.description || "",
        };
      });

    // Do not show imported sample courses twice.
    const additionalBackendCourses = backendCourses.filter(
      (course) => !getDemoCourseId(course.id)
    );

    return [...demoCourses, ...additionalBackendCourses];
  }, [demoStoreCourses, backendCourses]);

  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [levelFilter, setLevelFilter] = useState<"all" | CourseLevel>("all");
  const [priceFilter, setPriceFilter] = useState<PriceFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);

  const [selectedCourse, setSelectedCourse] =
    useState<UnifiedCourseCardData | null>(null);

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

  const hasHierarchyFilter = Boolean(
    urlDomain || urlSubcategory || urlTopic
  );

  const categoryOptions = useMemo(() => {
    const categories = new Set<string>(PUBLIC_MARKETPLACE_CATEGORIES);

    demoStoreCategories
      .filter((category) => category.status === "active")
      .forEach((category) => categories.add(category.name));

    publishedCourses.forEach((course) => {
      if (course.category && course.category !== "—") {
        categories.add(course.category);
      }
    });

    return Array.from(categories);
  }, [demoStoreCategories, publishedCourses]);

  const enrolledIds = useMemo(
    () =>
      new Set([
        ...enrollments.map((enrollment) => enrollment.courseId),
        ...backendEnrolledIds,
      ]),
    [enrollments, backendEnrolledIds]
  );

  const hasActiveFilter =
    Boolean(search.trim()) ||
    categoryFilter !== "all" ||
    hasHierarchyFilter ||
    levelFilter !== "all" ||
    priceFilter !== "all";

  const trendingCourses = useMemo(
    () => publishedCourses.filter((course) => course.is_trending).slice(0, 8),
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
    () =>
      publishedCourses
        .filter((course) => !enrolledIds.has(course.id))
        .slice(0, 8),
    [enrolledIds, publishedCourses]
  );

  const filteredCourses = useMemo(() => {
    const needle = search.trim().toLowerCase();

    const list = publishedCourses.filter((course) => {
      if (
        hasHierarchyFilter &&
        !doesCourseMatchDomainSelection(
          {
            title: course.title,
            description: course.description ?? "",
            category: course.category,
          },
          {
            domain: urlDomain || undefined,
            subcategory: urlSubcategory || undefined,
            topic: urlTopic || undefined,
          }
        )
      ) {
        return false;
      }

      if (
        categoryFilter !== "all" &&
        course.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }

      if (
        levelFilter !== "all" &&
        course.level &&
        course.level !== levelFilter
      ) {
        return false;
      }

      const price = Number(course.price ?? 0);

      if (priceFilter === "free" && price !== 0) return false;

      if (priceFilter === "under_500" && (price <= 0 || price >= 500)) {
        return false;
      }

      if (
        priceFilter === "500_to_700" &&
        (price < 500 || price > 700)
      ) {
        return false;
      }

      if (priceFilter === "over_700" && price <= 700) {
        return false;
      }

      if (needle) {
        return (
          course.title.toLowerCase().includes(needle) ||
          (course.description ?? "").toLowerCase().includes(needle) ||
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
        (a, b) =>
          (b.enrollments_count ?? 0) - (a.enrollments_count ?? 0)
      );
    } else if (sortBy === "price_asc") {
      sorted.sort(
        (a, b) => Number(a.price ?? 0) - Number(b.price ?? 0)
      );
    } else if (sortBy === "price_desc") {
      sorted.sort(
        (a, b) => Number(b.price ?? 0) - Number(a.price ?? 0)
      );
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

  // Handle demo courses and real backend courses.
  const handleCourseAction = async (course: UnifiedCourseCardData) => {
    if (enrolledIds.has(course.id)) {
      navigate(
        `/learn/courses/${encodeURIComponent(course.id)}/play`
      );
      return;
    }

    const isDemoCourse = demoStoreCourses.some(
      (demoCourse) => demoCourse.id === course.id
    );

    const mappedBackendId = getBackendCourseId(course.id);

    // All paid courses must go through manual payment checkout.
    if (Number(course.price ?? 0) > 0) {
      if (isDemoCourse && !mappedBackendId) {
        setBackendError(
          "This sample course is not connected to a backend course yet. Please contact the administrator."
        );
        return;
      }

      const checkoutCourseId = mappedBackendId ?? course.id;

      navigate(
        `/learn/checkout/${encodeURIComponent(checkoutCourseId)}`
      );
      return;
    }

    // Unmapped demo courses retain their local demo enrollment behavior.
    if (isDemoCourse && !mappedBackendId) {
      enrollCourse(course.id);
      return;
    }

    // Mapped sample courses and normal backend courses use real enrollment.
    const backendCourseId = mappedBackendId ?? course.id;

    try {
      setEnrollingCourseId(course.id);
      setBackendError("");

      await createEnrollment({
        course_id: backendCourseId,
      });

      setBackendEnrolledIds((previous) =>
        previous.includes(course.id)
          ? previous
          : [...previous, course.id]
      );

      navigate(
        `/learn/courses/${encodeURIComponent(course.id)}/play`
      );
    } catch (error) {
      setBackendError(
        error instanceof Error
          ? error.message
          : "Unable to enroll in this course."
      );
    } finally {
      setEnrollingCourseId(null);
    }
  };

  const handleSelectFlatCategory = (nextCategory: string) => {
    setCategoryFilter(nextCategory);

    const next = new URLSearchParams(searchParams);

    next.delete("domain");
    next.delete("subcategory");
    next.delete("topic");

    if (nextCategory === "all") {
      next.delete("category");
    } else {
      next.set("category", nextCategory);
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

  const isCoursePaid = (course: UnifiedCourseCardData) =>
    Number(course.price ?? 0) > 0;

  const canCheckoutCourse = (course: UnifiedCourseCardData) => {
    const isDemoCourse = demoStoreCourses.some(
      (item) => item.id === course.id
    );

    return (
      !isDemoCourse ||
      Boolean(getBackendCourseId(course.id))
    );
  };

  const getCourseActionLabel = (course: UnifiedCourseCardData) => {
  if (enrolledIds.has(course.id)) {
    return "Open Course";
  }

  return "Enroll Now";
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
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" })
            )}
          >
            My Learning ({enrolledIds.size})
          </Link>
        }
      />

      {backendLoading && (
        <div className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-3 text-sm text-[#64748B]">
          Loading published courses from the server...
        </div>
      )}

      {backendError && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {backendError}
        </div>
      )}

      <SlideOverDrawer
        open={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title ?? "Course Details"}
        subtitle={selectedCourse?.category}
        headerBadge={
          selectedCourse ? (
            <Badge variant="brand">
              {Number(selectedCourse.price ?? 0) === 0
                ? "Free"
                : formatRevenue(
                    Number(selectedCourse.price ?? 0),
                    selectedCourse.currency
                  ) ?? "—"}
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
              <Badge variant="outline">
                {selectedCourse.level ?? "All Levels"}
              </Badge>

              <Badge variant="outline">
                {selectedCourse.duration_label ??
                  (selectedCourse.duration_minutes
                    ? `${selectedCourse.duration_minutes} min`
                    : "Self-paced")}
              </Badge>

              {typeof selectedCourse.rating === "number" && (
                <Badge variant="outline">
                  {selectedCourse.rating.toFixed(1)} (
                  {selectedCourse.reviews_count ?? 0} reviews)
                </Badge>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#64748B]">
                Course Overview
              </p>

              <p className="mt-1.5 text-sm leading-relaxed text-[#171717]">
                {selectedCourse.description ||
                  "Course description coming soon."}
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
<<<<<<< HEAD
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
=======
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={
                    enrollingCourseId === selectedCourse.id ||
                    (isCoursePaid(selectedCourse) &&
                      !canCheckoutCourse(selectedCourse))
                  }
                  onClick={() => void handleCourseAction(selectedCourse)}
                >
                  {enrollingCourseId === selectedCourse.id
                    ? "Enrolling..."
                    : getCourseActionLabel(selectedCourse)}
                </Button>
>>>>>>> 15c8cc2 (Implement manual payment and checkout integration)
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

      {/* Active Domain Hierarchy Bar */}
      {hasHierarchyFilter && (
        <div
          aria-label="Active domain filter"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-4 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-1.5 text-[#171717]">
            <span className="font-semibold text-[#6D28D9]">
              Domain filter:
            </span>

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
              urlDomain && (
                <span className="font-semibold">{urlDomain}</span>
              )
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

<<<<<<< HEAD
      {/* Compact Category Pills + Filter Bar */}
=======
      {/* Category Pills and Filter Bar */}
>>>>>>> 15c8cc2 (Implement manual payment and checkout integration)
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

          {categoryOptions.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => handleSelectFlatCategory(category)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                categoryFilter === category && !hasHierarchyFilter
                  ? "bg-[#6D28D9] font-semibold text-white"
                  : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              )}
            >
              {category}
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
              onChange={(event) => setSearch(event.target.value)}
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
              onChange={(event) =>
                setLevelFilter(
                  event.target.value as "all" | CourseLevel
                )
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
              onChange={(event) =>
                setPriceFilter(event.target.value as PriceFilter)
              }
            >
              <option value="all">All Prices</option>
              <option value="free">Free</option>
              <option value="under_500">Under ₹500</option>
              <option value="500_to_700">₹500 – ₹700</option>
              <option value="over_700">Above ₹700</option>
            </Select>
          </div>

          <div className="col-span-2 md:col-span-2">
            <Select
              aria-label="Sort catalog"
              value={sortBy}
              onChange={(event) =>
                setSortBy(event.target.value as SortOption)
              }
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

      {/* Discovery Carousels */}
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
              {topRankedCourses.map((course, index) => {
                const isEnrolled = enrolledIds.has(course.id);

                return (
                  <CourseCard
                    key={course.id}
                    variant="catalog"
                    course={course}
                    rankIndex={index + 1}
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

      {/* Course Grid */}
      {filteredCourses.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No courses match your active filters"
          description="Clear your search query or adjust category, level, or price filters."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
            >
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
                ctaLabel={getCourseActionLabel(course)}
                primaryActionDisabled={
                  enrollingCourseId === course.id ||
                  (isCoursePaid(course) && !canCheckoutCourse(course))
                }
                onPrimaryAction={
                  isEnrolled
                    ? undefined
                    : () => void handleCourseAction(course)
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
