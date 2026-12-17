import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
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
  Star,
  Terminal,
  TrendingUp,
  Trophy,
  Video,
  Workflow,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import {
  PublicCourseCard,
  type PublicCourseCardCourse,
} from "@/components/landing/PublicCourseCard";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  DEMO_LEARNING_TRACKS,
  DEMO_PUBLIC_COURSES,
} from "@/data/demoPublicCourses";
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
  { name: "Python Programming", icon: Terminal },
  { name: "Full Stack Web Development", icon: Globe },
  { name: "Java Development", icon: Cpu },
  { name: "React.js", icon: Code2 },
  { name: "Data Science", icon: Database },
  { name: "Artificial Intelligence", icon: BrainCircuit },
  { name: "Machine Learning", icon: Compass },
  { name: "Cloud Computing", icon: Cloud },
  { name: "AWS", icon: Layers },
  { name: "DevOps", icon: Workflow },
  { name: "Cybersecurity", icon: Shield },
  { name: "UI/UX Design", icon: Sparkles },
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
  },
  {
    number: "02",
    title: "Enroll",
    description:
      "Register as a learner or join an assigned track to unlock structured modules.",
    icon: GraduationCap,
  },
  {
    number: "03",
    title: "Learn",
    description:
      "Complete video lessons and structured resources inside an uncluttered workspace.",
    icon: PlayCircle,
  },
  {
    number: "04",
    title: "Practice",
    description:
      "Test applied mastery through assessments, graded assignments, and checkpoints.",
    icon: ClipboardCheck,
  },
  {
    number: "05",
    title: "Earn Certificates",
    description:
      "Meet completion thresholds and receive verifiable HRX LMS completion credentials.",
    icon: Award,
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
        <h3 className="text-sm font-bold text-[#171717]">{title}</h3>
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
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white"
        >
          <div className="aspect-video w-full animate-pulse bg-slate-100" />
          <div className="space-y-3 p-5">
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
 * Original HRX LMS Public Marketplace Landing Page.
 * Designed independently from Vertex Learn with daylight editorial split hero,
 * architectural studio mosaic, category marketplace explorer, and zero fabricated course data.
 */
export function LandingPage() {
  const navigate = useNavigate();

  const [heroSearch, setHeroSearch] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<CourseSortOption>("newest");
  const [selectedCourse, setSelectedCourse] =
    useState<PublicCourseCardCourse | null>(null);

  const [coursesState, setCoursesState] = useState<CatalogLoadState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [apiCategories, setApiCategories] = useState<CategoryRecord[]>([]);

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

  const hasLiveCatalog = coursesState === "ready" && courses.length > 0;
  const isDemoCatalog = coursesState !== "loading" && !hasLiveCatalog;

  const displayCourses = useMemo<PublicCourseCardCourse[]>(
    () =>
      hasLiveCatalog
        ? courses
        : isDemoCatalog
          ? DEMO_PUBLIC_COURSES
          : [],
    [courses, hasLiveCatalog, isDemoCatalog]
  );

  const categoryDirectory = useMemo(() => {
    const seen = new Set<string>();
    const combined: {
      name: string;
      courseCount: number | null;
      icon: typeof Code2;
    }[] = [];

    for (const core of CORE_CATEGORIES) {
      seen.add(core.name.toLowerCase());
      const liveMatch = apiCategories.find(
        (cat) => cat.name.trim().toLowerCase() === core.name.toLowerCase()
      );
      const demoCount = isDemoCatalog
        ? DEMO_PUBLIC_COURSES.filter(
            (course) => course.category.toLowerCase() === core.name.toLowerCase()
          ).length
        : null;
      combined.push({
        name: core.name,
        courseCount: hasLiveCatalog
          ? (liveMatch?.course_count ?? null)
          : demoCount,
        icon: core.icon,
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
          });
        }
      }
    }

    return combined;
  }, [apiCategories, hasLiveCatalog, isDemoCatalog]);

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

  const handleHeroSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = heroSearch.trim();
    if (!trimmed) {
      navigate("/explore");
      return;
    }
    navigate(`/explore?search=${encodeURIComponent(trimmed)}`);
  };

  const handleCategoryPick = (categoryName: string) => {
    setSelectedCategory(categoryName);
    const el = document.getElementById("explore-all");
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth" });
    }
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
                  "w-full"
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

      {/* 1. Signature Daylight Split Hero + Learning Studio Mosaic */}
      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-gradient-to-b from-white via-[#F8FAFC] to-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(109,40,217,0.11)_0%,rgba(109,40,217,0)_70%)]"
        />

        <div className="relative mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left: Editorial Value Prop + Search + CTAs */}
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-1.5 text-xs font-semibold text-[#6D28D9]">
                <span className="size-2 rounded-full bg-[#6D28D9]" />
                <span>Career-Ready Enterprise Learning Marketplace</span>
              </div>

              <h1 className="text-3xl leading-[1.12] font-extrabold tracking-tight text-[#171717] sm:text-5xl">
                Build real engineering &amp; business mastery that{" "}
                <span className="text-[#6D28D9]">accelerates your career.</span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#64748B]">
                HRX LMS combines structured video modules, evaluated assessments,
                applied assignments, and verifiable certificates inside a clean
                dual-portal platform.
              </p>

              {/* Prominent Hero Course Search Bar */}
              <form
                onSubmit={handleHeroSearchSubmit}
                className="flex flex-col gap-2.5 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
                  <Input
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="What skill do you want to master next?"
                    aria-label="Hero search courses"
                    className="h-10 border-transparent bg-transparent pl-9 shadow-none focus-visible:ring-0"
                  />
                </div>
                <button
                  type="submit"
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" }),
                    "shrink-0"
                  )}
                >
                  <Search className="size-4" />
                  <span>Search Courses</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/explore"
                  className={cn(
                    buttonVariants({ variant: "default", size: "lg" })
                  )}
                >
                  <span>Explore Courses</span>
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  to="/learn/register"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "bg-white"
                  )}
                >
                  Get Started Free
                </Link>
                <Link
                  to="/login"
                  className="px-2 text-sm font-semibold text-[#64748B] transition-colors hover:text-[#6D28D9]"
                >
                  Portal Login &rarr;
                </Link>
              </div>
            </div>

            {/* Right: Original Layered HRX Learning Studio Visual Composition */}
            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-xl rounded-3xl border border-[#E2E8F0] bg-gradient-to-br from-[#F5F3FF] via-white to-[#EEF2FF] p-6 shadow-lg sm:p-8">
                {/* Main Studio Blueprint Card */}
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-[#6D28D9] text-white">
                        <PlayCircle className="size-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#171717]">
                          HRX Learning Track Blueprint
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Curriculum &bull; Practice &bull; Verification
                        </p>
                      </div>
                    </div>
                    <Badge variant="brand">2-Portal Sync</Badge>
                  </div>

                  {/* Visual Stage Preview SVG + Track Milestones */}
                  <div className="mt-4 grid gap-4 sm:grid-cols-12">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-[#DDD6FE] bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] p-5 text-white sm:col-span-5">
                      <svg
                        viewBox="0 0 120 90"
                        className="h-20 w-28"
                        fill="none"
                        aria-hidden="true"
                      >
                        <rect
                          x="8"
                          y="10"
                          width="104"
                          height="70"
                          rx="10"
                          fill="rgba(255,255,255,0.12)"
                          stroke="rgba(255,255,255,0.35)"
                          strokeWidth="2"
                        />
                        <circle
                          cx="60"
                          cy="45"
                          r="16"
                          fill="rgba(255,255,255,0.22)"
                        />
                        <path d="M55 37L70 45L55 53V37Z" fill="#FFFFFF" />
                      </svg>
                      <span className="mt-2 text-[11px] font-semibold tracking-wide text-[#EDE9FE]">
                        Modular Video Player
                      </span>
                    </div>

                    <div className="space-y-2.5 sm:col-span-7">
                      <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs">
                        <CheckCircle2 className="size-4 shrink-0 text-[#16A34A]" />
                        <span className="font-semibold text-[#171717]">
                          1. Sequenced Video &amp; PDF Modules
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs">
                        <ClipboardCheck className="size-4 shrink-0 text-[#6D28D9]" />
                        <span className="font-semibold text-[#171717]">
                          2. Timed Quizzes &amp; Assignments
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs">
                        <Award className="size-4 shrink-0 text-[#6D28D9]" />
                        <span className="font-semibold text-[#171717]">
                          3. Verifiable Completion Certificate
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Architectural Split Pills */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                      <Shield className="size-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#171717]">
                        Super Admin Portal
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Catalog, learners &amp; governance
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                      <GraduationCap className="size-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#171717]">
                        Learner Portal
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Enrolled courses &amp; progress
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Browse by Category */}
      <section
        id="categories"
        className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-14"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                Subject Tracks
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#171717]">
                Browse by Category
              </h2>
              <p className="text-sm text-[#64748B]">
                Select any of the {categoryDirectory.length} specialized technology
                tracks to filter the catalog below.
              </p>
            </div>
            {selectedCategory !== "all" && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => setSelectedCategory("all")}
              >
                Show All Categories
              </Button>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {categoryDirectory.map((item) => {
              const Icon = item.icon;
              const isSelected =
                selectedCategory.toLowerCase() === item.name.toLowerCase();
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleCategoryPick(item.name)}
                  aria-pressed={isSelected}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl border p-4 text-left transition-all",
                    isSelected
                      ? "border-[#6D28D9] bg-[#F5F3FF] shadow-xs"
                      : "border-[#E2E8F0] bg-white hover:border-[#DDD6FE] hover:shadow-xs"
                  )}
                >
                  <div
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-lg border transition-colors",
                      isSelected
                        ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                        : "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] group-hover:bg-[#6D28D9] group-hover:text-white"
                    )}
                  >
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm leading-snug font-bold text-[#171717]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#64748B]">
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
      </section>

      {/* Section 1: Explore All Courses */}
      <section
        id="explore-all"
        className="border-b border-[#E2E8F0] bg-white py-14"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                  Complete Catalog
                </p>
                {isDemoCatalog && (
                  <Badge variant="brand">Sample Demo Catalog</Badge>
                )}
                {hasLiveCatalog && <Badge variant="brand">Live Catalog</Badge>}
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#171717]">
                Explore All Courses
              </h2>
              <p className="text-sm text-[#64748B]">
                {isDemoCatalog
                  ? `Showing ${filteredExploreCourses.length} of ${displayCourses.length} frontend sample demo courses across 12 categories.`
                  : "Search, filter by category, and sort live published courses."}
              </p>
            </div>

            <Link
              to="/explore"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "shrink-0 border-[#DDD6FE] text-[#6D28D9] hover:bg-[#F5F3FF]"
              )}
            >
              <span>View All Courses</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mb-6 grid gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="search"
                aria-label="Search all courses"
                placeholder="Search by course title, skill, level, or category..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="bg-white pr-9 pl-9"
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
            <CourseCardsSkeleton count={4} />
          ) : filteredExploreCourses.length === 0 ? (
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
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredExploreCourses.map((course) => (
                <PublicCourseCard
                  key={course.id}
                  course={course}
                  onSelectCourse={setSelectedCourse}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Trending Now Across Teams */}
      <section
        id="trending"
        className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-14"
      >
        <div className="mx-auto max-w-[1440px] space-y-14 px-4 sm:px-6 lg:px-8">
          <div>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                    <Flame className="size-3.5" />
                    <span>Trending Courses</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="outline">Demo Engagement Metrics</Badge>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#171717]">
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
              <CourseCardsSkeleton count={4} />
            ) : trendingCourses.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                {trendingCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    showTrendingBadge
                    showDemoEngagement={isDemoCatalog}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </div>
            ) : (
              <EmptySectionNotice
                title="No trending courses available yet"
                description="Trending courses populate directly from published course records returned by the backend API."
              />
            )}
          </div>

          {/* Section 3: Highest Rated by Verified Reviews */}
          <div id="top-rated">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                    <Trophy className="size-3.5" />
                    <span>Top-Rated Selection</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="outline">Sample / Demo Ratings</Badge>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#171717]">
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
              <CourseCardsSkeleton count={4} />
            ) : topRatedCourses.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                {topRatedCourses.map((course, idx) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    showRanking
                    rankIndex={idx + 1}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </div>
            ) : (
              <EmptySectionNotice
                title="No course ratings or reviews recorded yet"
                description="Verified learner ratings and review counts appear here once course feedback data is returned by the backend."
              />
            )}
          </div>
        </div>
      </section>

      {/* Section 4 & 5: Recommended Starting Tracks & Freshly Published Releases */}
      <section className="border-b border-[#E2E8F0] bg-white py-14">
        <div className="mx-auto max-w-[1440px] space-y-14 px-4 sm:px-6 lg:px-8">
          <div id="recommended">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                    <TrendingUp className="size-3.5" />
                    <span>Structured Pathways</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="brand">Demo Starting Tracks</Badge>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#171717]">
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
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {recommendedCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </div>
            ) : isDemoCatalog ? (
              <div className="grid gap-5 md:grid-cols-2">
                {DEMO_LEARNING_TRACKS.map((track) => {
                  const trackCourses = track.course_ids
                    .map((id) => DEMO_PUBLIC_COURSES.find((c) => c.id === id))
                    .filter((c): c is NonNullable<typeof c> => Boolean(c));
                  return (
                    <Card
                      key={track.id}
                      className="overflow-hidden border-[#E2E8F0] bg-[#F8FAFC] transition-all hover:border-[#DDD6FE] hover:bg-white hover:shadow-md"
                    >
                      <CardContent className="space-y-4 p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge variant="brand">Demo Starter Track</Badge>
                          <span className="text-xs font-semibold text-[#64748B]">
                            {track.level_range} • {track.total_duration_label}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-lg font-extrabold text-[#171717]">
                            {track.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-[#64748B]">
                            {track.subtitle}
                          </p>
                        </div>

                        <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                          <p className="text-[11px] font-bold tracking-wide text-[#6D28D9] uppercase">
                            Included Courses ({trackCourses.length})
                          </p>
                          <ul className="space-y-2">
                            {trackCourses.map((course, index) => (
                              <li key={course.id}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedCourse(course)}
                                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left transition-colors hover:border-[#DDD6FE] hover:bg-[#F5F3FF]"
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
                      </CardContent>
                    </Card>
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

          {/* Section 5: Freshly Published Releases */}
          <div id="newly-added">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                    <Sparkles className="size-3.5" />
                    <span>Freshly Published Releases</span>
                  </span>
                  {isDemoCatalog && (
                    <Badge variant="outline">Sample Release Labels</Badge>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#171717]">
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
              <CourseCardsSkeleton count={4} />
            ) : newlyAddedCourses.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                {newlyAddedCourses.map((course) => (
                  <PublicCourseCard
                    key={course.id}
                    course={course}
                    showNewBadge
                    onSelectCourse={setSelectedCourse}
                  />
                ))}
              </div>
            ) : (
              <EmptySectionNotice
                title="No newly published courses yet"
                description="Recently published courses appear here as soon as they are created and published."
              />
            )}
          </div>
        </div>
      </section>

      {/* 7. Why Learn with HRX LMS? — Asymmetric Editorial + Bento Grid */}
      <section
        id="why-learn"
        className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-16"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-4">
              <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                Why Learn with HRX LMS?
              </p>
              <h2 className="text-3xl leading-tight font-extrabold tracking-tight text-[#171717]">
                Built for deep mastery, not passive playlists.
              </h2>
              <p className="text-sm leading-relaxed text-[#64748B]">
                Every course is governed around clear learning outcomes:
                sequenced modules, media assets, knowledge validation, and
                verifiable completion certificates.
              </p>
              <div className="pt-2">
                <Link
                  to="/learn/register"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" })
                  )}
                >
                  <span>Start as a Learner</span>
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
              {WHY_LEARN_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card
                    key={item.title}
                    className="border-[#E2E8F0] bg-white py-5 transition-all hover:border-[#DDD6FE] hover:shadow-sm"
                  >
                    <CardContent className="space-y-3 px-5 py-0">
                      <div className="flex size-10 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                        <Icon className="size-5" />
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-sm font-bold text-[#171717]">
                          {item.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#64748B]">
                          {item.description}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 8. How It Works — Stepped Timeline */}
      <section id="how-it-works" className="bg-white py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-2xl space-y-2 text-center">
            <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
              Learning Workflow
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#171717]">
              How It Works
            </h2>
            <p className="text-sm text-[#64748B]">
              Five transparent stages taking learners from discovery to verified
              credential achievement.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_IT_WORKS_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="relative flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 transition-all hover:border-[#DDD6FE] hover:bg-white hover:shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#6D28D9] text-xs font-extrabold text-white tabular-nums">
                        {step.number}
                      </span>
                      <Icon className="size-5 text-[#6D28D9]" />
                    </div>
                    <h3 className="text-base font-bold text-[#171717]">
                      {step.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#64748B]">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Strong Final CTA — Deep Violet Gradient Centerpiece */}
      <section className="bg-white pb-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#6D28D9] via-[#5B21B6] to-[#4C1D95] px-6 py-10 text-white shadow-lg sm:px-12 sm:py-14">
            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-wider text-white uppercase">
                  <Star className="size-3.5 fill-white" />
                  <span>Start Learning Today</span>
                </span>
                <h2 className="text-2xl leading-tight font-extrabold tracking-tight sm:text-4xl">
                  Ready to launch structured learning across your career?
                </h2>
                <p className="text-sm leading-relaxed text-[#EDE9FE] sm:text-base">
                  Explore available catalog programs or create your Learner
                  account to unlock sequenced modules, assessments, and verified
                  certificates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/explore"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-white bg-white font-bold text-[#6D28D9] hover:bg-[#F5F3FF] hover:text-[#5B21B6]"
                  )}
                >
                  <span>Explore Courses</span>
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  to="/learn/register"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-white/50 bg-transparent font-semibold text-white hover:bg-white/15 hover:text-white"
                  )}
                >
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
