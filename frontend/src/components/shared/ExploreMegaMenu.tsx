import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, Compass, Star } from "lucide-react";
import { Link } from "react-router-dom";

import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { EXPLORE_DOMAIN_GROUPS } from "@/data/exploreCatalogMenu";
import { cn } from "@/lib/utils";

interface ExploreMegaMenuProps {
  exploreBasePath: string;
  courseDetailsBasePath?: string;
  onNavigate?: () => void;
}

/**
 * Multi-column Udemy-inspired Explore Mega Menu built from actual platform course categories:
 * Column 1: Domain Categories | Column 2: Subcategories | Column 3: Popular Topics & Courses.
 */
export function ExploreMegaMenu({
  exploreBasePath,
  courseDetailsBasePath,
  onNavigate,
}: ExploreMegaMenuProps) {
  const [open, setOpen] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string>(
    EXPLORE_DOMAIN_GROUPS[0].id
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef(0);

  const { courses: demoStoreCourses } = useDemoPlatformStore();
  const activeGroup =
    EXPLORE_DOMAIN_GROUPS.find((group) => group.id === activeGroupId) ??
    EXPLORE_DOMAIN_GROUPS[0];
  const allowedCategories = new Set(activeGroup.subcategories);
  const featuredCourses = demoStoreCourses
    .filter((c) => c.status === "published" && allowedCategories.has(c.category))
    .slice(0, 4);

  const clearScheduledClose = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const scheduleClose = () => {
    clearScheduledClose();
    closeTimeoutRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 140);
  };

  useEffect(() => {
    if (!open) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleLinkClick = () => {
    setOpen(false);
    onNavigate?.();
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => {
        clearScheduledClose();
        if (!open) {
          openedByHoverAtRef.current = Date.now();
        }
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => {
          if (open && Date.now() - openedByHoverAtRef.current < 1000) {
            openedByHoverAtRef.current = 0;
            return;
          }
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Explore categories menu"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
          open
            ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
            : "text-[#171717] hover:bg-[#F5F3FF]/70 hover:text-[#6D28D9]"
        )}
      >
        <span>Explore</span>
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Explore categories mega menu"
          className="fixed top-16 left-4 z-50 w-[min(740px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl lg:absolute lg:top-full lg:left-0 lg:mt-2"
        >
          <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] md:grid-cols-12 md:divide-x md:divide-y-0">
            {/* Column 1: Categories */}
            <div className="bg-[#F8FAFC]/60 py-2.5 md:col-span-4">
              <p className="px-4 pb-1.5 text-[11px] font-bold tracking-wider text-[#64748B] uppercase">
                Categories
              </p>
              <ul className="space-y-0.5 px-2">
                {EXPLORE_DOMAIN_GROUPS.map((group) => {
                  const isSelected = group.id === activeGroup.id;
                  return (
                    <li key={group.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setActiveGroupId(group.id)}
                        onFocus={() => setActiveGroupId(group.id)}
                        onClick={() => setActiveGroupId(group.id)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                          isSelected
                            ? "bg-[#F5F3FF] font-semibold text-[#6D28D9]"
                            : "font-medium text-[#171717] hover:bg-white"
                        )}
                      >
                        <span className="truncate">{group.label}</span>
                        <ChevronRight className="size-3.5 shrink-0 text-[#64748B]" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 border-t border-[#E2E8F0] px-4 pt-2">
                <Link
                  to={exploreBasePath}
                  onClick={handleLinkClick}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
                >
                  <Compass className="size-3.5" />
                  <span>Browse all courses</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>

            {/* Column 2: Subcategories (actual platform course categories) */}
            <div className="py-2.5 md:col-span-4">
              <p className="px-4 pb-1.5 text-[11px] font-bold tracking-wider text-[#64748B] uppercase">
                Subcategories
              </p>
              <ul className="space-y-0.5 px-2">
                {activeGroup.subcategories.map((sub) => (
                  <li key={sub}>
                    <Link
                      to={`${exploreBasePath}?category=${encodeURIComponent(sub)}`}
                      onClick={handleLinkClick}
                      className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[#171717] transition-colors hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                    >
                      <span className="truncate">{sub}</span>
                      <ArrowRight className="size-3 shrink-0 opacity-50" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Popular Topics & Courses */}
            <div className="py-2.5 md:col-span-4">
              <p className="px-4 pb-1.5 text-[11px] font-bold tracking-wider text-[#64748B] uppercase">
                Popular Courses
              </p>
              <ul className="space-y-1 px-2">
                {featuredCourses.map((course) => {
                  const targetPath = courseDetailsBasePath
                    ? `${courseDetailsBasePath}/${course.id}`
                    : `${exploreBasePath}?search=${encodeURIComponent(course.title)}`;
                  return (
                    <li key={course.id}>
                      <Link
                        to={targetPath}
                        onClick={handleLinkClick}
                        className="block rounded-lg px-2.5 py-2 transition-colors hover:bg-[#F8FAFC]"
                      >
                        <div className="flex items-start gap-2">
                          <BookOpen className="mt-0.5 size-3.5 shrink-0 text-[#6D28D9]" />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-1 text-xs font-semibold text-[#171717]">
                              {course.title}
                            </p>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#64748B]">
                              <span>{course.level}</span>
                              {typeof course.rating === "number" && (
                                <span className="inline-flex items-center gap-0.5 font-medium text-[#171717]">
                                  <Star className="size-3 fill-amber-400 text-amber-400" />
                                  {course.rating.toFixed(1)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
