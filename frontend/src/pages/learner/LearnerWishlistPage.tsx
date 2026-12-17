import { ArrowRight, Compass, Heart, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { getCourseMetaById } from "@/data/learnerDemoData";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export function LearnerWishlistPage() {
  const { wishlistIds, enrollments, enrollCourse, removeFromWishlist } =
    useLearnerDemo();

  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const savedCourses = wishlistIds
    .map((id) => getCourseMetaById(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Saved"
        title="Wishlist"
        description="Saved courses queued for future study. Enroll anytime or return to the catalog."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SampleDataBadge />
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <Compass className="size-4" />
              <span>Explore Courses</span>
            </Link>
          </div>
        }
      />

      {savedCourses.length === 0 ? (
        <Card className="border-dashed border-[#CBD5E1] bg-white">
          <CardContent className="flex flex-col items-center justify-center space-y-3 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
              <Heart className="size-5" />
            </div>
            <h2 className="text-base font-bold text-[#171717]">
              Your demo wishlist is currently empty
            </h2>
            <p className="max-w-md text-xs text-[#64748B]">
              Save courses from Explore Courses to compare pricing, curriculum level, and duration.
            </p>
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Browse Courses
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {savedCourses.map((course) => {
            const isEnrolled = enrolledIds.has(course.id);
            return (
              <Card
                key={course.id}
                className="flex flex-col overflow-hidden border-[#E2E8F0] bg-white py-0 transition-all hover:border-[#DDD6FE] hover:shadow-md"
              >
                <div className="aspect-video w-full overflow-hidden border-b border-[#E2E8F0]">
                  <img
                    src={course.thumbnail_url ?? ""}
                    alt={course.title}
                    className="size-full object-cover"
                  />
                </div>
                <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="brand">{course.category}</Badge>
                      <Badge variant="outline">{course.level}</Badge>
                    </div>
                    <h3 className="text-base font-bold text-[#171717]">
                      {course.title}
                    </h3>
                    <p className="line-clamp-2 text-xs text-[#64748B]">
                      {course.description}
                    </p>
                    <p className="text-base font-extrabold text-[#171717] tabular-nums">
                      {course.price === 0
                        ? "Free"
                        : (formatRevenue(course.price, course.currency) ?? "—")}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-[#E2E8F0] pt-3.5">
                    {isEnrolled ? (
                      <Link
                        to="/learn/my-learning"
                        className={cn(
                          buttonVariants({ variant: "default", size: "xs" }),
                          "w-full"
                        )}
                      >
                        <span>Already Enrolled · Open Course</span>
                        <ArrowRight className="size-3.5" />
                      </Link>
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

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={`/learn/explore?search=${encodeURIComponent(course.category)}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "xs" })
                        )}
                      >
                        Move to Explore
                      </Link>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => removeFromWishlist(course.id)}
                        className="text-[#DC2626] hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="size-3.5" />
                        <span>Remove</span>
                      </Button>
                    </div>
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
