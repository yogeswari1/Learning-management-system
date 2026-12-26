import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Info, Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  fetchInstructorMarketInsights,
  fetchPublicInstructorCourses,
  type InstructorCourseRecord,
  type MarketInsightsResponse,
} from "@/lib/instructors-api";
import {
  DEFAULT_COURSE_THUMBNAIL,
  getCourseThumbnailUrl,
} from "@/lib/course-thumbnails";

const LANGUAGES = [
  "English",
  "Spanish",
  "Portuguese",
  "French",
  "German",
] as const;

type Language = (typeof LANGUAGES)[number];

const PROMISING_TOPICS = [
  {
    topic: "Value Proposition Design",
    spark: "M2 22 L12 18 L22 10 L32 4 L42 6 L42 26 L2 26 Z",
  },
  {
    topic: "Workday ERP",
    spark: "M2 24 L14 23 L24 18 L34 6 L42 2 L42 26 L2 26 Z",
  },
  {
    topic: "DP-750: Microsoft Azure Databricks Data Engineer Associate",
    spark: "M2 24 L10 8 L22 4 L34 9 L42 14 L42 26 L2 26 Z",
  },
  {
    topic: "LLM Fine-Tuning",
    spark: "M2 20 L14 14 L26 10 L36 4 L42 3 L42 26 L2 26 Z",
  },
  {
    topic: "Insurance Adjusting",
    spark: "M2 20 L12 10 L24 6 L34 9 L42 11 L42 26 L2 26 Z",
  },
] as const;

const SAMPLE_KEYWORDS_BY_TOPIC: Record<
  string,
  Array<{ keyword: string; share: string }>
> = {
  Python: [
    { keyword: "python", share: "31%" },
    { keyword: "python programming", share: "4%" },
    { keyword: "hrx python bootcamp", share: "1%" },
    { keyword: "data science", share: "1%" },
  ],
  Java: [
    { keyword: "java", share: "28%" },
    { keyword: "spring boot", share: "7%" },
    { keyword: "java programming", share: "5%" },
    { keyword: "microservices", share: "2%" },
  ],
  React: [
    { keyword: "react", share: "26%" },
    { keyword: "react typescript", share: "6%" },
    { keyword: "next.js", share: "4%" },
    { keyword: "frontend development", share: "2%" },
  ],
};

const OTHER_TOPICS = [
  "Data Science",
  "Machine Learning",
  "Flask",
  "Django",
  "Programming Fundamentals",
  "FastAPI",
  "SQL & PostgreSQL",
];

const TOPIC_SUGGESTIONS = [
  { title: "Python", category: "Development · Programming Languages" },
  { title: "Java", category: "Development · Programming Languages" },
  { title: "React", category: "Development · Web Development" },
  { title: "Django", category: "Development · Backend Engineering" },
  { title: "Web Development", category: "Development · Full Stack" },
  { title: "JavaScript", category: "Development · Web Development" },
  { title: "Data Science", category: "Development · Analytics" },
  { title: "Machine Learning", category: "Development · AI & ML" },
];

export function InstructorMarketInsightsPage() {
  const navigate = useNavigate();
  const { switchPortal } = useAuth();
  const { courses: demoStoreCourses } = useDemoPlatformStore();
  const [publicCourses, setPublicCourses] = useState<InstructorCourseRecord[]>([]);

  useEffect(() => {
    fetchPublicInstructorCourses().then(setPublicCourses).catch(() => {});
  }, []);

  const courses = useMemo(() => {
    const seen = new Set<string>();
    const combined: Array<{
      id: string;
      title: string;
      category: string;
      description?: string;
      rating?: number;
      reviews_count?: number;
      duration_label?: string;
      level?: string;
      is_trending?: boolean;
      price?: number;
    }> = [];
    for (const c of publicCourses) {
      const key = c.title.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push({
          id: c.id,
          title: c.title,
          category: c.category || "Course",
          description: c.description,
          rating: c.average_rating ?? undefined,
          reviews_count: c.reviews_count,
          duration_label: c.duration_label,
          level: c.level,
          price: Number(c.price || 0),
        });
      }
    }
    for (const c of demoStoreCourses.filter((dc) => dc.status === "published")) {
      const key = c.title.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push({
          id: c.id,
          title: c.title,
          category: c.category || "Course",
          description: c.description,
          rating: c.rating ?? undefined,
          reviews_count: c.reviews_count ?? undefined,
          duration_label: c.duration_label,
          level: c.level,
          is_trending: c.is_trending,
          price: c.price,
        });
      }
    }
    return combined;
  }, [demoStoreCourses, publicCourses]);

  const [query, setQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<Language>("English");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [showRevenueInfo, setShowRevenueInfo] = useState(false);
  const [insights, setInsights] = useState<MarketInsightsResponse | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const topic = selectedTopic.trim();
    if (!topic) {
      setInsights(null);
      return;
    }
    let active = true;
    setInsightsLoading(true);
    fetchInstructorMarketInsights(topic)
      .then((res) => {
        if (active) setInsights(res);
      })
      .catch(() => {
        if (active) setInsights(null);
      })
      .finally(() => {
        if (active) setInsightsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTopic]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const courseMatches = courses
      .filter(
        (c) =>
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
      )
      .map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: c.category,
        courseId: c.id,
      }));

    const topicMatches = TOPIC_SUGGESTIONS.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    ).map((t) => ({
      id: `topic-${t.title}`,
      title: t.title,
      subtitle: t.category,
      courseId: null as string | null,
    }));

    return [...courseMatches, ...topicMatches].slice(0, 8);
  }, [courses, query]);

  const keywords = useMemo(() => {
    return (
      SAMPLE_KEYWORDS_BY_TOPIC[selectedTopic] ?? [
        { keyword: selectedTopic.toLowerCase(), share: "24%" },
        { keyword: `${selectedTopic.toLowerCase()} course`, share: "6%" },
        { keyword: "hrx lms", share: "2%" },
        { keyword: "certification", share: "1%" },
      ]
    );
  }, [selectedTopic]);

  const visibleOtherTopics = showAllTopics
    ? OTHER_TOPICS
    : OTHER_TOPICS.slice(0, 5);

  const openLearnerCourse = async (courseId: string) => {
    try {
      await switchPortal("learner");
    } catch {
      // Allow navigation in isolated test environments without a live backend session.
    }
    const target = `/learn/courses/${encodeURIComponent(courseId)}`;
    requestAnimationFrame(() => {
      navigate(target);
    });
  };

  const handleSelectSuggestion = (item: {
    title: string;
    courseId: string | null;
  }) => {
    setDropdownOpen(false);
    setQuery("");
    setSelectedTopic(item.title);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-12 pb-16">
      {/* SECTION 1 (Reference Image 1): Search + Promising Topics */}
      <section className="space-y-8 text-center">
        <div className="space-y-4">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
            What course topic are you interested in?
          </h1>

          <div
            ref={searchBoxRef}
            className="relative mx-auto flex max-w-2xl items-center gap-2"
          >
            <div className="relative flex flex-1 items-center rounded-md border border-[#CBD5E1] bg-white px-3 py-2 focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/20">
              {selectedTopic && (
                <span className="mr-2 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#6D28D9] px-3 py-1 text-xs font-semibold text-white">
                  <span>{selectedTopic}</span>
                  <button
                    type="button"
                    aria-label={`Clear ${selectedTopic}`}
                    onClick={() => setSelectedTopic("")}
                    className="rounded-full hover:bg-white/20"
                  >
                    <X className="size-3.5" />
                  </button>
                </span>
              )}
              <input
                type="text"
                aria-label="Search course topics"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && query.trim()) {
                    setSelectedTopic(query.trim());
                    setQuery("");
                    setDropdownOpen(false);
                  }
                }}
                placeholder="e.g. Photography, Travel Photography, JavaScript"
                className="w-full bg-transparent text-sm text-[#171717] outline-none placeholder:text-[#64748B]"
              />
              <button
                type="button"
                aria-label="Search topic"
                onClick={() => {
                  if (query.trim()) {
                    setSelectedTopic(query.trim());
                    setQuery("");
                    setDropdownOpen(false);
                  } else {
                    setDropdownOpen((o) => !o);
                  }
                }}
                className="ml-2 text-[#64748B] hover:text-[#171717]"
              >
                <Search className="size-4" />
              </button>
    </div>
            <Info
              aria-label="HRX LMS topic insights info"
              className="size-4 shrink-0 text-[#334155]"
            />

            {dropdownOpen && (
              <div
                role="listbox"
                aria-label="Course topic suggestions"
                className="absolute top-full left-0 z-30 mt-1.5 w-[calc(100%-1.5rem)] rounded-lg border border-[#E2E8F0] bg-white py-1.5 text-left shadow-lg"
              >
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-[#64748B]">
                    No matching courses or topics found for &ldquo;{query}
                    &rdquo;.
                  </p>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      onClick={() => handleSelectSuggestion(item)}
                      className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-[#F5F3FF]"
                    >
                      <span className="font-medium text-[#171717]">
                        {item.title}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {item.subtitle}
                      </span>
                    </button>
                  ))
                )}
    </div>
            )}
    </div>
    </div>
      </section>

        {!selectedTopic ? (
          <div className="mx-auto max-w-xl rounded-xl border border-dashed border-[#CBD5E1] bg-white/80 p-8 text-center">
            <p className="text-sm font-medium text-[#475569]">
              Enter a course topic above (for example, <strong>Python</strong>, <strong>Yoga</strong>, <strong>Music</strong>, or <strong>React</strong>) and click Search to view promising topics, demand analytics, and top-earning courses.
            </p>
          </div>
        ) : (
        <>
        <section className="space-y-6 text-left">
          <div className="rounded-xl border border-[#E8E4F3] bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
              <h2 className="text-lg font-bold text-[#171717]">
                Topic Analysis: <span className="text-[#6D28D9]">{selectedTopic}</span>
              </h2>
              <Badge variant="secondary">Live Database Analytics</Badge>
            </div>
            {insightsLoading ? (
              <p className="py-6 text-sm text-[#64748B]">Loading analytics for {selectedTopic}...</p>
            ) : !insights || insights.matching_courses_count === 0 ? (
              <p className="py-6 text-sm text-[#64748B]">
                No matching courses found for &ldquo;{selectedTopic}&rdquo;.
              </p>
            ) : (
              <div className="mt-4 space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-[#F1F5F9] bg-[#FAF9FC] p-3">
                    <p className="text-xs text-[#64748B]">Matching Courses</p>
                    <p className="mt-1 text-xl font-bold text-[#171717]">{insights.matching_courses_count}</p>
                  </div>
                  <div className="rounded-lg border border-[#F1F5F9] bg-[#FAF9FC] p-3">
                    <p className="text-xs text-[#64748B]">Total Enrollments</p>
                    <p className="mt-1 text-xl font-bold text-[#171717]">{insights.total_enrollments}</p>
                  </div>
                  <div className="rounded-lg border border-[#F1F5F9] bg-[#FAF9FC] p-3">
                    <p className="text-xs text-[#64748B]">Calculated Revenue</p>
                    <p className="mt-1 text-xl font-bold text-[#6D28D9]">${insights.total_revenue.toFixed(2)}</p>
                  </div>
                  <div className="rounded-lg border border-[#F1F5F9] bg-[#FAF9FC] p-3">
                    <p className="text-xs text-[#64748B]">Average Rating</p>
                    <p className="mt-1 text-xl font-bold text-[#171717]">{insights.average_rating ?? "N/A"}</p>
                  </div>
                </div>

                {insights.monthly_revenue_trend.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-[#171717]">Monthly Revenue Trend ({selectedTopic})</h3>
                    <div className="space-y-2">
                      {insights.monthly_revenue_trend.map((row) => {
                        const maxRev = Math.max(1, ...insights.monthly_revenue_trend.map((r) => r.revenue));
                        return (
                          <div key={row.month} className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span className="font-medium text-[#334155]">{row.month}</span>
                              <span className="text-[#64748B]">${row.revenue.toFixed(2)} · {row.enrollments} enrollments</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                              <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${Math.round((row.revenue / maxRev) * 100)}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[#171717]">Top Earning Courses ({selectedTopic})</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {insights.top_earning_courses.map((c) => (
                      <div key={c.id} className="flex items-center gap-3 rounded-lg border border-[#E2E8F0] p-3">
                        <img
                          src={getCourseThumbnailUrl(c.title, c.thumbnail_url, c.category)}
                          alt={c.title}
                          onError={(e) => {
                            if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                              e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                            }
                          }}
                          className="h-14 w-20 shrink-0 rounded object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#171717]">{c.title}</p>
                          <p className="text-[11px] text-[#64748B]">{c.instructor_name} · {c.enrollments_count} students</p>
                          <p className="text-xs font-semibold text-[#6D28D9]">${c.calculated_revenue.toFixed(2)} revenue (${c.price.toFixed(2)})</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
        <section className="space-y-8 text-center">
        {/* Promising topics */}
        <div className="mx-auto max-w-2xl space-y-4">
          <h2 className="text-lg font-medium text-[#171717]">
            Promising topics
          </h2>
          <div className="space-y-3 text-left">
            {PROMISING_TOPICS.map((item) => (
              <button
                key={item.topic}
                type="button"
                onClick={() => setSelectedTopic(item.topic)}
                className="flex w-full items-center justify-between rounded-sm border border-[#E2E8F0] border-l-4 border-l-[#72C8DC] bg-white px-4 py-3 shadow-2xs transition-colors hover:bg-[#F8FAFC]"
              >
                <span className="truncate pr-4 text-sm text-[#171717]">
                  {item.topic}
                </span>
                <svg
                  aria-hidden="true"
                  className="h-7 w-24 shrink-0 border border-[#72C8DC]/60 bg-white"
                  viewBox="0 0 44 28"
                  preserveAspectRatio="none"
                >
                  <path d={item.spark} fill="#8FD3E8" />
                </svg>
              </button>
            ))}
    </div>
    </div>
      </section>

      {/* SECTION 2 (Reference Image 2): Language Filter + Opportunity Overview */}
      <section className="space-y-6 border-t border-[#E2E8F0] pt-8 text-center">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-[#171717]">
            View topic results for courses taught in:
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {LANGUAGES.map((lang) => {
              const active = selectedLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLanguage(lang)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                      : "border-[#6D28D9]/60 bg-white text-[#6D28D9] hover:bg-[#F5F3FF]"
                  }`}
                >
                  {active && <Check className="size-3.5" />}
                  <span>{lang}</span>
                </button>
              );
            })}
            <Info className="size-4 text-[#334155]" />
    </div>
    </div>

        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h2 className="text-xl font-normal text-[#171717]">
              Opportunity overview for {selectedLanguage} courses on{" "}
              <strong className="font-semibold">
                {selectedTopic || "All Topics"}
              </strong>
            </h2>
            <Badge variant="outline" className="text-[11px]">
              Sample Benchmark
            </Badge>
    </div>
          <p className="text-xl text-[#171717]">
            🙌 Aim for high ratings to succeed in this topic
          </p>
          <div className="pt-1">
            <Button
              type="button"
              onClick={() => navigate("/instructor/courses/new")}
              className="bg-[#6D28D9] px-6 text-sm font-semibold text-white hover:bg-[#5B21B6]"
            >
              Create Your Course
            </Button>
    </div>
    </div>
      </section>

      {/* SECTION 3 (Reference Image 3): 4-Column Opportunity Metrics Grid */}
      <section className="space-y-8">
        <div className="grid grid-cols-1 divide-y divide-[#E2E8F0] rounded-sm border border-[#CBD5E1] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="flex flex-col items-center justify-between p-6 text-center">
            <p className="text-xs font-medium text-[#64748B]">Student demand</p>
            <p className="my-4 text-2xl font-normal text-[#171717]">high</p>
            <div className="relative h-1.5 w-36 rounded-full bg-gradient-to-r from-[#E2E8F0] to-[#16A36A]">
              <span className="absolute -top-1.5 right-2 h-4 w-0.5 bg-[#171717]" />
    </div>
    </div>

          <div className="flex flex-col items-center justify-between p-6 text-center">
            <p className="text-xs font-medium text-[#64748B]">
              Number of courses
            </p>
            <p className="my-4 text-2xl font-normal text-[#171717]">high</p>
            <div className="relative h-1.5 w-36 rounded-full bg-gradient-to-r from-[#16A36A] to-[#E2E8F0]">
              <span className="absolute -top-1.5 right-3 h-4 w-0.5 bg-[#171717]" />
    </div>
    </div>

          <div className="flex flex-col items-center justify-between p-6 text-center">
            <p className="text-xs font-medium text-[#64748B]">
              Median monthly revenue
            </p>
            <p className="my-4 text-2xl font-normal text-[#171717]">$10</p>
            <p className="text-xs text-[#64748B]">per month</p>
    </div>

          <div className="relative flex flex-col items-center justify-between border-t border-[#171717] p-6 text-center lg:border-t-0">
            <button
              type="button"
              onClick={() => setShowRevenueInfo((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#171717]"
            >
              <span>Top monthly revenue</span>
              <Info className="size-3.5" />
            </button>
            <p className="my-4 text-2xl font-normal text-[#171717]">$16,616</p>
            <p className="text-xs text-[#64748B]">per month</p>
            {showRevenueInfo && (
              <div className="absolute -top-16 right-2 z-20 w-60 rounded-md border border-[#E2E8F0] bg-white p-2.5 text-left text-[11px] text-[#475569] shadow-md">
                HRX LMS sample benchmark based on topic demand, student
                outcomes, and course promotion.
    </div>
            )}
    </div>
    </div>
      </section>

      {/* SECTION 4 (Reference Image 4): Student Demand + Percentile + Trend + Keywords + Other Topics */}
      <section className="space-y-8">
        <h2 className="text-center text-xl font-normal text-[#171717]">
          Student demand for {selectedLanguage} courses on{" "}
          <strong className="font-semibold">
            {selectedTopic || "All Topics"}
          </strong>
        </h2>

        <div className="grid grid-cols-1 divide-y divide-[#CBD5E1] rounded-sm border border-[#CBD5E1] bg-white md:grid-cols-2 md:divide-x md:divide-y-0">
          {/* Search volume percentile */}
          <div className="space-y-4 p-6">
            <p className="text-center text-xs font-medium text-[#64748B]">
              Search volume percentile across topics
            </p>
            <div className="text-right text-2xl font-normal text-[#171717]">
              99th
    </div>
            <div className="flex items-end justify-between gap-2 pt-4">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1">
                  <div
                    className={`h-4 w-4 ${
                      idx === 9 ? "bg-[#0F768A]" : "bg-[#6EC1D4]"
                    }`}
                  />
    </div>
              ))}
    </div>
            <div className="flex justify-between text-[11px] text-[#64748B]">
              <span>Least</span>
              <span>Most</span>
    </div>
    </div>

          {/* Search volume trend */}
          <div className="space-y-4 p-6">
            <p className="text-center text-xs font-medium text-[#64748B]">
              Search volume trend
            </p>
            <svg
              aria-label="Search volume trend chart"
              className="h-32 w-full"
              viewBox="0 0 360 110"
              preserveAspectRatio="none"
            >
              <path
                d="M10 10 L75 10 L145 20 L215 38 L285 50 L350 58 L350 100 L10 100 Z"
                fill="#8FD3E8"
              />
              <polyline
                points="10,10 75,10 145,20 215,38 285,50 350,58"
                fill="none"
                stroke="#0EA5E9"
                strokeWidth="2"
              />
            </svg>
            <div className="flex justify-between px-2 text-[11px] text-[#64748B]">
              <span>Jun</span>
              <span>Jul</span>
              <span>Aug</span>
              <span>Sep</span>
              <span>Oct</span>
              <span>Nov</span>
    </div>
    </div>
    </div>

        {/* Bottom 2-column: Top search keywords + Other topics of interest */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <h3 className="text-center text-sm font-medium text-[#171717]">
              Top search keywords
            </h3>
            <div className="overflow-hidden rounded-sm border border-[#E2E8F0] bg-white">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#E2E8F0]">
                  {keywords.map((row) => (
                    <tr key={row.keyword}>
                      <td className="px-4 py-3 text-[#334155]">
                        {row.keyword}
                      </td>
                      <td className="border-l border-[#E2E8F0] px-4 py-3 text-right font-medium text-[#171717]">
                        {row.share}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
    </div>
    </div>

          <div className="space-y-3">
            <h3 className="text-center text-sm font-medium text-[#171717]">
              Other topics of interest
            </h3>
            <div className="space-y-2.5">
              {visibleOtherTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setSelectedTopic(topic)}
                  className="flex w-full items-center rounded-sm border border-[#E2E8F0] border-l-4 border-l-[#72C8DC] bg-white px-4 py-2.5 text-left text-xs text-[#334155] shadow-2xs hover:bg-[#F8FAFC]"
                >
                  {topic}
                </button>
              ))}
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllTopics((v) => !v)}
                  className="text-xs font-semibold text-[#6D28D9] hover:underline"
                >
                  {showAllTopics ? "Show less" : "Show more"}
                </button>
    </div>
    </div>
    </div>
    </div>
      </section>
      {/* SECTION 5 (Reference Image 5): Existing courses summary */}
      <section className="space-y-6 border-t border-[#E2E8F0] pt-10">
        <h2 className="text-center text-xl font-normal text-[#171717]">
          Existing {selectedLanguage} courses on{" "}
          <strong className="font-semibold">
            {selectedTopic || "All Topics"}
          </strong>
        </h2>

        <div className="rounded-sm border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-8">
          <div className="grid grid-cols-1 divide-y divide-[#CBD5E1] border border-[#CBD5E1] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="flex flex-col items-center justify-between p-6 text-center">
              <p className="text-xs font-medium text-[#64748B]">
                Listed as the primary topic
              </p>
              <p className="my-4 text-3xl font-normal text-[#171717]">1332</p>
              <p className="text-xs text-[#64748B]">courses</p>
            </div>

            <div className="flex flex-col items-center justify-between p-6 text-center">
              <p className="text-xs font-medium text-[#64748B]">
                Courses rated above 4.5
              </p>
              <p className="my-4 text-3xl font-normal text-[#171717]">30%</p>
              <div className="h-1.5 w-full max-w-[180px] overflow-hidden bg-[#E2E8F0]">
                <div className="h-full w-[30%] bg-[#6EC1D4]" />
              </div>
            </div>

            <div className="flex flex-col items-center justify-between p-6 text-center">
              <p className="text-xs font-medium text-[#64748B]">
                Enrollments going to highly-rated courses
              </p>
              <p className="my-4 text-3xl font-normal text-[#171717]">87%</p>
              <div className="h-1.5 w-full max-w-[180px] overflow-hidden bg-[#E2E8F0]">
                <div className="h-full w-[87%] bg-[#6EC1D4]" />
              </div>
            </div>
          </div>

          {/* SECTION 6 (Reference Images 5 & 6): Top earning courses */}
          <div className="space-y-4">
            <h3 className="text-center text-sm font-medium text-[#171717]">
              Top earning courses
            </h3>

            <div className="divide-y divide-[#E2E8F0]">
              {(courses.length > 0 ? courses.slice(0, 6) : []).map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col justify-between gap-4 py-4 sm:flex-row"
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-sm bg-gradient-to-br from-[#6D28D9] to-[#4338CA] px-3 text-center text-xs font-bold text-white sm:w-48">
                      {course.category}
                    </div>
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => void openLearnerCourse(course.id)}
                        className="text-left text-sm font-bold text-[#171717] hover:text-[#6D28D9]"
                      >
                        {course.title}
                      </button>
                      <p className="max-w-xl text-xs leading-relaxed text-[#475569]">
                        {course.description}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {course.category}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-[#B45309]">
                          {(course.rating ?? 4.8).toFixed(1)}
                        </span>
                        <span className="text-[#F59E0B]" aria-hidden="true">
                          ★★★★★
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          ({(course.reviews_count ?? 0).toLocaleString()})
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {course.duration_label} · {course.level}
                      </p>
                      {course.is_trending && (
                        <span className="inline-block rounded-xs bg-[#C7ECEE] px-2 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                          Bestseller
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <p className="text-sm font-bold text-[#171717]">
                      ${(course.price ?? 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      </>
      )}
    </div>
  );
}
