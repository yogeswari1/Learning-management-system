import { memo } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  Flame,
  ShoppingCart,
  Sparkles,
  Star,
  Trophy,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { CourseLevel } from "@/data/demoPublicCourses";
import type { CourseRecord } from "@/lib/courses-api";
import { formatDuration, formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface PublicCourseCardCourse extends CourseRecord {
  level?: CourseLevel;
  duration_label?: string;
  published_label?: string;
  is_new?: boolean;
  is_top_rated?: boolean;
  demo_engagement?: string;
  is_demo?: boolean;
}

interface PublicCourseCardProps {
  course: PublicCourseCardCourse;
  showRanking?: boolean;
  rankIndex?: number;
  showTrendingBadge?: boolean;
  showNewBadge?: boolean;
  showDemoEngagement?: boolean;
  isInCart?: boolean;
  compact?: boolean;
  onAddToCart?: (course: PublicCourseCardCourse) => void;
  onSelectCourse?: (course: PublicCourseCardCourse) => void;
}

const LEVEL_BADGE_CLASSES: Record<CourseLevel, string> = {
  Beginner: "border-emerald-200 bg-emerald-50 text-emerald-700",
  Intermediate: "border-amber-200 bg-amber-50 text-amber-800",
  Advanced: "border-violet-200 bg-violet-50 text-[#6D28D9]",
};

/** Standardized 16:9 marketplace course card displaying live or clearly-labeled demo course fields. */
export const PublicCourseCard = memo(function PublicCourseCard({
  course,
  showRanking = false,
  rankIndex,
  showTrendingBadge = false,
  showNewBadge = false,
  showDemoEngagement = false,
  isInCart = false,
  compact = false,
  onAddToCart,
  onSelectCourse,
}: PublicCourseCardProps) {
  const isDemoCourse = Boolean(course.is_demo);
  const formattedPrice =
    course.price === 0
      ? "Free"
      : (formatRevenue(course.price, course.currency) ?? "—");
  const displayRank = course.rank ?? rankIndex ?? null;
  const hasRating =
    typeof course.rating === "number" && Number.isFinite(course.rating);
  const hasReviews =
    typeof course.reviews_count === "number" &&
    Number.isFinite(course.reviews_count) &&
    course.reviews_count > 0;
  const durationLabel =
    course.duration_label ||
    (typeof course.duration_minutes === "number" &&
    Number.isFinite(course.duration_minutes) &&
    course.duration_minutes > 0
      ? formatDuration(Math.round(course.duration_minutes * 60))
      : "Self-paced");
  const showTrendingPill = showTrendingBadge || Boolean(course.is_trending);
  const showNewPill = showNewBadge || Boolean(course.is_new);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#171717] hover:shadow-[0_4px_0_#171717]">
      <div className={compact ? "p-2.5 pb-0" : "p-3 pb-0"}>
        <div
          className={`relative w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F5F3FF] ${
            compact ? "h-32" : "aspect-video"
          }`}
        >
          <CourseThumbnail
            src={course.thumbnail_url}
            alt={course.title}
            className="size-full transition-transform duration-300 group-hover:scale-[1.03]"
            iconClassName="size-6"
          />

          <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
            {showRanking && displayRank !== null && (
              <div className="inline-flex items-center gap-1 rounded-full bg-[#171717]/90 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                <Trophy className="size-3 text-[#FBBF24]" />
                <span>#{displayRank} Top Rated</span>
              </div>
            )}
            {showTrendingPill && (
              <div className="inline-flex items-center gap-1 rounded-full bg-[#6D28D9] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                <Flame className="size-3 text-[#FDE68A]" />
                <span>Trending</span>
              </div>
            )}
            {showNewPill && (
              <div className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                <Sparkles className="size-3" />
                <span>New</span>
              </div>
            )}
          </div>

          {isDemoCourse && (
            <div className="absolute top-2.5 right-2.5 rounded-full border border-[#E2E8F0] bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#171717] shadow-2xs">
              Sample Demo
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3.5 p-4 pt-3.5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="brand">{course.category}</Badge>
              {course.level && (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
                    LEVEL_BADGE_CLASSES[course.level]
                  )}
                >
                  {course.level}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] tabular-nums">
              <Clock className="size-3.5 text-[#6D28D9]" />
              {durationLabel}
            </span>
          </div>

          <h3 className="font-editorial line-clamp-2 text-[16px] leading-snug font-bold text-[#171717] transition-colors group-hover:text-[#6D28D9]">
            {course.title}
          </h3>

          <p className="line-clamp-2 text-xs leading-relaxed text-[#64748B]">
            {course.description || "Structured enterprise learning module track."}
          </p>

          {showNewBadge && course.published_label && (
            <p className="text-[11px] font-semibold text-emerald-700">
              {course.published_label}
              {isDemoCourse ? " • Demo Release" : ""}
            </p>
          )}

          {showDemoEngagement && course.demo_engagement && (
            <div className="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/80 px-2.5 py-1.5 text-[11px] font-medium text-[#5B21B6]">
              Demo Team Activity: {course.demo_engagement}
            </div>
          )}

          {(course.instructor_name || hasRating) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              {course.instructor_name && (
                <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <User className="size-3.5 text-[#6D28D9]" />
                  <span className="font-medium text-[#171717]">
                    {course.instructor_name}
                  </span>
                </span>
              )}
              {hasRating && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#171717] tabular-nums">
                  <Star className="size-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                  <span>{course.rating?.toFixed(1)}</span>
                  {hasReviews && (
                    <span className="font-normal text-[#64748B]">
                      ({course.reviews_count?.toLocaleString()}
                      {isDemoCourse ? " demo reviews" : ""})
                    </span>
                  )}
                  {isDemoCourse && !hasReviews && (
                    <span className="font-normal text-[#64748B]">(Demo)</span>
                  )}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3.5">
          <div className="flex flex-col">
            <span className="text-base font-extrabold text-[#171717] tabular-nums">
              {formattedPrice}
            </span>
            {isDemoCourse && (
              <span className="text-[10px] font-medium text-[#64748B]">
                Sample display price
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {onAddToCart && (
              <Button
                type="button"
                variant={isInCart ? "secondary" : "default"}
                size="xs"
                disabled={isInCart}
                onClick={() => onAddToCart(course)}
                aria-label={
                  isInCart
                    ? `${course.title} is in cart`
                    : `Add ${course.title} to cart`
                }
              >
                {isInCart ? (
                  <>
                    <Check className="size-3.5 text-[#6D28D9]" />
                    <span>In Cart</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="size-3.5" />
                    <span>Add to Cart</span>
                  </>
                )}
              </Button>
            )}
            {onSelectCourse ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onSelectCourse(course)}
                className="hover:border-[#6D28D9] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                <span>Explore Course</span>
                <ArrowRight className="size-3.5" />
              </Button>
            ) : (
              <Link
                to={`/explore?course=${encodeURIComponent(course.id)}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "xs" }),
                  "hover:border-[#6D28D9] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                )}
              >
                <span>Explore Course</span>
                <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
});
