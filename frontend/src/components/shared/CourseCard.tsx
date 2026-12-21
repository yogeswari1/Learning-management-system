import { memo } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  Heart,
  PlayCircle,
  ShoppingCart,
  Star,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { CourseLevel } from "@/data/demoPublicCourses";
import type { CourseRecord } from "@/lib/courses-api";
import { formatDuration, formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface UnifiedCourseCardData
  extends Omit<
    Partial<CourseRecord>,
    "price" | "rating" | "reviews_count" | "duration_minutes" | "rank" | "instructor_name"
  > {
  id: string;
  title: string;
  category: string;
  description?: string;
  thumbnail_url?: string | null;
  instructor_name?: string | null;
  rating?: number | null;
  reviews_count?: number | null;
  price?: number | null;
  currency?: string;
  level?: CourseLevel | string;
  duration_label?: string;
  duration_minutes?: number | null;
  is_trending?: boolean;
  is_new?: boolean;
  rank?: number | null;
}

interface CourseCardProps {
  course: UnifiedCourseCardData;
  variant?: "catalog" | "enrolled" | "wishlist";
  to: string;
  ctaLabel?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  badgeText?: string;
  rankIndex?: number;
  progressPct?: number;
  completedLessons?: number;
  totalLessons?: number;
  isEnrolled?: boolean;
  isWishlisted?: boolean;
  isInCart?: boolean;
  onToggleWishlist?: (courseId: string) => void;
  onAddToCart?: (courseId: string) => void;
  onPrimaryAction?: () => void;
  primaryActionDisabled?: boolean;
  className?: string;
}

/**
 * Unified 16:9 course card used consistently across
 * Learner Dashboard, Explore, My Learning, Wishlist, and Public Landing.
 */
export const CourseCard = memo(function CourseCard({
  course,
  variant = "catalog",
  to,
  ctaLabel,
  secondaryTo,
  secondaryLabel,
  badgeText,
  rankIndex,
  progressPct,
  completedLessons,
  totalLessons,
  isEnrolled = false,
  isWishlisted = false,
  isInCart = false,
  onToggleWishlist,
  onAddToCart,
  onPrimaryAction,
  primaryActionDisabled = false,
  className,
}: CourseCardProps) {
  const hasRating =
    typeof course.rating === "number" && Number.isFinite(course.rating);
  const hasReviews =
    typeof course.reviews_count === "number" &&
    Number.isFinite(course.reviews_count) &&
    course.reviews_count > 0;
  const formattedPrice =
    typeof course.price === "number"
      ? course.price === 0
        ? "Free"
        : (formatRevenue(course.price, course.currency ?? "INR") ?? "â€”")
      : null;

  const durationLabel =
    course.duration_label ||
    (typeof course.duration_minutes === "number" &&
    Number.isFinite(course.duration_minutes) &&
    course.duration_minutes > 0
      ? formatDuration(Math.round(course.duration_minutes * 60))
      : "Self-paced");

  const resolvedBadge =
    badgeText ??
    (typeof rankIndex === "number"
      ? `#${rankIndex}`
      : course.is_new
        ? "New"
        : course.is_trending
          ? "Trending"
          : undefined);

  const defaultCta =
    ctaLabel ??
    (variant === "enrolled" || isEnrolled
      ? "Continue Learning"
      : "View Course");

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#DDD6FE] hover:shadow-md",
        className
      )}
    >
      {/* 16:9 Thumbnail Header */}
      <Link
        to={to}
        className="relative block aspect-video w-full shrink-0 overflow-hidden border-b border-[#E2E8F0] bg-[#F5F3FF]"
      >
        <CourseThumbnail
          src={course.thumbnail_url}
          alt={course.title}
          className="size-full transition-transform duration-300 group-hover:scale-[1.03]"
          iconClassName="size-6"
        />

        {resolvedBadge && (
          <Badge
            variant="brand"
            className="absolute top-2.5 right-2.5 border border-white/70 bg-white/95 text-[#6D28D9] shadow-2xs"
          >
            {resolvedBadge}
          </Badge>
        )}
      </Link>

      {/* Equal-Height Content Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] font-semibold tracking-wide text-[#6D28D9] uppercase">
            {course.category}
          </span>
          {course.level && (
            <span className="shrink-0 text-[11px] font-medium text-[#64748B]">
              {course.level}
            </span>
          )}
        </div>

        <Link
          to={to}
          className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-[#171717] transition-colors group-hover:text-[#6D28D9]"
        >
          {course.title}
        </Link>

        {course.instructor_name ? (
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-[#64748B]">
            <User className="size-3 shrink-0" />
            <span className="truncate">{course.instructor_name}</span>
          </p>
        ) : course.description ? (
          <p className="mt-1 line-clamp-1 text-xs text-[#64748B]">
            {course.description}
          </p>
        ) : null}

        {/* Metadata Strip */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
          {hasRating && (
            <span className="inline-flex items-center gap-1 font-semibold text-[#171717]">
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
              <span className="tabular-nums">{course.rating!.toFixed(1)}</span>
              {hasReviews && (
                <span className="font-normal text-[#64748B] tabular-nums">
                  ({course.reviews_count})
                </span>
              )}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            <span>{durationLabel}</span>
          </span>
        </div>

        {/* Enrolled Course Progress */}
        {variant === "enrolled" && typeof progressPct === "number" && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#64748B]">
                {typeof completedLessons === "number" &&
                typeof totalLessons === "number"
                  ? `${completedLessons}/${totalLessons} lessons`
                  : "Progress"}
              </span>
              <span className="font-bold text-[#171717] tabular-nums">
                {progressPct}%
              </span>
            </div>
            <ProgressBar value={progressPct} showLabel={false} />
          </div>
        )}

        {/* Card Footer */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E2E8F0]/80 pt-3">
          {variant === "enrolled" ? (
            <div className="flex w-full items-center justify-between gap-2">
              {secondaryTo && secondaryLabel && (
                <Link
                  to={secondaryTo}
                  className="text-xs font-medium text-[#64748B] hover:text-[#6D28D9]"
                >
                  {secondaryLabel}
                </Link>
              )}
              <Link
                to={to}
                className={cn(
                  buttonVariants({ variant: "default", size: "xs" }),
                  !secondaryTo && "w-full justify-center"
                )}
              >
                <PlayCircle className="size-3.5" />
                <span>{defaultCta}</span>
              </Link>
            </div>
          ) : (
            <>
              <span className="text-base font-extrabold text-[#171717] tabular-nums">
                {formattedPrice ?? "Free"}
              </span>

              <div className="flex items-center gap-1.5">
                {onToggleWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(course.id)}
                    aria-label={
                      isWishlisted
                        ? `Remove ${course.title} from wishlist`
                        : `Add ${course.title} to wishlist`
                    }
                    title={isWishlisted ? "Remove from Wishlist" : "Add to Wishlist"}
                    className={cn(
                      "inline-flex size-8 items-center justify-center rounded-lg border transition-colors",
                      isWishlisted
                        ? "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]"
                        : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#DDD6FE] hover:text-[#6D28D9]"
                    )}
                  >
                    <Heart
                      className={cn("size-3.5", isWishlisted && "fill-current")}
                    />
                  </button>
                )}

                {onAddToCart && !isEnrolled && (
                  <Button
                    type="button"
                    size="xs"
                    variant={isInCart ? "secondary" : "outline"}
                    disabled={isInCart}
                    onClick={() => onAddToCart(course.id)}
                    aria-label={
                      isInCart
                        ? `${course.title} is in cart`
                        : `Add ${course.title} to cart`
                    }
                    title={isInCart ? "In Cart" : "Add to Cart"}
                  >
                    {isInCart ? (
                      <>
                        <Check className="size-3 text-[#6D28D9]" />
                        <span>In Cart</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="size-3" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </Button>
                )}

                {onPrimaryAction && !isEnrolled ? (
                  <Button
                    type="button"
                    size="xs"
                    disabled={primaryActionDisabled}
                    onClick={onPrimaryAction}
                  >
                    <span>{defaultCta}</span>
                    <ArrowRight className="size-3" />
                  </Button>
                ) : (
                  <Link
                    to={to}
                    className={cn(
                      buttonVariants({
                        variant: isEnrolled ? "default" : "outline",
                        size: "xs",
                      })
                    )}
                  >
                    <span>{defaultCta}</span>
                    <ArrowRight className="size-3" />
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
});

