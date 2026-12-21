
import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Heart,
  PlayCircle,
  ShoppingCart,
  Star,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { buildModulesForCourse } from "@/data/learnerDemoData";
import { getBackendCourseId } from "@/data/demoCourseBackendMap";
import { createEnrollment } from "@/lib/enrollments-api";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

/** Dedicated Course Details, Learning Outcomes & Expandable Curriculum page. */
export function LearnerCourseDetailsPage() {
  const { courseId = "" } = useParams();
<<<<<<< HEAD
  const {
    enrollments,
    wishlistIds,
    cartIds,
    enrollCourse,
    addToCart,
    toggleWishlist,
  } = useLearnerDemo();
=======
  const navigate = useNavigate();

  const { enrollments, wishlistIds, enrollCourse, toggleWishlist } =
    useLearnerDemo();

>>>>>>> 15c8cc2 (Implement manual payment and checkout integration)
  const { courses: demoStoreCourses, modules: demoStoreModules } =
    useDemoPlatformStore();

  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState("");
  const [isEnrolling, setIsEnrolling] = useState(false);

  const course = demoStoreCourses.find((c) => c.id === courseId);

  if (!course) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Course not found"
        description="Return to Explore Courses to choose an active demo course."
        action={
          <Link
            to="/learn/explore"
            className={cn(buttonVariants({ size: "sm" }))}
          >
            Browse Courses
          </Link>
        }
      />
    );
  }

  const enrollment = enrollments.find((e) => e.courseId === course.id);
  const isSaved = wishlistIds.includes(course.id);
  const isInCart = cartIds.includes(course.id);
  const isPurchasable = course.status === "published";

  // Demo course ID ki corresponding real backend UUID.
  const backendCourseId = getBackendCourseId(course.id);

  const isPaidCourse = Number(course.price ?? 0) > 0;

  const adminPublishedModules = demoStoreModules
    .filter((m) => m.course_id === course.id && m.status === "published")
    .sort((a, b) => a.order_index - b.order_index)
    .map((m) => ({
      id: m.id,
      title: m.title,
      durationLabel: `${Math.max(
        5,
        Math.round((m.media_items[0]?.duration_seconds ?? 1800) / 60)
      )}m`,
      completed: false,
    }));

  const modules =
    enrollment?.modules ??
    (adminPublishedModules.length > 0
      ? adminPublishedModules
      : buildModulesForCourse(course.title, 0));

  const learningOutcomes = [
    `Apply ${course.category} architecture patterns to real enterprise deliverables`,
    "Complete guided video lessons, practical assignments, and graded knowledge checks",
    "Track lesson completion milestones and earn a verifiable completion credential",
  ];

  const handleEnroll = async () => {
    setPaymentError("");

    if (enrollment) {
      navigate(`/learn/courses/${encodeURIComponent(course.id)}/play`);
      return;
    }

    if (!isPurchasable) {
      return;
    }

    // Paid courses must go through manual payment checkout.
    if (isPaidCourse) {
      if (!backendCourseId) {
        setPaymentError(
          "This sample course is not connected to a backend course yet. Please contact the administrator."
        );
        return;
      }

      navigate(
        `/learn/checkout/${encodeURIComponent(backendCourseId)}`
      );
      return;
    }

    // Free course with a backend mapping: create a real backend enrollment.
    if (backendCourseId) {
      try {
        setIsEnrolling(true);

        await createEnrollment({
          course_id: backendCourseId,
        });

        navigate(`/learn/courses/${encodeURIComponent(course.id)}/play`);
      } catch (error) {
        setPaymentError(
          error instanceof Error
            ? error.message
            : "Unable to enroll in this course. Please try again."
        );
      } finally {
        setIsEnrolling(false);
      }

      return;
    }

    // Unmapped free demo course: preserve existing demo enrollment behavior.
    enrollCourse(course.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/learn/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:underline"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to Explore Courses</span>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{course.category}</Badge>
              <Badge variant="outline">{course.level}</Badge>

              <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                <Clock className="size-3.5 text-[#6D28D9]" />
                {course.duration_label}
              </span>

              {typeof course.rating === "number" && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#171717]">
                  <Star className="size-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  {course.rating.toFixed(1)} ({course.reviews_count} demo reviews)
                </span>
              )}
            </div>

            <h1 className="text-xl font-bold tracking-tight text-[#171717] sm:text-2xl">
              {course.title}
            </h1>

            <p className="text-sm leading-relaxed text-[#64748B]">
              {course.description}
            </p>
          </div>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="border-b border-[#E2E8F0] pb-3">
              <CardTitle className="text-base font-bold text-[#171717]">
                What You Will Learn
              </CardTitle>
            </CardHeader>

            <CardContent className="grid gap-2.5 p-5 sm:grid-cols-1">
              {learningOutcomes.map((outcome) => (
                <div
                  key={outcome}
                  className="flex items-start gap-2.5 text-xs text-[#171717]"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                  <span className="leading-relaxed">{outcome}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="border-b border-[#E2E8F0] pb-3">
              <CardTitle className="text-base font-bold text-[#171717]">
                Course Syllabus ({modules.length} Modules)
              </CardTitle>
            </CardHeader>

            <CardContent className="divide-y divide-[#E2E8F0] p-0">
              {modules.map((mod, idx) => {
                const isOpen = expandedModuleId === mod.id;

                return (
                  <div key={mod.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedModuleId(isOpen ? null : mod.id)
                      }
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-xs transition-colors hover:bg-[#F8FAFC]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {isOpen ? (
                          <ChevronDown className="size-4 shrink-0 text-[#6D28D9]" />
                        ) : (
                          <ChevronRight className="size-4 shrink-0 text-[#64748B]" />
                        )}

                        {mod.completed ? (
                          <CheckCircle2 className="size-4 shrink-0 text-[#16A34A]" />
                        ) : (
                          <PlayCircle className="size-4 shrink-0 text-[#6D28D9]" />
                        )}

                        <span className="truncate font-semibold text-[#171717]">
                          {idx + 1}. {mod.title}
                        </span>
                      </div>

                      <span className="shrink-0 text-[#64748B] tabular-nums">
                        {mod.durationLabel}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-11 py-3 text-xs text-[#64748B]">
                        Module {idx + 1} includes video instruction,
                        structured notes, and hands-on checkpoint practice (
                        {mod.durationLabel}).
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="overflow-hidden border-[#E2E8F0] bg-white py-0 lg:sticky lg:top-20">
            <CourseThumbnail
              src={course.thumbnail_url}
              alt={course.title}
              className="aspect-video w-full border-b border-[#E2E8F0]"
            />

            <CardContent className="space-y-4 p-5">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-extrabold text-[#171717] tabular-nums">
                  {course.price === 0
                    ? "Free"
                    : (formatRevenue(course.price, course.currency) ?? "—")}
                </span>

                <span className="text-xs text-[#64748B]">
                  {isPaidCourse ? "Manual payment required" : "Full demo access"}
                </span>
              </div>

              {enrollment ? (
                <Link
                  to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "w-full"
                  )}
                >
                  <PlayCircle className="size-4" />
                  <span>Open Course Player</span>
                </Link>
              ) : isPurchasable ? (
<<<<<<< HEAD
                <div className="space-y-2">
                  {isInCart ? (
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
                      onClick={() => addToCart(course.id)}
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
                    onClick={() => enrollCourse(course.id)}
                  >
                    Enroll Now
                  </Button>
                </div>
=======
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={isEnrolling}
                  onClick={handleEnroll}
                >
                  {isEnrolling
                    ? "Please wait..."
                    : isPaidCourse
                      ? "Proceed to Payment"
                      : "Enroll Now"}
                </Button>
>>>>>>> 15c8cc2 (Implement manual payment and checkout integration)
              ) : (
                <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-semibold capitalize">
                    Course Status: {course.status}
                  </p>
                  <p>
                    Draft and archived courses are not available for new
                    learner enrollments.
                  </p>
                </div>
              )}

              {paymentError && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {paymentError}
                </p>
              )}

              {isPurchasable && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => toggleWishlist(course.id)}
                >
                  <Heart
                    className={cn(
                      "size-4",
                      isSaved ? "fill-[#6D28D9] text-[#6D28D9]" : ""
                    )}
                  />
                  <span>
                    {isSaved ? "Saved in Wishlist" : "Add to Wishlist"}
                  </span>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
