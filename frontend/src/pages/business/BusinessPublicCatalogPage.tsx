import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Clock,
  Search,
  Sparkles,
  Star,
  User,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  BUSINESS_CATALOG_CATEGORIES,
  getDemoBusinessCatalogCourses,
  type BusinessCatalogCourse,
} from "@/data/businessPortalData";
import { fetchCourses } from "@/lib/courses-api";
import { cn } from "@/lib/utils";

const COLLECTION_TABS = [
  "All",
  "Featured",
  "Trending",
  "Popular",
  "New",
  "Recommended",
] as const;

const PAGE_SIZE = 9;

export function BusinessPublicCatalogPage() {
  const [searchParams] = useSearchParams();

  const [liveCourses, setLiveCourses] = useState<BusinessCatalogCourse[]>([]);
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "all");
  const [level, setLevel] = useState("all");
  const [duration, setDuration] = useState("all");
  const [sortBy, setSortBy] = useState("featured");
  const [activeTab, setActiveTab] =
    useState<(typeof COLLECTION_TABS)[number]>("All");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramCat = searchParams.get("category");
    if (paramCat) {
      setCategory(paramCat);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    fetchCourses({ status: "published", page: 1, pageSize: 50 })
      .then((res) => {
        if (!active) return;
        const mapped: BusinessCatalogCourse[] = res.results.map((c) => {
          const mins = c.duration_minutes ?? 180;
          return {
            id: c.id,
            title: c.title,
            description: c.description,
            category: c.category || "Professional Development",
            level: "Intermediate",
            durationMinutes: mins,
            durationLabel: `${Math.max(1, Math.round(mins / 60))}h 00m`,
            instructorName: c.instructor_name ?? "HRX Faculty",
            rating: c.rating ?? null,
            thumbnailUrl: c.thumbnail_url,
            tag: c.is_trending ? "Trending" : "Featured",
            isDemo: false,
          };
        });
        setLiveCourses(mapped);
      })
      .catch(() => {
        if (active) setLiveCourses([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const allCourses = useMemo(() => {
    const demoCourses = getDemoBusinessCatalogCourses();
    const seen = new Set(liveCourses.map((c) => c.id));
    return [...liveCourses, ...demoCourses.filter((d) => !seen.has(d.id))];
  }, [liveCourses]);

  const filtered = useMemo(() => {
    const list = allCourses.filter((c) => {
      if (activeTab !== "All" && c.tag !== activeTab) return false;
      if (
        category !== "all" &&
        c.category.toLowerCase() !== category.toLowerCase()
      ) {
        return false;
      }
      if (level !== "all" && c.level.toLowerCase() !== level.toLowerCase()) {
        return false;
      }
      if (duration === "short" && c.durationMinutes > 180) return false;
      if (
        duration === "medium" &&
        (c.durationMinutes <= 180 || c.durationMinutes > 420)
      ) {
        return false;
      }
      if (duration === "long" && c.durationMinutes <= 420) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "duration_asc") {
      sorted.sort((a, b) => a.durationMinutes - b.durationMinutes);
    } else if (sortBy === "duration_desc") {
      sorted.sort((a, b) => b.durationMinutes - a.durationMinutes);
    } else if (sortBy === "title") {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }
    return sorted;
  }, [activeTab, allCourses, category, duration, level, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      {/* Header Banner */}
      <section className="border-b border-[#E2E8F0] bg-[#171717] py-12 text-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
            HRX Business · Enterprise Course Catalogue
          </Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Curated courses for every team &amp; skill domain
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Discover {allCourses.length}+ courses spanning Python, Java, JavaScript, AI, Cloud Computing, Cybersecurity, Leadership, and Professional Development.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Collection Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {COLLECTION_TABS.map((tab) => (
            <Button
              key={tab}
              type="button"
              size="xs"
              variant={activeTab === tab ? "default" : "outline"}
              onClick={() => {
                setActiveTab(tab);
                setPage(1);
              }}
            >
              {tab === "Featured" && <Sparkles className="size-3" />}
              <span>{tab === "All" ? "All Courses" : `${tab} Courses`}</span>
            </Button>
          ))}
        </div>

        {/* Search, Category, Level, Duration, Sort */}
        <Card className="border-[#E2E8F0] bg-white">
          <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search skills, courses, topics..."
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Category filter"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Categories</option>
              {BUSINESS_CATALOG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Level filter"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </Select>
            <Select
              aria-label="Duration filter"
              value={duration}
              onChange={(e) => {
                setDuration(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Any Duration</option>
              <option value="short">Short (&le; 3h)</option>
              <option value="medium">Medium (3h - 7h)</option>
              <option value="long">Long (&gt; 7h)</option>
            </Select>
            <Select
              aria-label="Sort courses"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">Sort: Featured</option>
              <option value="duration_asc">Duration: Short to Long</option>
              <option value="duration_desc">Duration: Long to Short</option>
              <option value="title">Title: A to Z</option>
            </Select>
          </CardContent>
        </Card>

        {/* Results Count */}
        <div className="flex items-center justify-between text-xs text-[#64748B]">
          <span>
            Showing <strong>{paginated.length}</strong> of{" "}
            <strong>{filtered.length}</strong> business courses
          </span>
          {(search || category !== "all" || level !== "all" || duration !== "all" || activeTab !== "All") && (
            <Button
              type="button"
              variant="link"
              size="xs"
              onClick={() => {
                setSearch("");
                setCategory("all");
                setLevel("all");
                setDuration("all");
                setActiveTab("All");
                setPage(1);
              }}
            >
              Clear all filters
            </Button>
          )}
        </div>

        {/* Course Cards Grid */}
        {paginated.length === 0 ? (
          <Card className="border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
            No courses match your current filters.
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.map((course) => (
              <Card
                key={course.id}
                className="flex flex-col justify-between overflow-hidden border-[#E2E8F0] bg-white py-0 transition-shadow hover:shadow-md"
              >
                <div>
                  <Link to={`/business/courses/${encodeURIComponent(course.id)}`}>
                    <CourseThumbnail
                      src={course.thumbnailUrl}
                      alt={course.title}
                      className="aspect-video w-full"
                    />
                  </Link>
                  <CardHeader className="pb-2 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <Badge variant="brand">{course.category}</Badge>
                      <Badge variant={course.isDemo ? "secondary" : "success"}>
                        {course.isDemo ? "Demo Catalog" : "Published"}
                      </Badge>
                    </div>
                    <Link
                      to={`/business/courses/${encodeURIComponent(course.id)}`}
                      className="mt-2 block hover:text-[#6D28D9]"
                    >
                      <CardTitle className="line-clamp-2 text-base">
                        {course.title}
                      </CardTitle>
                    </Link>
                    <CardDescription className="line-clamp-2 text-xs">
                      {course.description}
                    </CardDescription>
                  </CardHeader>
                </div>

                <CardContent className="space-y-3 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <User className="size-3.5" />
                      {course.instructorName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3.5" />
                      {course.durationLabel} · {course.level}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                    {course.rating !== null ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <Star className="size-3.5 fill-amber-500 text-amber-500" />
                        {course.rating.toFixed(1)}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#64748B]">
                        {course.tag}
                      </span>
                    )}
                    <Link
                      to={`/business/courses/${encodeURIComponent(course.id)}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "xs" })
                      )}
                    >
                      <BookOpen className="size-3.5" />
                      <span>Course Details</span>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-xs font-medium text-[#64748B]">
              Page {safePage} of {totalPages}
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
