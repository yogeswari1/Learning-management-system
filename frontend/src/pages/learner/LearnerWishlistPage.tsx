import { Compass, Heart } from "lucide-react";
import { Link } from "react-router-dom";

import { CourseCard } from "@/components/shared/CourseCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { cn } from "@/lib/utils";

export function LearnerWishlistPage() {
  const {
    wishlistIds,
    cartIds,
    enrollments,
    addToCart,
    enrollCourse,
    removeFromWishlist,
  } = useLearnerDemo();
  const { courses: demoStoreCourses } = useDemoPlatformStore();

  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const savedCourses = wishlistIds
    .map((id) =>
      demoStoreCourses.find((c) => c.id === id && c.status === "published")
    )
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Saved"
        title="Wishlist"
        description="Saved courses queued for future study. Enroll anytime or return to the catalog."
        actions={
          <Link
            to="/learn/explore"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <Compass className="size-4" />
            <span>Explore Courses</span>
          </Link>
        }
      />

      {savedCourses.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Your wishlist is currently empty"
          description="Save courses from Explore Courses to compare pricing, curriculum level, and duration."
          action={
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Browse Courses
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {savedCourses.map((course) => {
            const isEnrolled = enrolledIds.has(course.id);
            return (
              <CourseCard
                key={course.id}
                variant="wishlist"
                course={course}
                to={
                  isEnrolled
                    ? "/learn/my-learning"
                    : `/learn/courses/${encodeURIComponent(course.id)}`
                }
                isEnrolled={isEnrolled}
                isWishlisted={true}
                isInCart={cartIds.includes(course.id)}
                onAddToCart={addToCart}
                onToggleWishlist={removeFromWishlist}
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
