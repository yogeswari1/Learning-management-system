import { useMemo, useState } from "react";
import {
  ChevronRight,
  CreditCard,
  Globe,
  Lock,
  PlaySquare,
  Search,
  Tag,
  User,
  Wrench,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/useAuth";

interface HelpItem {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  actionLabel: string;
  actionTo: string;
}

const FAQ_ITEMS: HelpItem[] = [
  {
    id: "promotional-agreements",
    title: "Instructor Promotional Agreements and HRX LMS Deals",
    summary:
      "Learn how HRX LMS promotional campaigns and seasonal deals help surface your published courses to enterprise learners.",
    steps: [
      "Opt into HRX LMS promotional campaigns from your Instructor Profile or Course settings.",
      "Review discount windows and revenue share breakdowns in Revenue.",
    ],
    actionLabel: "Open Revenue",
    actionTo: "/instructor/revenue",
  },
  {
    id: "premium-instructor",
    title: "How to become a Premium Instructor",
    summary:
      "Approved HRX LMS instructors can publish paid courses once payout settings and profile details are complete.",
    steps: [
      "Complete your Instructor Profile headline and biography.",
      "Configure your payout method in Payout Settings.",
    ],
    actionLabel: "Open Payout Settings",
    actionTo: "/instructor/resources/help/instructor-payments",
  },
  {
    id: "teaching-faq",
    title: "Teaching on HRX LMS: Frequently asked questions",
    summary:
      "Answers to common questions about course approval, curriculum structure, and learner engagement.",
    steps: [
      "Submit draft courses for Super Admin review from Instructor Courses.",
      "Respond to learner Q&A and grade assignments in Communication.",
    ],
    actionLabel: "Open Teaching Center",
    actionTo: "/instructor/resources/help/trust-safety",
  },
  {
    id: "revenue-share",
    title: "Instructor revenue share",
    summary:
      "Understand how net course revenue is calculated and tracked in your HRX LMS Instructor Dashboard.",
    steps: [
      "View course-level enrollment revenue in Performance → Revenue.",
      "Track payout schedules in Payout Settings.",
    ],
    actionLabel: "Open Revenue",
    actionTo: "/instructor/revenue",
  },
  {
    id: "quality-checklist",
    title: "HRX LMS Course Quality Checklist",
    summary:
      "Verify HD video, clear audio, and structured learning outcomes before submitting your course.",
    steps: [
      "Run a 2-minute Test Video check before recording your full curriculum.",
      "Review Content Quality checks for every section and lecture.",
    ],
    actionLabel: "Open Test Video",
    actionTo: "/instructor/tools/test-video",
  },
  {
    id: "coupons-referrals",
    title: "Promote your course with coupons and referral links",
    summary:
      "Use HRX LMS promotional tools and Market Insights keywords to drive targeted enrollments.",
    steps: [
      "Create promotional coupons in Instructor Tools.",
      "Research high-intent keywords in Market Insights.",
    ],
    actionLabel: "Open Market Insights",
    actionTo: "/instructor/resources/help/selling-promotion",
  },
];

const HELP_TOPICS: Array<
  HelpItem & { icon: typeof Wrench; description: string }
> = [
  {
    id: "course-management",
    title: "Course management",
    description: "Maintain your course and engage with learners",
    icon: Wrench,
    summary:
      "Manage published courses, update curriculum lectures, and respond to learner Q&A.",
    steps: [
      "Open Instructor Courses to edit titles, pricing, or curriculum.",
      "Use Announcements and Q&A to keep learners engaged.",
    ],
    actionLabel: "Open Courses",
    actionTo: "/instructor/resources/help/course-management",
  },
  {
    id: "selling-promotion",
    title: "Selling & promotion",
    description: "Learn about the announcement and promotional tools.",
    icon: Tag,
    summary:
      "Grow your course reach with HRX LMS promotional coupons, announcements, and Market Insights.",
    steps: [
      "Analyze topic demand in Market Insights.",
      "Publish course announcements for enrolled learners.",
    ],
    actionLabel: "Open Market Insights",
    actionTo: "/instructor/resources/help/selling-promotion",
  },
  {
    id: "instructor-payments",
    title: "Instructor payments",
    description: "Understand the revenue share and how to receive payments.",
    icon: CreditCard,
    summary:
      "Configure your payout account and monitor monthly earnings in HRX LMS.",
    steps: [
      "Verify your payout details in Payout Settings.",
      "Track verified enrollment revenue in Performance → Revenue.",
    ],
    actionLabel: "Open Payout Settings",
    actionTo: "/instructor/resources/help/instructor-payments",
  },
  {
    id: "course-building",
    title: "Course building",
    description: "Build your course curriculum and landing page.",
    icon: PlaySquare,
    summary:
      "Create sections, upload HD video lessons, and add quizzes or assignments.",
    steps: [
      "Start a new course in Create New Course.",
      "Test your recording setup with Test Video.",
    ],
    actionLabel: "Create New Course",
    actionTo: "/instructor/resources/help/course-building",
  },
  {
    id: "trust-safety",
    title: "Trust & Safety",
    description: "Trust & Safety information and reporting",
    icon: Lock,
    summary:
      "Review HRX LMS content standards, academic integrity, and instructor policies.",
    steps: [
      "Ensure all course materials are original or properly licensed.",
      "Follow HRX LMS community guidelines in all discussions.",
    ],
    actionLabel: "Open Teaching Center",
    actionTo: "/instructor/resources/help/trust-safety",
  },
  {
    id: "account-profile",
    title: "Account & Profile",
    description: "Manage your account settings.",
    icon: User,
    summary:
      "Update your instructor headline, biography, and portal preferences.",
    steps: [
      "Edit your public instructor profile in Instructor Profile.",
      "Switch seamlessly between Learner and Instructor portals.",
    ],
    actionLabel: "Open Instructor Profile",
    actionTo: "/instructor/resources/help/account-profile",
  },
];

export function InstructorHelpSupportPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<HelpItem | null>(null);
  const [showCases, setShowCases] = useState(false);

  const allItems = useMemo(() => [...FAQ_ITEMS, ...HELP_TOPICS], []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#171717]">
      {/* Top Bar */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-5 text-xs font-medium text-[#334155]">
            <Link
              to="/instructor/resources"
              className="hover:text-[#6D28D9]"
            >
              Back to HRX LMS
            </Link>
            <button
              type="button"
              onClick={() => {
                setShowCases((v) => !v);
                setSelectedItem(null);
              }}
              className={`hover:text-[#6D28D9] ${
                showCases ? "font-semibold text-[#6D28D9]" : ""
              }`}
            >
              All Cases
            </button>
          </div>

          <Link
            to="/instructor"
            className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#171717]"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-[#6D28D9] text-xs font-bold text-white">
              H
            </span>
            <span className="text-base">HRX LMS</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void logout()}
              className="border-[#6D28D9] text-xs font-semibold text-[#6D28D9] hover:bg-[#F5F3FF]"
            >
              Log Out
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Language selector"
              className="size-8 border-[#6D28D9] text-[#6D28D9]"
            >
              <Globe className="size-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Banner with Search */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#FDE68A] via-[#DDD6FE] to-[#8B5CF6] py-14">
        <div className="mx-auto max-w-xl px-4">
          <div className="relative rounded-sm bg-white p-6 shadow-md">
            <h1 className="text-center text-2xl font-extrabold text-[#171717] sm:text-3xl">
              How may we help you?
            </h1>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchResults.length > 0) {
                  setSelectedItem(searchResults[0]);
                }
              }}
              className="mt-4 flex items-center rounded-sm border border-[#CBD5E1] bg-white px-3 py-2 focus-within:border-[#6D28D9]"
            >
              <Search className="mr-2 size-4 text-[#64748B]" />
              <input
                type="text"
                aria-label="Search for solutions"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for solutions"
                className="w-full bg-transparent text-sm text-[#171717] outline-none placeholder:text-[#64748B]"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear solution search"
                  onClick={() => setQuery("")}
                  className="text-[#64748B] hover:text-[#171717]"
                >
                  <X className="size-4" />
                </button>
              )}
            </form>

            {query.trim() && (
              <div
                role="listbox"
                aria-label="Help article search results"
                className="mt-2 max-h-60 overflow-y-auto rounded-md border border-[#E2E8F0] bg-white py-1"
              >
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-[#64748B]">
                    No help articles found for &ldquo;{query}&rdquo;.
                  </p>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      onClick={() => {
                        setSelectedItem(item);
                        setQuery("");
                      }}
                      className="block w-full px-3 py-2 text-left text-xs font-medium text-[#171717] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                    >
                      {item.title}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl space-y-12 px-4 py-12 sm:px-6">
        {showCases && (
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Your Support Cases
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-[#475569]">
              No open support cases. Select any FAQ or topic below to view
              self-service solutions.
            </CardContent>
          </Card>
        )}

        {selectedItem && (
          <Card className="border-[#6D28D9]/40 bg-white">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-[#E2E8F0]">
              <div>
                <CardTitle className="text-lg font-bold text-[#171717]">
                  {selectedItem.title}
                </CardTitle>
                <p className="mt-1 text-sm text-[#475569]">
                  {selectedItem.summary}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close help article"
                onClick={() => setSelectedItem(null)}
                className="text-[#64748B] hover:text-[#171717]"
              >
                <X className="size-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <ol className="list-decimal space-y-2 pl-5 text-sm text-[#334155]">
                {selectedItem.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <Button
                type="button"
                size="sm"
                className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                onClick={() => navigate(selectedItem.actionTo)}
              >
                {selectedItem.actionLabel}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Frequently asked questions */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#171717]">
            Frequently asked questions
          </h2>
          <div className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
            {FAQ_ITEMS.map((faq) => (
              <button
                key={faq.id}
                type="button"
                onClick={() => setSelectedItem(faq)}
                className="flex items-center justify-between border-b border-[#E2E8F0] py-3 text-left text-xs font-semibold text-[#171717] transition-colors hover:text-[#6D28D9]"
              >
                <span>{faq.title}</span>
                <ChevronRight className="size-4 shrink-0 text-[#64748B]" />
              </button>
            ))}
          </div>
        </section>

        {/* Select a topic to search for help */}
        <section className="space-y-5">
          <h2 className="text-xl font-bold text-[#171717]">
            Select a topic to search for help
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {HELP_TOPICS.map((topic) => {
              const Icon = topic.icon;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => navigate(topic.actionTo)}
                  className="flex flex-col items-start rounded-sm border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#6D28D9]"
                >
                  <div className="flex size-8 items-center justify-center rounded-full bg-[#171717] text-white">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-[#171717]">
                    {topic.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {topic.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
