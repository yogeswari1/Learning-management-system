import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Database,
  FileText,
  Flame,
  Globe,
  GraduationCap,
  Layers,
  PlayCircle,
  Search,
  Shield,
  Sparkles,
  Terminal,
  TrendingUp,
  Trophy,
  Video,
  Workflow,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  PublicCourseCard,
  type PublicCourseCardCourse,
} from "@/components/landing/PublicCourseCard";
import { CourseCarousel } from "@/components/shared/CourseCarousel";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { DEMO_LEARNING_TRACKS } from "@/data/demoPublicCourses";
import {
  fetchPublicCategories,
  type CategoryRecord,
} from "@/lib/categories-api";
import {
  fetchPublicCourses,
  type CourseRecord,
} from "@/lib/courses-api";
import { formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type CatalogLoadState = "loading" | "ready" | "unavailable";
type CourseSortOption = "newest" | "popular" | "highest_rated";

const CORE_CATEGORIES = [
  {
    name: "Python Programming",
    icon: Terminal,
    tileBg: "bg-[#F5F3FF]",
    iconBg: "bg-white text-[#6D28D9]",
  },
  {
    name: "Full Stack Web Development",
    icon: Globe,
    tileBg: "bg-[#EEF2FF]",
    iconBg: "bg-white text-[#4F46E5]",
  },
  {
    name: "Java Development",
    icon: Cpu,
    tileBg: "bg-[#F1F5F9]",
    iconBg: "bg-white text-[#171717]",
  },
  {
    name: "React.js",
    icon: Code2,
    tileBg: "bg-[#EDE9FE]",
    iconBg: "bg-white text-[#6D28D9]",
  },
  {
    name: "Data Science",
    icon: Database,
    tileBg: "bg-[#F0FDF4]",
    iconBg: "bg-white text-[#15803D]",
  },
  {
    name: "Artificial Intelligence",
    icon: BrainCircuit,
    tileBg: "bg-[#F5F3FF]",
    iconBg: "bg-white text-[#6D28D9]",
  },
  {
    name: "Machine Learning",
    icon: Compass,
    tileBg: "bg-[#EEF2FF]",
    iconBg: "bg-white text-[#4F46E5]",
  },
  {
    name: "Cloud Computing",
    icon: Cloud,
    tileBg: "bg-[#F1F5F9]",
    iconBg: "bg-white text-[#171717]",
  },
  {
    name: "AWS",
    icon: Layers,
    tileBg: "bg-[#FFFBEB]",
    iconBg: "bg-white text-[#B45309]",
  },
  {
    name: "DevOps",
    icon: Workflow,
    tileBg: "bg-[#EDE9FE]",
    iconBg: "bg-white text-[#6D28D9]",
  },
  {
    name: "Cybersecurity",
    icon: Shield,
    tileBg: "bg-[#F0FDF4]",
    iconBg: "bg-white text-[#15803D]",
  },
  {
    name: "UI/UX Design",
    icon: Sparkles,
    tileBg: "bg-[#F5F3FF]",
    iconBg: "bg-white text-[#6D28D9]",
  },
] as const;

const FEATURE_STRIP_ITEMS = [
  { label: "Structured Modules", icon: Layers },
  { label: "Focused Video Lessons", icon: Video },
  { label: "Graded Assessments", icon: ClipboardCheck },
  { label: "Applied Assignments", icon: FileText },
  { label: "Verified Certificates", icon: Award },
] as const;

const WHY_LEARN_PILLARS = [
  {
    title: "Structured Learning",
    description:
      "Clear module progression from foundational principles to applied architectural labs.",
    icon: Layers,
  },
  {
    title: "Video Lessons",
    description:
      "Focused HD instruction paired with readable summaries and downloadable reference files.",
    icon: Video,
  },
  {
    title: "Assessments",
    description:
      "Timed quizzes and milestone evaluations verifying retention across every track.",
    icon: ClipboardCheck,
  },
  {
    title: "Assignments",
    description:
      "Practical project deliverables reviewed against clear enterprise evaluation criteria.",
    icon: FileText,
  },
  {
    title: "Progress Tracking",
    description:
      "Real-time completion tracking across enrolled modules inside the Learner Portal.",
    icon: BarChart3,
  },
  {
    title: "Certificates",
    description:
      "Verifiable completion credentials earned automatically once course criteria are met.",
    icon: Award,
  },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Discover",
    description:
      "Explore published skill tracks by category, curriculum depth, and learning goals.",
    icon: Compass,
    tint: "bg-[#F5F3FF]",
    offset: "lg:ml-0",
  },
  {
    number: "02",
    title: "Enroll",
    description:
      "Register as a learner or join an assigned track to unlock structured modules.",
    icon: GraduationCap,
    tint: "bg-[#EEF2FF]",
    offset: "lg:ml-5",
  },
  {
    number: "03",
    title: "Learn",
    description:
      "Complete video lessons and structured resources inside an uncluttered workspace.",
    icon: PlayCircle,
    tint: "bg-[#F1F5F9]",
    offset: "lg:ml-9",
  },
  {
    number: "04",
    title: "Practice",
    description:
      "Test applied mastery through assessments, graded assignments, and checkpoints.",
    icon: ClipboardCheck,
    tint: "bg-[#EDE9FE]",
    offset: "lg:ml-5",
  },
  {
    number: "05",
    title: "Earn Certificates",
    description:
      "Meet completion thresholds and receive verifiable HRX LMS completion credentials.",
    icon: Award,
    tint: "bg-[#F0FDF4]",
    offset: "lg:ml-0",
  },
] as const;

function EmptySectionNotice({
  title,
  description,
  actionLabel,
  actionTo,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
}) {
  return (
    <Card className="border-dashed border-[#CBD5E1] bg-white/90">
      <CardContent className="flex flex-col items-center justify-center space-y-2.5 py-10 text-center">
        <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
          <BookOpen className="size-5" />
        </div>
        <h3 className="font-editorial text-sm font-bold text-[#171717]">
          {title}
        </h3>
        <p className="max-w-lg text-xs leading-relaxed text-[#64748B]">
          {description}
        </p>
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className={cn(
              buttonVariants({ variant: "outline", size: "xs" }),
              "mt-1"
            )}
          >
            {actionLabel}
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

function CourseCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-3"
        >
          <div className="aspect-video w-full animate-pulse rounded-lg bg-slate-100" />
          <div className="space-y-3 p-3 pt-4">
            <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * HRX LMS Editorial Public Landing Page.
 * Pairs modern editorial typography and crisp offset framing with HRX Deep Violet & Cloud Slate color psychology.
 */
export function LandingPage() {
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<CourseSortOption>("newest");
  const [showAllExplore, setShowAllExplore] = useState(false);
  const [selectedCourse, setSelectedCourse] =
    useState<PublicCourseCardCourse | null>(null);

  const [coursesState, setCoursesState] = useState<CatalogLoadState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [apiCategories, setApiCategories] = useState<CategoryRecord[]>([]);

  const categoriesTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchPublicCourses({ page: 1, pageSize: 24 }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setCourses(res.results);
          setCoursesState("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCourses([]);
          setCoursesState("unavailable");
        }
      });

    fetchPublicCategories({ page: 1, pageSize: 30 }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setApiCategories(res.results);
        }
      })
      .catch(() => {
        // Categories API unavailable — category directory remains navigable with demo fallback counts.
      });

    return () => controller.abort();
  }, []);

  const { courses: demoStoreCourses } = useDemoPlatformStore();

  const publishedDemoCourses = useMemo(
    () => demoStoreCourses.filter((c) => c.status === "published"),
    [demoStoreCourses]
  );

  const hasLiveCatalog = coursesState === "ready" && courses.length > 0;
  const isDemoCatalog = coursesState !== "loading" && !hasLiveCatalog;

  const displayCourses = useMemo<PublicCourseCardCourse[]>(
    () =>
      hasLiveCatalog
        ? courses
        : isDemoCatalog
          ? publishedDemoCourses
          : [],
    [courses, hasLiveCatalog, isDemoCatalog, publishedDemoCourses]
  );

  const categoryDirectory = useMemo(() => {
    const seen = new Set<string>();
    const combined: {
      name: string;
      courseCount: number | null;
      icon: typeof Code2;
      tileBg: string;
      iconBg: string;
    }[] = [];

    for (const core of CORE_CATEGORIES) {
      seen.add(core.name.toLowerCase());
      const liveMatch = apiCategories.find(
        (cat) => cat.name.trim().toLowerCase() === core.name.toLowerCase()
      );
      const demoCount = isDemoCatalog
        ? publishedDemoCourses.filter(
            (course) => course.category.toLowerCase() === core.name.toLowerCase()
          ).length
        : null;
      combined.push({
        name: core.name,
        courseCount: hasLiveCatalog
          ? (liveMatch?.course_count ?? null)
          : demoCount,
        icon: core.icon,
        tileBg: core.tileBg,
        iconBg: core.iconBg,
      });
    }

    if (hasLiveCatalog) {
      for (const extra of apiCategories) {
        const normalized = extra.name.trim().toLowerCase();
        if (!seen.has(normalized)) {
          seen.add(normalized);
          combined.push({
            name: extra.name,
            courseCount: extra.course_count ?? null,
            icon: Layers,
            tileBg: "bg-[#F5F3FF]",
            iconBg: "bg-white text-[#6D28D9]",
          });
        }
      }
    }

    return combined;
  }, [apiCategories, hasLiveCatalog, isDemoCatalog, publishedDemoCourses]);

  const filteredExploreCourses = useMemo(() => {
    const needle = catalogSearch.trim().toLowerCase();
    const list = displayCourses.filter((course) => {
      const matchesCategory =
        selectedCategory === "all" ||
        course.category.trim().toLowerCase() ===
          selectedCategory.trim().toLowerCase();
      const matchesSearch =
        !needle ||
        course.title.toLowerCase().includes(needle) ||
        course.description.toLowerCase().includes(needle) ||
        course.category.toLowerCase().includes(needle) ||
        (course.level?.toLowerCase().includes(needle) ?? false);
      return matchesCategory && matchesSearch;
    });

    const sorted = [...list];
    if (sortBy === "highest_rated") {
      sorted.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    } else if (sortBy === "popular") {
      sorted.sort(
        (a, b) =>
          (b.enrollments_count ?? (b.is_trending ? 1 : 0)) -
          (a.enrollments_count ?? (a.is_trending ? 1 : 0))
      );
    } else {
      sorted.sort((a, b) => {
        const aTime = Date.parse(a.created_at ?? a.updated_at ?? "") || 0;
        const bTime = Date.parse(b.created_at ?? b.updated_at ?? "") || 0;
        return bTime - aTime;
      });
    }
    return sorted;
  }, [displayCourses, catalogSearch, selectedCategory, sortBy]);

  const flaggedTrending = displayCourses.filter((c) => c.is_trending);
  const trendingCourses =
    flaggedTrending.length > 0
      ? flaggedTrending.slice(0, 4)
      : [...displayCourses]
          .sort(
            (a, b) => (b.enrollments_count ?? 0) - (a.enrollments_count ?? 0)
          )
          .slice(0, 3);

  const flaggedTopRated = displayCourses.filter((c) => c.is_top_rated);
  const topRatedSource =
    flaggedTopRated.length > 0
      ? flaggedTopRated
      : displayCourses.filter(
          (c) => typeof c.rating === "number" && Number.isFinite(c.rating)
        );
  const topRatedCourses = [...topRatedSource]
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 4);

  const recommendedCourses = hasLiveCatalog ? courses.slice(0, 3) : [];

  const flaggedNew = displayCourses.filter((c) => c.is_new);
  const newlyAddedCourses = (
    flaggedNew.length > 0
      ? flaggedNew
      : [...displayCourses].sort((a, b) => {
          const aTime = Date.parse(a.created_at ?? a.updated_at ?? "") || 0;
          const bTime = Date.parse(b.created_at ?? b.updated_at ?? "") || 0;
          return bTime - aTime;
        })
  ).slice(0, 4);

  const hasActiveFilters =
    Boolean(catalogSearch.trim()) ||
    selectedCategory !== "all" ||
    sortBy !== "newest";

  const visibleExploreCourses =
    showAllExplore || hasActiveFilters
      ? filteredExploreCourses
      : filteredExploreCourses.slice(0, 6);

  const handleCategoryPick = (categoryName: string) => {
    setSelectedCategory(categoryName);
    const el = document.getElementById("explore-all");
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const scrollCategoriesTrack = (direction: "prev" | "next") => {
    const track = categoriesTrackRef.current;
    if (!track) {
      return;
    }
    const distance = Math.max(260, Math.round(track.clientWidth * 0.72));
    track.scrollBy({
      left: direction === "next" ? distance : -distance,
      behavior: "smooth",
    });
  };

  const handleResetFilters = () => {
    setCatalogSearch("");
    setSelectedCategory("all");
    setSortBy("newest");
  };

  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      <SlideOverDrawer
        open={Boolean(selectedCourse)}
        onClose={() => setSelectedCourse(null)}
        title={selectedCourse?.title ?? "Course Details"}
        subtitle={selectedCourse?.category}
        headerBadge={
          selectedCourse ? (
            <Badge variant="brand">
              {selectedCourse.price === 0
                ? "Free"
                : (formatRevenue(
                    selectedCourse.price,
                    selectedCourse.currency
                  ) ?? "—")}
            </Badge>
          ) : undefined
        }
      >
        {selectedCourse && (
          <div className="space-y-4 text-sm">
            {selectedCourse.thumbnail_url ? (
              <img
                src={selectedCourse.thumbnail_url}
                alt={selectedCourse.title}
                className="aspect-video w-full rounded-xl border border-[#E2E8F0] object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F5F3FF] text-[#6D28D9]">
                <BookOpen className="size-10" />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {selectedCourse.level && (
                <Badge variant="outline">{selectedCourse.level}</Badge>
              )}
              {selectedCourse.duration_label && (
                <Badge variant="outline">{selectedCourse.duration_label}</Badge>
              )}
              {selectedCourse.is_demo && (
                <Badge variant="brand">Sample Demo Course</Badge>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#64748B]">
                Course Summary
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#171717]">
                {selectedCourse.description ||
                  "Structured enterprise course modules and assessments."}
              </p>
            </div>

            {(selectedCourse.instructor_name ||
              typeof selectedCourse.rating === "number") && (
              <div className="space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
                {selectedCourse.instructor_name && (
                  <p>
                    <span className="text-[#64748B]">Track Author: </span>
                    <span className="font-semibold text-[#171717]">
                      {selectedCourse.instructor_name}
                    </span>
                  </p>
                )}
                {typeof selectedCourse.rating === "number" && (
                  <p>
                    <span className="text-[#64748B]">Rating: </span>
                    <span className="font-semibold text-[#171717]">
                      {selectedCourse.rating.toFixed(1)}
                      {selectedCourse.reviews_count
                        ? ` (${selectedCourse.reviews_count.toLocaleString()}${selectedCourse.is_demo ? " demo reviews" : ""})`
                        : selectedCourse.is_demo
                          ? " (Demo)"
                          : ""}
                    </span>
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 pt-2">
              <Link
                to="/learn/register"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "w-full border border-[#171717] shadow-[0_2px_0_#171717]"
                )}
              >
                Register as Learner to Enroll
              </Link>
              <Link
                to={`/explore?course=${encodeURIComponent(selectedCourse.id)}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "w-full"
                )}
              >
                Open Full Catalog View
              </Link>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Section 1: Editorial Hero Section matching uploaded reference composition */}
      <section
        id="hero"
        className="relative overflow-hidden bg-[#F8FAFC] pt-10 pb-14 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20"
      >
        {/* Subtle architectural soft-violet corner shape on top right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 hidden h-[86%] w-[36%] rounded-bl-[4rem] bg-[#EDE9FE]/70 lg:block"
        />

        <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Hero Left Column */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-1.5 text-xs font-medium text-[#6D28D9]">
                <Sparkles className="size-3.5" />
                <span>Enterprise Learning Platform</span>
              </div>

              <h1 className="font-editorial text-4xl leading-[1.1] font-bold tracking-[-0.03em] text-[#171717] sm:text-[2.95rem] lg:text-[3.4rem]">
                Find suitable courses from the{" "}
                <span className="inline-flex items-center align-middle">
                  <span className="inline-flex -space-x-1.5 rounded-full border border-[#171717] bg-[#F5F3FF] px-1.5 py-0.5 shadow-[0_2px_0_#171717]">
                    <span className="inline-flex size-6 items-center justify-center rounded-full border border-white bg-[#6D28D9] text-white">
                      <Code2 className="size-3.5" />
                    </span>
                    <span className="inline-flex size-6 items-center justify-center rounded-full border border-white bg-[#171717] text-white">
                      <Award className="size-3.5" />
                    </span>
                  </span>
                </span>{" "}
                best mentors
              </h1>

              <p className="max-w-lg text-base leading-relaxed text-[#64748B]">
                Build durable engineering and business capabilities with
                structured modules, interactive assessments, practical
                assignments, and verifiable completion certificates.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToSection("explore-all")}
                  className="inline-flex items-center gap-2 rounded-lg border-[1.5px] border-[#171717] bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_3px_0_#171717] transition-all hover:-translate-y-0.5 hover:bg-[#5B21B6]"
                >
                  <span>Start learning</span>
                  <ArrowRight className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("platform-spotlight")}
                  className="group inline-flex items-center gap-2.5 text-sm font-semibold text-[#171717] transition-colors hover:text-[#6D28D9]"
                >
                  <span>Explore overview</span>
                  <span className="inline-flex size-8 items-center justify-center rounded-full border border-[#171717]/25 bg-white text-[#171717] transition-all group-hover:border-[#171717] group-hover:bg-[#F5F3FF] group-hover:text-[#6D28D9]">
                    <PlayCircle className="size-4" />
                  </span>
                </button>
              </div>
            </div>

            {/* Hero Right Column — Crisp Layered Portrait Frame */}
            <div className="relative lg:col-span-6">
              <div className="relative mx-auto max-w-[460px]">
                {/* Floating top-left portal indicator badge */}
                <div className="absolute -top-4 -left-4 z-10 hidden items-center gap-2.5 rounded-xl border-[1.5px] border-[#171717] bg-white px-3.5 py-2 shadow-[0_3px_0_#171717] sm:flex">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                    <GraduationCap className="size-4" />
                  </div>
                  <div className="leading-tight">
                    <p className="font-editorial text-xs font-bold text-[#171717]">
                      Dual-Portal LMS
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Super Admin &amp; Learner
                    </p>
                  </div>
                </div>

                {/* Main Mentor Studio Visual */}
                <div className="overflow-hidden rounded-2xl border-[1.5px] border-[#171717] bg-white p-2 shadow-[0_6px_0_#171717]">
                  <img
                    src="/images/hero-mentor.jpg"
                    alt="HRX LMS structured mentorship and guided technical workshop"
                    className="aspect-[4/4.3] w-full rounded-xl object-cover object-top"
                  />
                </div>

                {/* Floating bottom-left workshop info pill */}
                <div className="mt-4 flex items-center gap-3 rounded-xl border-[1.5px] border-[#171717] bg-white px-4 py-3 shadow-[0_4px_0_#171717] sm:absolute sm:-bottom-5 sm:-left-6 sm:mt-0 sm:max-w-[270px]">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-xs font-bold text-white">
                    <Award className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-editorial truncate text-xs font-bold text-[#171717]">
                      {isDemoCatalog
                        ? `${displayCourses.length} Sample Tracks Ready`
                        : "Structured Role Tracks"}
                    </p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      Modules, quizzes &amp; certificates
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Compact Editorial Feature Ribbon */}
      <section className="border-y border-[#E2E8F0] bg-white py-5">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6">
            {FEATURE_STRIP_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-2.5 text-sm font-medium text-[#171717]"
                >
                  <span className="inline-flex size-8 items-center justify-center rounded-full border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                    <Icon className="size-4" />
                  </span>
                  <span className="font-editorial text-sm font-semibold">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: Explore Course Categories — Pastel Editorial Tiles + Controls */}
      <section id="categories" className="bg-[#F8FAFC] py-14 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-4">
              <h2 className="font-editorial text-2xl leading-tight font-bold tracking-[-0.025em] text-[#171717] sm:text-[2rem]">
                Explore course categories
              </h2>
              <p className="text-sm leading-relaxed text-[#64748B]">
                Pick any of the {categoryDirectory.length} specialized tracks to
                filter courses below.
              </p>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => scrollCategoriesTrack("prev")}
                  aria-label="Scroll course categories left"
                  className="inline-flex size-9 items-center justify-center rounded-full border border-[#171717]/25 bg-white text-[#171717] transition-all hover:border-[#171717] hover:bg-[#F5F3FF] hover:shadow-[0_2px_0_#171717]"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCategoriesTrack("next")}
                  aria-label="Scroll course categories right"
                  className="inline-flex size-9 items-center justify-center rounded-full border border-[#171717]/25 bg-white text-[#171717] transition-all hover:border-[#171717] hover:bg-[#F5F3FF] hover:shadow-[0_2px_0_#171717]"
                >
                  <ChevronRight className="size-4" />
                </button>
                {selectedCategory !== "all" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setSelectedCategory("all")}
                    className="ml-1"
                  >
                    Show All Categories
                  </Button>
                )}
              </div>
            </div>

            <div className="min-w-0 lg:col-span-8">
              <div
                ref={categoriesTrackRef}
                className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2"
              >
                {categoryDirectory.map((item, idx) => {
                  const Icon = item.icon;
                  const isSelected =
                    selectedCategory.toLowerCase() === item.name.toLowerCase();
                  const isLeadTile =
                    selectedCategory === "all" && idx === 0;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleCategoryPick(item.name)}
                      aria-pressed={isSelected}
                      className={cn(
                        "group flex h-[154px] w-[178px] shrink-0 snap-start flex-col justify-between rounded-xl border p-4 text-left transition-all duration-200",
                        item.tileBg,
                        isSelected || isLeadTile
                          ? "border-[1.5px] border-[#171717] shadow-[0_4px_0_#171717]"
                          : "border-[#E2E8F0] hover:-translate-y-0.5 hover:border-[#171717] hover:shadow-[0_4px_0_#171717]"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex size-9 items-center justify-center rounded-full border border-[#E2E8F0] shadow-2xs transition-colors",
                          isSelected
                            ? "border-[#171717] bg-[#6D28D9] text-white"
                            : item.iconBg
                        )}
                      >
                        <Icon className="size-4" />
                      </span>

                      <div className="space-y-0.5">
                        <p className="font-editorial line-clamp-2 text-sm leading-snug font-bold text-[#171717]">
                          {item.name}
                        </p>
                        <p className="text-[11px] font-medium text-[#64748B]">
                          {item.courseCount !== null
                            ? `${item.courseCount} ${isDemoCatalog ? "demo " : ""}${
                                item.courseCount === 1 ? "course" : "courses"
                              }`
                            : "Explore track"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Platform Learning Spotlight — Editorial Layered Media Showcase */}
      <section id="platform-spotlight" className="bg-[#F8FAFC] py-10 sm:py-14">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-8 max-w-2xl space-y-2 text-center">
            <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717] sm:text-[2.15rem]">
              Inside the HRX learning workspace
            </h2>
            <p className="text-sm leading-relaxed text-[#64748B]">
              Experience structured course navigation, focused lesson viewing,
              and clean progress milestones built for teams and independent
              learners.
            </p>
          </div>

          <div className="relative">
            {/* Layered top workspace photo */}
            <div className="relative z-10 mx-auto max-w-[780px] overflow-hidden rounded-2xl border-[1.5px] border-[#171717] bg-white p-1.5 shadow-[0_6px_0_#171717]">
              <img
                src="/images/demo-workspace.jpg"
                alt="Learner engaging with interactive engineering coursework on laptop"
                className="aspect-video w-full rounded-xl object-cover"
              />
            </div>

            {/* Layered soft-violet summary band directly underneath */}
            <div className="-mt-12 rounded-2xl border border-[#DDD6FE] bg-[#EDE9FE]/85 px-6 pt-20 pb-8 sm:px-10">
              <div className="grid items-center gap-6 md:grid-cols-12">
                <div className="space-y-3 md:col-span-6">
                  <p className="font-editorial text-xl leading-snug font-bold text-[#171717]">
                    Structured skill tracks built for real-world mastery across
                    two focused portals.
                  </p>
                  <div className="pt-1">
                    <Link
                      to="/learn/register"
                      className="inline-flex items-center gap-2 rounded-lg border-[1.5px] border-[#171717] bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-[0_3px_0_#171717] transition-all hover:bg-[#5B21B6]"
                    >
                      <span>Start as a Learner</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="space-y-4 md:col-span-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[#DDD6FE] bg-white/90 p-3.5">
                      <p className="font-editorial text-2xl font-bold text-[#171717] tabular-nums">
                        {displayCourses.length}
                      </p>
                      <p className="text-xs font-medium text-[#64748B]">
                        {isDemoCatalog
                          ? "Sample demo courses"
                          : "Published courses"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#DDD6FE] bg-white/90 p-3.5">
                      <p className="font-editorial text-2xl font-bold text-[#171717] tabular-nums">
                        {categoryDirectory.length}
                      </p>
                      <p className="text-xs font-medium text-[#64748B]">
                        Specialized domain tracks
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#171717]/15 bg-white px-4 py-2 text-xs font-medium text-[#171717] shadow-2xs">
                    <CheckCircle2 className="size-3.5 shrink-0 text-[#6D28D9]" />
                    <span>
                      Modules, timed assessments &amp; verifiable certificates
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Browse Our Courses / Explore All Courses — 3-Column Editorial Grid */}
      <section
        id="explore-all"
        className="border-y border-[#E2E8F0] bg-[#F8FAFC] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717] sm:text-[2.1rem]">
                  Explore All Courses
                </h2>
                {isDemoCatalog && (
                  <Badge variant="brand">Sample Demo Catalog</Badge>
                )}
                {hasLiveCatalog && <Badge variant="brand">Live Catalog</Badge>}
              </div>
              <p className="text-sm text-[#64748B]">
                {isDemoCatalog
                  ? `Showing ${filteredExploreCourses.length} of ${displayCourses.length} frontend sample demo courses across 12 categories.`
                  : "Search, filter by category, and sort published courses across teams."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="text-xs font-semibold text-[#64748B] hover:text-[#171717]"
                >
                  <X className="size-3.5" />
                  <span>Reset Filters</span>
                </Button>
              )}
              <Link
                to="/explore"
                className="inline-flex items-center gap-2 rounded-lg border-[1.5px] border-[#171717] bg-[#171717] px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-[#6D28D9]"
              >
                <span>View All Courses</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>

          <div className="mb-7 grid gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="search"
                aria-label="Search all courses"
                placeholder="Search by course title, skill, level, or category..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="bg-[#F8FAFC] pr-9 pl-9 focus-visible:bg-white"
              />
              {catalogSearch && (
                <button
                  type="button"
                  aria-label="Clear catalog search"
                  onClick={() => setCatalogSearch("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#64748B] hover:text-[#171717]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="md:col-span-4">
              <Select
                aria-label="Filter courses by category"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="all">All Categories</option>
                {categoryDirectory.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CourseSortOption)}
              >
                <option value="newest">Sort: Newest</option>
                <option value="popular">Sort: Popular</option>
                <option value="highest_rated">Sort: Highest Rated</option>
              </Select>
            </div>
          </div>

          {coursesState === "loading" ? (
            <CourseCardsSkeleton count={6} />
          ) : visibleExploreCourses.length === 0 ? (
            <EmptySectionNotice
              title={
                catalogSearch || selectedCategory !== "all"
                  ? "No courses match your filter"
                  : "No published courses available yet"
              }
              description={
                catalogSearch || selectedCategory !== "all"
                  ? "Reset your search text or category filter to inspect the full course lineup."
                  : "Published courses created by a Super Admin will appear in this marketplace automatically."
              }
            />
          ) : (
            <>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {visibleExploreCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </div>

              {!hasActiveFilters && filteredExploreCourses.length > 6 && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllExplore((prev) => !prev)}
                    className="inline-flex items-center gap-2 rounded-lg border-[1.5px] border-[#171717] bg-white px-5 py-2.5 text-xs font-semibold text-[#171717] shadow-[0_3px_0_#171717] transition-all hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                  >
                    <span>
                      {showAllExplore
                        ? "Show Featured 6 Courses"
                        : `Show All ${filteredExploreCourses.length} Courses`}
                    </span>
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Section 6: Why Learn with HRX LMS? — Soft Violet Band with Crisp White Cards */}
      <section
        id="why-learn"
        className="border-b border-[#DDD6FE]/70 bg-[#F5F3FF] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-2xl space-y-2.5 text-center">
            <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717] sm:text-[2.15rem]">
              Built for deep mastery across teams
            </h2>
            <p className="text-sm leading-relaxed text-[#64748B]">
              Every course is organized around clear learning outcomes:
              sequenced modules, media lessons, assessments, and verifiable
              credentials.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_LEARN_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-[#DDD6FE] bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#171717] hover:shadow-[0_4px_0_#171717]"
                >
                  <div className="mb-4 inline-flex size-10 items-center justify-center rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="font-editorial text-base font-bold text-[#171717]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 7: How It Works — Circular Studio Portrait + Staggered Pastel Steps */}
      <section
        id="how-it-works"
        className="border-b border-[#E2E8F0] bg-white py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Circular Studio Composition */}
            <div className="relative lg:col-span-5">
              <div className="relative mx-auto max-w-[360px]">
                {/* Dashed subtle orbit ring */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4 rounded-full border border-dashed border-[#DDD6FE]"
                />

                <div className="overflow-hidden rounded-full border-[1.5px] border-[#171717] bg-[#F5F3FF] p-2 shadow-[0_5px_0_#171717]">
                  <img
                    src="/images/how-it-works-learner.jpg"
                    alt="Engineer completing structured modules and certifications in HRX LMS"
                    className="aspect-square w-full rounded-full object-cover"
                  />
                </div>

                {/* Top-right floating milestone badge */}
                <div className="mt-4 flex items-center gap-2 rounded-xl border-[1.5px] border-[#171717] bg-white px-3.5 py-2 shadow-[0_3px_0_#171717] sm:absolute sm:top-4 sm:-right-6 sm:mt-0">
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="size-3.5" />
                  </span>
                  <div className="leading-tight">
                    <p className="font-editorial text-xs font-bold text-[#171717]">
                      Track Completed
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      Certificate ready
                    </p>
                  </div>
                </div>

                {/* Bottom-right floating track pill */}
                <div className="mt-3 rounded-xl border-[1.5px] border-[#171717] bg-white px-4 py-2.5 shadow-[0_3px_0_#171717] sm:absolute sm:-right-4 sm:bottom-4 sm:mt-0">
                  <p className="font-editorial text-xs font-bold text-[#171717]">
                    5-Stage Workflow
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Discover to certified credential
                  </p>
                </div>
              </div>
            </div>

            {/* Right Staggered Pastel Steps */}
            <div className="space-y-5 lg:col-span-7">
              <div className="space-y-1.5">
                <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717] sm:text-[2.1rem]">
                  How it works in 5 simple steps
                </h2>
                <p className="text-sm text-[#64748B]">
                  A straightforward journey taking learners from course
                  discovery to verified completion credentials.
                </p>
              </div>

              <div className="space-y-3">
                {HOW_IT_WORKS_STEPS.map((step) => {
                  const Icon = step.icon;
                  return (
                    <div
                      key={step.number}
                      className={cn(
                        "flex items-start gap-3.5 rounded-xl border border-[#171717]/15 p-4 transition-all hover:border-[#171717] hover:shadow-[0_3px_0_#171717]",
                        step.tint,
                        step.offset
                      )}
                    >
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-[#171717]/15 bg-white text-xs font-bold text-[#6D28D9] tabular-nums">
                        {step.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-editorial text-sm font-bold text-[#171717]">
                            {step.title}
                          </h3>
                          <Icon className="size-4 text-[#6D28D9]" />
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 8: Trending, Highest Rated & Freshly Published Carousels */}
      <section
        id="trending"
        className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1280px] space-y-14 px-4 sm:px-6 lg:px-8">
          <div>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-0.5 text-xs font-semibold text-[#6D28D9]">
                    <Flame className="size-3.5" />
                    <span>Trending Courses</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="outline">Demo Engagement Metrics</Badge>
                  )}
                </div>
                <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717]">
                  Trending Now Across Teams
                </h2>
                <p className="text-sm text-[#64748B]">
                  {isDemoCatalog
                    ? "High-momentum sample courses with clearly marked demo team engagement activity."
                    : "Most active published courses across the organization."}
                </p>
              </div>
              <Link
                to="/explore?sort=popular"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#6D28D9] hover:underline"
              >
                <span>View popular</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>

            {coursesState === "loading" ? (
              <CourseCardsSkeleton count={3} />
            ) : trendingCourses.length > 0 ? (
              <CourseCarousel
                title="Featured Trending Row"
                ariaLabel="Trending courses carousel"
              >
                {trendingCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    showTrendingBadge
                    showDemoEngagement={isDemoCatalog}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </CourseCarousel>
            ) : (
              <EmptySectionNotice
                title="No trending courses available yet"
                description="Trending courses populate directly from published course records returned by the backend API."
              />
            )}
          </div>

          <div id="top-rated">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-0.5 text-xs font-semibold text-[#6D28D9]">
                    <Trophy className="size-3.5" />
                    <span>Top-Rated Selection</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="outline">Sample / Demo Ratings</Badge>
                  )}
                </div>
                <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717]">
                  Highest Rated by Verified Reviews
                </h2>
              </div>
              <Link
                to="/explore?sort=highest_rated"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#6D28D9] hover:underline"
              >
                <span>Sort by rating</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>

            {coursesState === "loading" ? (
              <CourseCardsSkeleton count={3} />
            ) : topRatedCourses.length > 0 ? (
              <CourseCarousel
                title="Top-Rated Picks"
                ariaLabel="Top-rated courses carousel"
              >
                {topRatedCourses.map((course, idx) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    showRanking
                    rankIndex={idx + 1}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </CourseCarousel>
            ) : (
              <EmptySectionNotice
                title="No course ratings or reviews recorded yet"
                description="Verified learner ratings and review counts appear here once course feedback data is returned by the backend."
              />
            )}
          </div>

          <div id="newly-added">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-0.5 text-xs font-semibold text-[#6D28D9]">
                    <Sparkles className="size-3.5" />
                    <span>New Catalog Additions</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="outline">Sample Release Labels</Badge>
                  )}
                </div>
                <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717]">
                  Freshly Published Releases
                </h2>
                <p className="text-sm text-[#64748B]">
                  {isDemoCatalog
                    ? "Recently added sample courses featuring New badges and demo release timestamps."
                    : "Most recently published courses across the platform."}
                </p>
              </div>
              <Link
                to="/explore?sort=newest"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#6D28D9] hover:underline"
              >
                <span>See newest courses</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>

            {coursesState === "loading" ? (
              <CourseCardsSkeleton count={3} />
            ) : newlyAddedCourses.length > 0 ? (
              <CourseCarousel
                title="Latest Releases"
                ariaLabel="Freshly published courses carousel"
              >
                {newlyAddedCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    showNewBadge
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </CourseCarousel>
            ) : (
              <EmptySectionNotice
                title="No newly published courses yet"
                description="Recently published courses appear here as soon as they are created and published."
              />
            )}
          </div>
        </div>
      </section>

      {/* Section 9: Recommended Starting Tracks & Popular Learning Topics — Crisp Offset Editorial Cards */}
      <section className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1280px] space-y-14 px-4 sm:px-6 lg:px-8">
          <div id="recommended">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-0.5 text-xs font-semibold text-[#6D28D9]">
                    <TrendingUp className="size-3.5" />
                    <span>Structured Pathways</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="brand">Demo Starting Tracks</Badge>
                  )}
                </div>
                <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717]">
                  Recommended Starting Tracks
                </h2>
                <p className="text-sm text-[#64748B]">
                  {isDemoCatalog
                    ? "Curated role-based sample learning tracks bundling foundational and applied courses. Personalized paths activate after learner sign-in."
                    : "General public recommendations from available catalog offerings. Personalized tracks activate after learner sign-in."}
                </p>
              </div>
            </div>

            {coursesState === "loading" ? (
              <CourseCardsSkeleton count={2} />
            ) : hasLiveCatalog && recommendedCourses.length > 0 ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {recommendedCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </div>
            ) : isDemoCatalog ? (
              <div className="grid gap-6 md:grid-cols-2">
                {DEMO_LEARNING_TRACKS.map((track) => {
                  const trackCourses = track.course_ids
                    .map((id) => publishedDemoCourses.find((c) => c.id === id))
                    .filter((c): c is NonNullable<typeof c> => Boolean(c));
                  return (
                    <div
                      key={track.id}
                      className="overflow-hidden rounded-xl border-[1.5px] border-[#171717] bg-white p-6 shadow-[0_4px_0_#171717] transition-all hover:-translate-y-0.5"
                    >
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge variant="brand">Demo Starter Track</Badge>
                          <span className="text-xs font-medium text-[#64748B]">
                            {track.level_range} • {track.total_duration_label}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-editorial text-lg font-bold text-[#171717]">
                            {track.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-[#64748B]">
                            {track.subtitle}
                          </p>
                        </div>

                        <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                          <p className="text-[11px] font-bold text-[#6D28D9]">
                            Included Courses ({trackCourses.length})
                          </p>
                          <ul className="space-y-2">
                            {trackCourses.map((course, index) => (
                              <li key={course.id}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedCourse(course)}
                                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-left transition-colors hover:border-[#171717] hover:bg-[#F5F3FF]"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-[11px] font-bold text-white">
                                      {index + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-bold text-[#171717]">
                                        {course.title}
                                      </p>
                                      <p className="text-[11px] text-[#64748B]">
                                        {course.category} • {course.level} •{" "}
                                        {course.duration_label}
                                      </p>
                                    </div>
                                  </div>
                                  <ArrowRight className="size-3.5 shrink-0 text-[#6D28D9]" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex items-start gap-2 text-xs text-[#64748B]">
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                          <span>{track.target_outcome}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptySectionNotice
                title="General course recommendations pending published catalog"
                description="Published courses from PostgreSQL will populate general catalog recommendations automatically."
              />
            )}
          </div>

          <div
            id="popular-topics"
            className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 sm:p-8"
          >
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2 className="font-editorial text-xl font-bold tracking-[-0.02em] text-[#171717]">
                  Popular Learning Topics
                </h2>
                <p className="text-xs text-[#64748B]">
                  Jump directly into high-demand engineering and product skills.
                </p>
              </div>
              <Link
                to="/explore"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:underline"
              >
                <span>Browse full catalog</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {[
                "Python",
                "React.js",
                "TypeScript",
                "Django",
                "AWS",
                "Kubernetes",
                "LLM Engineering",
                "Machine Learning",
                "Data Science",
                "Cybersecurity",
                "UI/UX Design",
                "Java Spring",
              ].map((topic) => (
                <Link
                  key={topic}
                  to={`/explore?search=${encodeURIComponent(topic)}`}
                  className="inline-flex items-center rounded-full border border-[#171717]/20 bg-white px-4 py-2 text-xs font-semibold text-[#171717] transition-all hover:border-[#171717] hover:bg-[#F5F3FF] hover:text-[#6D28D9] hover:shadow-[0_2px_0_#171717]"
                >
                  {topic}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 10: Pre-Footer Editorial CTA Band */}
      <section className="border-t border-[#DDD6FE] bg-[#EDE9FE]/70 py-14 sm:py-16">
        <div className="mx-auto max-w-[900px] px-4 text-center sm:px-6 lg:px-8">
          <div className="mx-auto mb-4 inline-flex size-11 items-center justify-center rounded-full border-[1.5px] border-[#171717] bg-white text-[#6D28D9] shadow-[0_2px_0_#171717]">
            <Sparkles className="size-5" />
          </div>
          <h2 className="font-editorial text-2xl font-bold tracking-[-0.025em] text-[#171717] sm:text-[2.2rem]">
            Unlock your potential with HRX LMS
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#64748B]">
            Explore published tracks, monitor milestone mastery, and earn
            verifiable certifications in one focused enterprise platform.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/learn/register"
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#171717] bg-[#6D28D9] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_3px_0_#171717] transition-all hover:-translate-y-0.5 hover:bg-[#5B21B6]"
            >
              <span>Create Learner Account</span>
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#171717] bg-white px-5 py-2.5 text-xs font-semibold text-[#171717] shadow-[0_3px_0_#171717] transition-all hover:-translate-y-0.5 hover:bg-[#F5F3FF]"
            >
              <span>Browse Catalog</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#171717] bg-white px-5 py-2.5 text-xs font-semibold text-[#171717] shadow-[0_3px_0_#171717] transition-all hover:-translate-y-0.5 hover:bg-[#F5F3FF]"
            >
              <span>Portal Login</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
