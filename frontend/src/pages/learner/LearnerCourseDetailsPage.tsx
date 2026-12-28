import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Heart,
  PlayCircle,
  Star,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  fetchMyPayments,
  getPaymentCourseId,
  type PaymentRecord,
} from "@/lib/payments-api";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  getBackendCourseId,
  getDemoCourseId,
} from "@/data/demoCourseBackendMap";
import { createEnrollment, fetchEnrollments } from "@/lib/enrollments-api";
import {
  fetchLearnerCourseContent,
  fetchCourseReviews,
  type LearnerCourseContentResponse,
} from "@/lib/subscriptions-api";
import { cn } from "@/lib/utils";
import { CourseRatingPanel } from "@/components/courses/CourseRatingPanel";

/** Course Details, Learning Outcomes and Expandable Curriculum page. */
export function LearnerCourseDetailsPage() {
  const { courseId = "" } = useParams();
  const navigate = useNavigate();
  const [backendEnrollmentIds, setBackendEnrollmentIds] =
    useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;

    fetchEnrollments({ pageSize: 100 })
      .then((response) => {
        if (!active) return;

        const ids = response.results
          .filter(
            (item) =>
              item.status === "active" ||
              item.status === "completed"
          )
          .map((item) => item.course_id);

        setBackendEnrollmentIds(new Set(ids));
      })
      .catch(() => {
        if (active) setBackendEnrollmentIds(new Set());
      });

    return () => {
      active = false;
    };
  }, []);


  const { enrollments, wishlistIds, enrollCourse, toggleWishlist } =
    useLearnerDemo();

  const { courses: demoStoreCourses, modules: demoStoreModules } =
    useDemoPlatformStore();

  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(
    null
  );
  const [paymentError, setPaymentError] = useState("");
  const [isEnrolling, setIsEnrolling] = useState(false);

  const [courseContent, setCourseContent] =
    useState<LearnerCourseContentResponse | null>(null);
  const [contentLoading, setContentLoading] = useState(false);
  const [reviewSummary, setReviewSummary] = useState<{average_rating: number | null; reviews_count: number} | null>(null);
  const [contentError, setContentError] = useState("");

  const [paymentRecords, setPaymentRecords] = useState<PaymentRecord[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentCheckFailed, setPaymentCheckFailed] = useState(false);

  const canonicalCourseId = getDemoCourseId(courseId) ?? courseId;

  const demoCourse = demoStoreCourses.find(
    (item) => item.id === canonicalCourseId
  );

  const backendCourseId =
    getBackendCourseId(courseId) ??
    (demoCourse ? getBackendCourseId(demoCourse.id) : null) ??
    (/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(courseId)
      ? courseId
      : null);

  useEffect(() => {
    let active = true;
    setReviewSummary(null);
    if (backendCourseId) fetchCourseReviews(backendCourseId).then(data => {
      if (active) setReviewSummary(data);
    }).catch(() => {});
    return () => { active = false; };
  }, [backendCourseId]);

  const course =
    demoCourse ??
    (courseContent
      ? {
          id: courseContent.course.id,
          title: courseContent.course.title,
          description: courseContent.course.description,
          category: "Course",
          level: "Intermediate" as const,
          duration_label: "Self-paced",
          thumbnail_url: courseContent.course.thumbnail_url || null,
          price: Number(courseContent.course.price),
          currency: courseContent.course.currency,
          status: "published" as const,
          rating: reviewSummary?.average_rating ?? null,
          reviews_count: reviewSummary?.reviews_count ?? null,
          learning_outcomes: [],
        }
      : undefined);

  useEffect(() => {
    let active = true;

    async function loadContent() {
      if (!backendCourseId) {
        setCourseContent(null);
        setContentError("");
        setContentLoading(false);
        return;
      }

      setContentLoading(true);
      setContentError("");

      try {
        const content = await fetchLearnerCourseContent(backendCourseId);

        if (active) {
          setCourseContent(content);
        }
      } catch (error) {
        if (active) {
          setCourseContent(null);
          setContentError(
            error instanceof Error
              ? error.message
              : "Unable to load course content."
          );
        }
      } finally {
        if (active) {
          setContentLoading(false);
        }
      }
    }

    void loadContent();

    return () => {
      active = false;
    };
  }, [backendCourseId]);

  useEffect(() => {
    let active = true;

    async function loadPayments() {
      if (!backendCourseId) {
        setPaymentRecords([]);
        setPaymentsLoading(false);
        setPaymentCheckFailed(false);
        return;
      }

      setPaymentsLoading(true);
      setPaymentCheckFailed(false);

      try {
        const payments = await fetchMyPayments();

        if (active) {
          setPaymentRecords(payments);
        }
      } catch {
        if (active) {
          setPaymentRecords([]);
          setPaymentCheckFailed(true);
        }
      } finally {
        if (active) {
          setPaymentsLoading(false);
        }
      }
    }

    void loadPayments();

    return () => {
      active = false;
    };
  }, [backendCourseId]);

  if (!course && backendCourseId && contentLoading) {
    return (
      <p className="p-6 text-sm text-[#64748B]">
        Loading course details…
      </p>
    );
  }

  if (!course && backendCourseId && contentError) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Unable to load course details"
        description={contentError}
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

  if (!course) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Course not found"
        description="Return to Explore Courses to choose an active course."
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

  const enrollment = enrollments.find(
    (item) =>
      item.courseId === course.id ||
      item.courseId === canonicalCourseId
  );

  const isSaved = wishlistIds.includes(course.id);
  const isPurchasable = course.status === "published";
  const isPaidCourse = Number(course.price ?? 0) > 0;

  const coursePayments = paymentRecords
    .filter((payment) => {
      if (getPaymentCourseId(payment) !== backendCourseId) {
        return false;
      }
      if (payment.course_type && courseContent && payment.course_type !== "lms") {
        return false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    );

  const latestPayment = coursePayments[0] ?? null;

  const isPaymentPending =
    latestPayment?.status === "pending" ||
    latestPayment?.status === "created";

  const isPaymentApproved =
    latestPayment?.status === "approved" ||
    latestPayment?.status === "paid";

  const isPaymentRejected =
    latestPayment?.status === "rejected" ||
    latestPayment?.status === "failed";

  const adminPublishedModules = demoStoreModules
    .filter(
      (module) =>
        module.course_id === course.id &&
        module.status === "published"
    )
    .sort((a, b) => a.order_index - b.order_index)
    .map((module) => ({
      id: module.id,
      title: module.title,
      durationLabel: `${Math.max(
        5,
        Math.round(
          (module.media_items[0]?.duration_seconds ?? 1800) / 60
        )
      )}m`,
      completed: false,
    }));

  const demoModules = enrollment?.modules ?? adminPublishedModules;

  const learningOutcomes = course.learning_outcomes ?? [];
  const hasBackendAccess = courseContent?.has_full_access ?? false;

  const hasRealEnrollment = Boolean(
    backendCourseId && backendEnrollmentIds.has(backendCourseId)
  );

  const hasCourseAccess = Boolean(
    hasBackendAccess ||
    hasRealEnrollment ||
    enrollment ||
    isPaymentApproved
  );

  const handleEnroll = async () => {
    setPaymentError("");

    if (hasCourseAccess) {
      navigate(
        `/learn/courses/${encodeURIComponent(
          backendCourseId ?? course.id
        )}/play`
      );
      return;
    }

    if (!isPurchasable) {
      setPaymentError("This course is not currently available.");
      return;
    }

    if (paymentsLoading && backendCourseId) {
      setPaymentError(
        "Please wait while we verify your payment status."
      );
      return;
    }

    if (paymentCheckFailed && backendCourseId) {
      setPaymentError(
        "Unable to verify your payment status. Please refresh and try again."
      );
      return;
    }

    if (isPaymentPending) {
      setPaymentError(
        "Your payment is already submitted and awaiting Super Admin verification."
      );
      return;
    }

    // Paid backend courses must use the existing individual checkout.
    if (isPaidCourse) {
      if (!backendCourseId) {
        setPaymentError(
          "This sample course is not connected to a backend course yet. Please contact the administrator."
        );
        return;
      }

      const checkoutQuery = courseContent ? "?type=lms" : "";
      navigate(
        `/learn/checkout/${encodeURIComponent(backendCourseId)}${checkoutQuery}`
      );
      return;
    }

    // Free backend courses create a real learner enrollment.
    if (backendCourseId) {
      setIsEnrolling(true);

      try {
        await createEnrollment({
          course_id: backendCourseId,
        });

        navigate(
          `/learn/courses/${encodeURIComponent(backendCourseId)}/play`
        );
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

    // Preserve the existing local demo enrollment.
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
                  {course.rating.toFixed(1)} ({course.reviews_count} reviews)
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

          {backendCourseId && <CourseRatingPanel courseId={backendCourseId} />}

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="border-b border-[#E2E8F0] pb-3">
              <CardTitle className="text-base font-bold text-[#171717]">
                What You Will Learn
              </CardTitle>
            </CardHeader>

            <CardContent className="grid gap-2.5 p-5 sm:grid-cols-1">
              {learningOutcomes.length ? (
                learningOutcomes.map((outcome) => (
                  <div
                    key={outcome}
                    className="flex items-start gap-2.5 text-xs text-[#171717]"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                    <span className="leading-relaxed">{outcome}</span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#64748B]">
                  Learning outcomes have not been added yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="border-b border-[#E2E8F0] pb-3">
              <CardTitle className="text-base font-bold text-[#171717]">
                Course Syllabus (
                {backendCourseId
                  ? courseContent?.sections.length ?? 0
                  : demoModules.length}{" "}
                Modules)
              </CardTitle>
            </CardHeader>

            <CardContent className="divide-y divide-[#E2E8F0] p-0">
              {contentLoading ? (
                <p className="p-5 text-xs text-[#64748B]">
                  Loading course curriculum…
                </p>
              ) : contentError ? (
                <p role="alert" className="p-5 text-xs text-red-700">
                  {contentError}
                </p>
              ) : backendCourseId ? (
                courseContent?.sections.length ? (
                  courseContent.sections.map((section) => (
                    <div key={section.id} className="p-5">
                      <h3 className="text-xs font-semibold text-[#171717]">
                        {section.order_index}. {section.title}
                      </h3>

                      {section.lectures.length ? (
                        <ul className="mt-2 space-y-2 pl-3">
                          {section.lectures.map((lecture) => (
                            <li
                              key={lecture.id}
                              className="flex items-start justify-between gap-3 text-xs text-[#64748B]"
                            >
                              <span className="inline-flex items-start gap-2">
                                <PlayCircle className="mt-0.5 size-3.5 shrink-0 text-[#6D28D9]" />
                                <span>
                                  {lecture.title}
                                  {lecture.content_summary && (
                                    <span className="mt-1 block">
                                      {lecture.content_summary}
                                    </span>
                                  )}
                                </span>
                              </span>

                              <span className="shrink-0">
                                {lecture.duration_minutes}m
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-[#64748B]">
                          No lessons are available in this section.
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="p-5 text-xs text-[#64748B]">
                    Course lessons have not been added yet.
                  </p>
                )
              ) : demoModules.length ? (
                demoModules.map((module, index) => {
                  const isOpen = expandedModuleId === module.id;

                  return (
                    <div key={module.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedModuleId(
                            isOpen ? null : module.id
                          )
                        }
                        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-xs transition-colors hover:bg-[#F8FAFC]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          {isOpen ? (
                            <ChevronDown className="size-4 shrink-0 text-[#6D28D9]" />
                          ) : (
                            <ChevronRight className="size-4 shrink-0 text-[#64748B]" />
                          )}

                          <span className="truncate font-semibold text-[#171717]">
                            {index + 1}. {module.title}
                          </span>
                        </span>

                        <span className="shrink-0 text-[#64748B]">
                          {module.durationLabel}
                        </span>
                      </button>

                      {isOpen && (
                        <p className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-11 py-3 text-xs text-[#64748B]">
                          {module.title}
                        </p>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="p-5 text-xs text-[#64748B]">
                  Course lessons have not been added yet.
                </p>
              )}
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
                    : new Intl.NumberFormat("en-IN", {
                        style: "currency",
                        currency: course.currency || "INR",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }).format(Number(course.price))}
                </span>

                <span className="text-xs text-[#64748B]">
                  {backendCourseId
                    ? courseContent?.access_source === "subscription"
                      ? "Subscription access"
                      : courseContent?.has_full_access
                        ? "Enrolled access"
                        : courseContent?.course.is_subscription_eligible
                          ? "Subscription eligible"
                          : "Course access required"
                    : isPaidCourse
                      ? "Manual payment required"
                      : "Demo course access"}
                </span>
              </div>

              {hasCourseAccess ? (
                <Link
                  to={`/learn/courses/${encodeURIComponent(
                    backendCourseId ?? course.id
                  )}/play`}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "w-full"
                  )}
                >
                  <PlayCircle className="size-4" />
                  <span>Start Learning</span>
                </Link>
              ) : isPaymentPending ? (
                <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                    <Clock className="size-4" />
                    Payment Pending
                  </p>

                  <p className="text-xs leading-5 text-amber-700">
                    Your payment has been submitted successfully. The Super
                    Admin is reviewing your transaction. Course access will
                    be enabled after approval.
                  </p>

                  <Link
                    to="/learn/orders"
                    className="inline-block text-xs font-semibold text-amber-900 underline"
                  >
                    View Payment History
                  </Link>
                </div>
              ) : isPurchasable ? (
                <div className="space-y-2">
                  {isPaymentRejected && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      <p className="font-semibold">
                        Previous Payment Rejected
                      </p>
                      <p className="mt-1">
                        {latestPayment?.rejection_reason ||
                          "Your previous payment was rejected. You can submit a new payment."}
                      </p>
                    </div>
                  )}

                  {paymentCheckFailed && backendCourseId && (
                    <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      Payment status could not be verified. Refresh the page
                      before submitting another payment.
                    </p>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    disabled={
                      isEnrolling ||
                      paymentsLoading ||
                      paymentCheckFailed ||
                      (contentLoading && !course)
                    }
                    onClick={handleEnroll}
                  >
                    {paymentsLoading
                      ? "Checking Payment Status..."
                      : isEnrolling
                        ? "Please wait..."
                        : isPaidCourse
                          ? isPaymentRejected
                            ? "Retry Payment"
                            : "Proceed to Payment"
                          : "Enroll Now"}
                  </Button>
                </div>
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
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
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