import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Clapperboard,
  Compass,
  HelpCircle,
  Lock,
  Megaphone,
  MessageSquare,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

interface TeachingDestination {
  id: string;
  title: string;
  category: string;
  route: string;
}

const TEACHING_DESTINATIONS: TeachingDestination[] = [
  {
    id: "planning",
    title: "Plan your course",
    category: "Planning · Curriculum & Learning Outcomes",
    route: "/instructor/courses/new",
  },
  {
    id: "production",
    title: "Record your course & Test Video",
    category: "Production Hub · Audio & Video Setup",
    route: "/instructor/tools/test-video",
  },
  {
    id: "publishing",
    title: "Publish & Manage Courses",
    category: "Publishing · Course Submission",
    route: "/instructor/courses",
  },
  {
    id: "marketing",
    title: "Market your course & Market Insights",
    category: "Marketing · Topic Demand & Keywords",
    route: "/instructor/tools/market-insights",
  },
  {
    id: "news",
    title: "Instructor Announcements & News",
    category: "News · Cohort Updates",
    route: "/instructor/announcements",
  },
  {
    id: "help",
    title: "Help and support",
    category: "Support · Workflows & FAQ",
    route: "/instructor/resources/help",
  },
  {
    id: "community",
    title: "Instructor community",
    category: "Community · Peer Discussion",
    route: "/instructor/resources/community",
  },
  {
    id: "trust",
    title: "Trust and safety",
    category: "Policies · HRX LMS Standards",
    route: "/instructor/tools",
  },
];

const NAV_DROPDOWNS: Array<{
  id: string;
  label: string;
  to?: string;
  items?: Array<{ label: string; to: string }>;
}> = [
  {
    id: "teaching",
    label: "Teaching on HRX LMS",
    items: [
      { label: "Why teach online with HRX LMS", to: "/instructor/resources/teaching-center/topic/why-teach-online" },
      { label: "How to become an instructor on HRX LMS", to: "/instructor/resources/teaching-center/topic/become-an-instructor" },
      { label: "Transforming Lives Through Education", to: "/instructor/resources/teaching-center/topic/transforming-lives" },
      { label: "HRX LMS’s Instructor Generative AI Program: Innovating Responsibly", to: "/instructor/resources/teaching-center/topic/generative-ai-program" },
      { label: "How HRX LMS marketing benefits you", to: "/instructor/resources/teaching-center/topic/marketing-benefits" },
      { label: "Resources for your instructor journey", to: "/instructor/resources/teaching-center/topic/instructor-journey-resources" },
      { label: "About HRX LMS Business", to: "/instructor/resources/teaching-center/topic/hrx-business" },
      { label: "Connect with instructors in our community", to: "/instructor/resources/teaching-center/topic/connect-community" },
      { label: "About the HRX LMS Instructor Partner Program", to: "/instructor/resources/teaching-center/topic/partner-program" },
      { label: "Maggie’s story: From employee to entrepreneur", to: "/instructor/resources/teaching-center/topic/maggies-story" },
    ],
  },
  {
    id: "planning",
    label: "Planning",
    items: [
      { label: "Recommended process for course creation (and beyond)", to: "/instructor/courses/new" },
      { label: "Choose your course topic", to: "/instructor/tools/market-insights" },
      { label: "Define your ideal learner audience", to: "/instructor/courses/new" },
      { label: "Create your learning objectives", to: "/instructor/courses/new" },
      { label: "Outline your course", to: "/instructor/courses/new" },
      { label: "Enhancing learning with practice and assessment", to: "/instructor/assessments" },
      { label: "The value of scripting", to: "/instructor/resources/teaching-center" },
      { label: "Create accessible and inclusive learning content", to: "/instructor/content-quality" },
    ],
  },
  {
    id: "production",
    label: "Production Hub",
    items: [
      { label: "Before you begin recording", to: "/instructor/production-hub/learn" },
      { label: "Set up your recording space", to: "/instructor/tools/equipment-advice" },
      { label: "Resolve common audio issues", to: "/instructor/tools/equipment-advice" },
      { label: "Check your quality with Test Video", to: "/instructor/tools/test-video" },
      { label: "Editing tips", to: "/instructor/production-hub/tools" },
      { label: "How to export your videos", to: "/instructor/production-hub/learn" },
    ],
  },
  {
    id: "publishing",
    label: "Publishing",
    items: [
      { label: "Using your Dashboard for data-driven insights", to: "/instructor" },
      { label: "Creating high-quality course content: best practices and tips for AI use", to: "/instructor/content-quality" },
      { label: "Create your course landing page", to: "/instructor/courses/new" },
      { label: "How course maintenance can boost your performance", to: "/instructor/courses" },
      { label: "Guide to creating a promo video", to: "/instructor/tools/test-video" },
      { label: "Pricing your course", to: "/instructor/payouts" },
      { label: "Set up automatic messages to learners", to: "/instructor/messages" },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    items: [
      { label: "Engage with your learners", to: "/instructor/questions" },
      { label: "Establish your credibility with reviews", to: "/instructor/reviews" },
      { label: "Make the most of coupons and referrals", to: "/instructor/tools" },
      { label: "How you can market your course", to: "/instructor/tools/market-insights" },
      { label: "Improve your course’s search results", to: "/instructor/traffic-conversion" },
    ],
  },
  {
    id: "news",
    label: "News",
    to: "/instructor/announcements",
  },
];

export function InstructorTeachingCenterPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [openNavId, setOpenNavId] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenNavId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setOpenNavId(null);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TEACHING_DESTINATIONS;
    return TEACHING_DESTINATIONS.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [query]);

  const handleSelect = (route: string) => {
    setDropdownOpen(false);
    navigate(route);
  };

  return (
    <div className="min-h-screen bg-white text-[#171717]">
      {/* Top Navigation Bar */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link
              to="/instructor"
              className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#171717]"
            >
              <span className="flex size-7 items-center justify-center rounded-md bg-[#6D28D9] text-xs font-bold text-white">
                H
              </span>
              <span className="text-base">HRX LMS</span>
            </Link>
            <span className="hidden h-5 w-px bg-[#E2E8F0] sm:inline-block" />
            <span className="hidden text-sm font-semibold text-[#171717] sm:inline-block">
              Teaching Center
            </span>
          </div>

          <nav
            ref={navRef}
            aria-label="Teaching Center Navigation"
            className="hidden items-center gap-8 lg:flex xl:gap-10"
          >
            {NAV_DROPDOWNS.map((nav) =>
              nav.items ? (
                <div key={nav.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={openNavId === nav.id}
                    aria-haspopup="menu"
                    onClick={() =>
                      setOpenNavId((prev) => (prev === nav.id ? null : nav.id))
                    }
                    className={`text-xs font-medium transition-colors ${
                      openNavId === nav.id
                        ? "text-[#6D28D9]"
                        : "text-[#334155] hover:text-[#6D28D9]"
                    }`}
                  >
                    {nav.label}
                  </button>
                  {openNavId === nav.id && (
                    <div
                      role="menu"
                      aria-label={`${nav.label} menu`}
                      className="absolute top-full left-0 z-40 mt-3 w-80 border border-[#E2E8F0] bg-white py-2 shadow-lg"
                    >
                      {nav.items.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenNavId(null);
                            navigate(item.to);
                          }}
                          className="block w-full px-5 py-2.5 text-left text-xs font-normal text-[#171717] transition-colors hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={nav.id}
                  to={nav.to ?? "/instructor/announcements"}
                  className="text-xs font-medium text-[#334155] transition-colors hover:text-[#6D28D9]"
                >
                  {nav.label}
                </Link>
              )
            )}
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/instructor/resources"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to Resources</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="mx-auto grid max-w-5xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 lg:py-16">
          <div className="space-y-4">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#171717] sm:text-4xl">
              Welcome to the Teaching Center
            </h1>
            <p className="text-sm text-[#475569]">
              Learn how to teach online with HRX LMS.
            </p>

            <div ref={searchRef} className="relative max-w-md pt-1">
              <div className="flex items-center rounded-sm border border-[#171717] bg-white px-3 py-2.5 focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/20">
                <input
                  type="text"
                  aria-label="Search the Teaching Center"
                  value={query}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results.length > 0) {
                      handleSelect(results[0].route);
                    }
                  }}
                  placeholder="Search the Teaching Center"
                  className="w-full bg-transparent text-sm text-[#171717] outline-none placeholder:text-[#64748B]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="mr-1.5 text-[#64748B] hover:text-[#171717]"
                  >
                    <X className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Submit Teaching Center search"
                  onClick={() => {
                    if (results.length > 0) handleSelect(results[0].route);
                    else setDropdownOpen(true);
                  }}
                  className="text-[#6D28D9] hover:text-[#5B21B6]"
                >
                  <Search className="size-4" />
                </button>
              </div>

              {dropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Teaching Center search results"
                  className="absolute top-full left-0 z-30 mt-1.5 w-full rounded-md border border-[#E2E8F0] bg-white py-1.5 shadow-lg"
                >
                  {results.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-[#64748B]">
                      No Teaching Center guides found for &ldquo;{query}&rdquo;.
                    </p>
                  ) : (
                    results.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        onClick={() => handleSelect(item.route)}
                        className="flex w-full flex-col px-4 py-2 text-left hover:bg-[#F5F3FF]"
                      >
                        <span className="text-sm font-semibold text-[#171717]">
                          {item.title}
                        </span>
                        <span className="text-xs text-[#64748B]">
                          {item.category}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Editorial Illustration */}
          <div className="flex justify-center">
            <div className="relative flex h-56 w-full max-w-sm items-center justify-center rounded-2xl bg-gradient-to-br from-[#EDE9FE] via-white to-[#CCFBF1] p-6">
              <div className="space-y-2 text-center">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#6D28D9] text-white shadow-md">
                  <BookOpen className="size-7" />
                </div>
                <p className="text-sm font-bold text-[#171717]">
                  HRX LMS Instructor Academy
                </p>
                <p className="text-xs text-[#64748B]">
                  Plan, record, publish, and grow your courses
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Something for every part of your journey */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h2 className="text-center text-2xl font-extrabold text-[#171717]">
          Something for every part of your journey
        </h2>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div className="flex flex-col items-center text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-[#6D28D9] text-white">
              <BookOpen className="size-8" />
            </div>
            <h3 className="mt-5 text-base font-bold text-[#171717]">
              Plan your course
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Learn the best practices for preparing your course content — just
              beginning? Start here.
            </p>
            <Link
              to="/instructor/courses/new"
              className="mt-3 text-xs font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
            >
              Learn more
            </Link>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-[#6D28D9] text-white">
              <Clapperboard className="size-8" />
            </div>
            <h3 className="mt-5 text-base font-bold text-[#171717]">
              Record your course
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Discover the best ways to write a script and find the tools you
              need to capture your course.
            </p>
            <Link
              to="/instructor/tools/test-video"
              className="mt-3 text-xs font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
            >
              Learn more
            </Link>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="flex size-20 items-center justify-center rounded-full bg-[#6D28D9] text-white">
              <Megaphone className="size-8" />
            </div>
            <h3 className="mt-5 text-base font-bold text-[#171717]">
              Market your course
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              Get inside knowledge on driving enrollments and getting reviews,
              once your course is published.
            </p>
            <Link
              to="/instructor/tools/market-insights"
              className="mt-3 text-xs font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
            >
              Learn more
            </Link>
          </div>
        </div>
      </section>

      {/* Have questions? */}
      <section className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold text-[#171717]">
            Have questions?
          </h2>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="flex flex-col items-center text-center">
              <HelpCircle className="size-7 text-[#6D28D9]" />
              <Link
                to="/instructor/resources/help"
                className="mt-3 text-sm font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
              >
                Help and support
              </Link>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                Find answers to frequently asked questions and review
                troubleshooting and how-to articles.
              </p>
            </div>

            <div className="flex flex-col items-center text-center">
              <Users className="size-7 text-[#6D28D9]" />
              <Link
                to="/instructor/resources/community"
                className="mt-3 text-sm font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
              >
                Instructor community
              </Link>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                Get support and inspiration from new and experienced
                instructors.
              </p>
            </div>

            <div className="flex flex-col items-center text-center">
              <Lock className="size-7 text-[#6D28D9]" />
              <Link
                to="/instructor/tools"
                className="mt-3 text-sm font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
              >
                Trust and safety
              </Link>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                Learn about course requirements and policies for instructors and
                learners.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Learn More Section (6 Categories) */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
        <h2 className="text-center text-2xl font-extrabold text-[#171717]">
          Learn More
        </h2>
        <p className="mt-2 text-center text-sm text-[#64748B]">
          Step-by-step HRX LMS guides for every stage of your teaching journey.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              slug: "getting-started",
              title: "Getting Started with HRX LMS",
              description:
                "Set up your instructor profile, explore portal tools, and prepare your first curriculum.",
              icon: Compass,
              gradient: "from-[#EDE9FE] to-[#F5F3FF]",
            },
            {
              slug: "create-first-course",
              title: "Create Your First Course",
              description:
                "Structure sections, record engaging video lessons, and add quizzes and assignments.",
              icon: BookOpen,
              gradient: "from-[#CCFBF1] to-[#F0FDFA]",
            },
            {
              slug: "course-quality",
              title: "Course Quality Guidelines",
              description:
                "Meet HRX LMS audio, HD video, and accessibility standards for smooth approval.",
              icon: ShieldCheck,
              gradient: "from-[#E0E7FF] to-[#EEF2FF]",
            },
            {
              slug: "grow-teaching-business",
              title: "Grow Your Teaching Business",
              description:
                "Use Market Insights, learner reviews, and pricing strategies to grow enrollments.",
              icon: TrendingUp,
              gradient: "from-[#FEF3C7] to-[#FFFBEB]",
            },
            {
              slug: "instructor-communication",
              title: "Instructor Communication",
              description:
                "Engage learners with timely Q&A answers, cohort announcements, and grading feedback.",
              icon: MessageSquare,
              gradient: "from-[#FCE7F3] to-[#FDF2F8]",
            },
            {
              slug: "instructor-help-support",
              title: "Instructor Help & Support",
              description:
                "Find answers on payout settings, course review status, and platform policies.",
              icon: HelpCircle,
              gradient: "from-[#E2E8F0] to-[#F8FAFC]",
            },
          ].map((cat) => {
            const Icon = cat.icon;
            return (
              <div
                key={cat.slug}
                className="flex flex-col justify-between overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-2xs"
              >
                <div>
                  <div
                    className={`flex h-28 items-center justify-center bg-gradient-to-br ${cat.gradient}`}
                  >
                    <div className="flex size-14 items-center justify-center rounded-full bg-white text-[#6D28D9] shadow-xs">
                      <Icon className="size-7" />
                    </div>
                  </div>
                  <div className="p-5">
                    <h3 className="text-base font-bold text-[#171717]">
                      {cat.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                      {cat.description}
                    </p>
                  </div>
                </div>
                <div className="border-t border-[#E2E8F0] px-5 py-3">
                  <Link
                    to={`/instructor/resources/teaching-center/${cat.slug}`}
                    className="text-xs font-semibold text-[#6D28D9] underline underline-offset-4 hover:text-[#5B21B6]"
                  >
                    Learn More
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
