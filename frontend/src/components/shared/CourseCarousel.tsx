import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "@/lib/utils";

interface CourseCarouselProps {
  title: string;
  subtitle?: string;
  viewAllTo?: string;
  viewAllLabel?: string;
  ariaLabel?: string;
  children: ReactNode;
  className?: string;
}

/**
 * Horizontal Udemy-style course carousel with smooth scroll controls and equal-height row framing.
 */
export function CourseCarousel({
  title,
  subtitle,
  viewAllTo,
  viewAllLabel = "See all",
  ariaLabel,
  children,
  className,
}: CourseCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollTrack = (direction: "prev" | "next") => {
    const track = trackRef.current;
    if (!track) {
      return;
    }
    const distance = Math.max(280, Math.round(track.clientWidth * 0.78));
    track.scrollBy({
      left: direction === "next" ? distance : -distance,
      behavior: "smooth",
    });
  };

  return (
    <section
      aria-label={ariaLabel ?? title}
      className={cn("space-y-3", className)}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-editorial text-lg font-bold tracking-tight text-[#171717]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="mr-1 text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
            >
              {viewAllLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => scrollTrack("prev")}
            aria-label={`Scroll ${title} left`}
            className="inline-flex size-8 items-center justify-center rounded-full border border-[#171717]/20 bg-white text-[#171717] transition-all hover:border-[#171717] hover:bg-[#F5F3FF] hover:text-[#6D28D9] hover:shadow-[0_2px_0_#171717]"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack("next")}
            aria-label={`Scroll ${title} right`}
            className="inline-flex size-8 items-center justify-center rounded-full border border-[#171717]/20 bg-white text-[#171717] transition-all hover:border-[#171717] hover:bg-[#F5F3FF] hover:text-[#6D28D9] hover:shadow-[0_2px_0_#171717]"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto pb-2 [scrollbar-width:thin] [&>*]:w-[270px] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[285px] lg:[&>*]:w-[calc(25%-12px)] lg:[&>*]:min-w-[260px]"
      >
        {children}
      </div>
    </section>
  );
}
