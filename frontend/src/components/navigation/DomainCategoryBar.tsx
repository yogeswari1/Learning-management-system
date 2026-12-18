import { useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import {
  DOMAIN_CATEGORIES,
  findDomainBySlug,
  findSubcategoryBySlug,
  slugifyNavSegment,
  type DomainCategoryItem,
  type DomainSubcategoryItem,
} from "@/data/domainCategories";
import { cn } from "@/lib/utils";

interface DomainCategoryBarProps {
  exploreBasePath: "/explore" | "/learn/explore";
  onNavigate?: () => void;
}

/**
 * Udemy-inspired domain-based secondary category bar rendered directly beneath the locked main navbar.
 * Row: 10 top-level domains on white canvas with violet active indicator.
 * Submenu: Full-width dark dropdown displaying dynamically associated subcategories and course topics.
 */
export function DomainCategoryBar({
  exploreBasePath,
  onNavigate,
}: DomainCategoryBarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [openDomainSlug, setOpenDomainSlug] = useState<string | null>(null);
  const [activeSubSlug, setActiveSubSlug] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const openedByHoverAtRef = useRef(0);

  const urlDomainParam = searchParams.get("domain");
  const urlSubParam = searchParams.get("subcategory");
  const urlTopicParam = searchParams.get("topic");
  const isExploreRoute = location.pathname === exploreBasePath;

  const activeRouteDomain = isExploreRoute
    ? findDomainBySlug(urlDomainParam)
    : undefined;
  const activeRouteSub = isExploreRoute
    ? findSubcategoryBySlug(activeRouteDomain, urlSubParam)
    : undefined;

  const openDomain: DomainCategoryItem | undefined = openDomainSlug
    ? DOMAIN_CATEGORIES.find((d) => d.slug === openDomainSlug)
    : undefined;

  const activeSubcategory: DomainSubcategoryItem | undefined = openDomain
    ? (openDomain.subcategories.find((s) => s.slug === activeSubSlug) ??
      openDomain.subcategories.find((s) => (s.topics?.length ?? 0) > 0) ??
      openDomain.subcategories[0])
    : undefined;

  const clearScheduledClose = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const scheduleClose = () => {
    clearScheduledClose();
    closeTimeoutRef.current = window.setTimeout(() => {
      setOpenDomainSlug(null);
    }, 150);
  };

  useEffect(() => {
    if (!openDomainSlug) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenDomainSlug(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenDomainSlug(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openDomainSlug]);

  const buildFilterUrl = (params: {
    domain: string;
    subcategory?: string;
    topic?: string;
  }) => {
    const next = new URLSearchParams();
    const currentSearch = isExploreRoute ? searchParams.get("search") : null;
    const currentSort = isExploreRoute ? searchParams.get("sort") : null;

    next.set("domain", params.domain);
    if (params.subcategory) {
      next.set("subcategory", params.subcategory);
    }
    if (params.topic) {
      next.set("topic", params.topic);
    }
    if (currentSearch) {
      next.set("search", currentSearch);
    }
    if (currentSort) {
      next.set("sort", currentSort);
    }
    return `${exploreBasePath}?${next.toString()}`;
  };

  const openDomainMenu = (domain: DomainCategoryItem, byHover: boolean) => {
    clearScheduledClose();
    if (byHover) {
      openedByHoverAtRef.current = Date.now();
    }
    setOpenDomainSlug(domain.slug);
    const defaultSub =
      (activeRouteDomain?.slug === domain.slug && activeRouteSub) ||
      domain.subcategories[0];
    setActiveSubSlug(defaultSub?.slug ?? null);
  };

  const handleDomainClick = (domain: DomainCategoryItem) => {
    const justOpenedByHover =
      openDomainSlug === domain.slug &&
      Date.now() - openedByHoverAtRef.current < 350;

    if (openDomainSlug === domain.slug && !justOpenedByHover) {
      setOpenDomainSlug(null);
    } else {
      openDomainMenu(domain, false);
    }
    openedByHoverAtRef.current = 0;

    navigate(buildFilterUrl({ domain: domain.slug }));
    onNavigate?.();
  };

  const closeMenuAfterPick = () => {
    clearScheduledClose();
    setOpenDomainSlug(null);
    onNavigate?.();
  };

  return (
    <div
      ref={containerRef}
      className="relative border-t border-[#E2E8F0] bg-white"
      onMouseLeave={scheduleClose}
      onMouseEnter={clearScheduledClose}
    >
      {/* White Horizontal Top-Level Domain Navigation Row */}
      <nav
        aria-label="Course Domains Navigation"
        className="no-scrollbar mx-auto flex h-10 max-w-[1440px] items-center justify-between gap-4 overflow-x-auto px-4 sm:px-6 lg:px-8"
      >
        {DOMAIN_CATEGORIES.map((domain) => {
          const isOpen = openDomainSlug === domain.slug;
          const isRouteSelected = activeRouteDomain?.slug === domain.slug;
          const isHighlighted = isOpen || isRouteSelected;

          return (
            <button
              key={domain.slug}
              type="button"
              data-domain-slug={domain.slug}
              aria-expanded={isOpen}
              aria-haspopup="true"
              onMouseEnter={() => openDomainMenu(domain, true)}
              onFocus={() => openDomainMenu(domain, false)}
              onClick={() => handleDomainClick(domain)}
              className={cn(
                "relative flex h-full shrink-0 items-center border-b-2 px-0.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none sm:text-[13px]",
                isHighlighted
                  ? "border-[#6D28D9] font-semibold text-[#6D28D9]"
                  : "border-transparent text-[#64748B] hover:text-[#6D28D9]"
              )}
            >
              <span>{domain.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Full-Width Dark Dropdown Panel for Subcategories & Topics */}
      {openDomain && (
        <div
          role="region"
          aria-label={`${openDomain.label} subcategories`}
          className="absolute top-full right-0 left-0 z-30 border-t border-white/10 bg-[#171717] text-white shadow-xl transition-all duration-150"
        >
          <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 lg:px-8">
            {/* Horizontal Subcategory Strip */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2">
                <Link
                  to={buildFilterUrl({ domain: openDomain.slug })}
                  onClick={closeMenuAfterPick}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-colors",
                    isExploreRoute &&
                      activeRouteDomain?.slug === openDomain.slug &&
                      !urlSubParam
                      ? "bg-[#6D28D9] text-white"
                      : "bg-white/10 text-white hover:bg-[#6D28D9]"
                  )}
                >
                  <span>All {openDomain.label}</span>
                  <ChevronRight className="size-3" />
                </Link>

                {openDomain.subcategories.map((sub) => {
                  const isSubHoveredOrActive = activeSubcategory?.slug === sub.slug;
                  const isRouteSub =
                    isExploreRoute &&
                    activeRouteDomain?.slug === openDomain.slug &&
                    slugifyNavSegment(urlSubParam ?? "") === sub.slug;

                  return (
                    <Link
                      key={sub.slug}
                      to={buildFilterUrl({
                        domain: openDomain.slug,
                        subcategory: sub.slug,
                      })}
                      onMouseEnter={() => setActiveSubSlug(sub.slug)}
                      onFocus={() => setActiveSubSlug(sub.slug)}
                      onClick={closeMenuAfterPick}
                      className={cn(
                        "text-xs whitespace-nowrap transition-colors",
                        isRouteSub
                          ? "font-semibold text-[#C4B5FD] underline underline-offset-4"
                          : isSubHoveredOrActive
                            ? "font-semibold text-white"
                            : "font-medium text-slate-300 hover:text-white"
                      )}
                    >
                      {sub.label}
                    </Link>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setOpenDomainSlug(null)}
                aria-label="Close category submenu"
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Dynamic Course Topics Row for Selected/Hovered Subcategory */}
            {activeSubcategory?.topics && activeSubcategory.topics.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/10 pt-2.5">
                <span className="text-[11px] font-medium text-slate-400">
                  Popular in {activeSubcategory.label}:
                </span>
                {activeSubcategory.topics.map((topic) => {
                  const isTopicRoute =
                    isExploreRoute &&
                    slugifyNavSegment(urlTopicParam ?? "") === topic.slug;
                  return (
                    <Link
                      key={topic.slug}
                      to={buildFilterUrl({
                        domain: openDomain.slug,
                        subcategory: activeSubcategory.slug,
                        topic: topic.slug,
                      })}
                      onClick={closeMenuAfterPick}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] whitespace-nowrap transition-colors",
                        isTopicRoute
                          ? "border-[#6D28D9] bg-[#6D28D9] font-semibold text-white"
                          : "border-white/15 bg-white/5 text-slate-200 hover:border-[#C4B5FD] hover:bg-[#6D28D9] hover:text-white"
                      )}
                    >
                      {topic.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
