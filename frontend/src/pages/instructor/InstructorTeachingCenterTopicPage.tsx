import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface TeachingCenterTopicDetail {
  slug: string;
  section: string;
  title: string;
  subtitle: string;
  highlights: string[];
  steps: Array<{ heading: string; detail: string }>;
  checklist: string[];
  actionLabel: string;
  actionTo: string;
}

export const TEACHING_CENTER_TOPICS: Record<string, TeachingCenterTopicDetail> = {
  "why-teach-online": {
    slug: "why-teach-online",
    section: "Teaching on HRX LMS",
    title: "Why teach online with HRX LMS",
    subtitle: "Reach enterprise and individual learners worldwide while building recurring course revenue.",
    highlights: ["Global learner reach", "Flexible self-paced publishing", "Built-in analytics & payouts"],
    steps: [
      { heading: "Share your real-world expertise", detail: "Turn your day-to-day engineering, design, or business workflows into structured video modules." },
      { heading: "Scale impact without scheduling limits", detail: "Record once and let thousands of learners study on demand with Q&A and assignments." },
      { heading: "Track outcomes with live analytics", detail: "Monitor enrollments, completion rates, and revenue directly from your Instructor Studio." },
    ],
    checklist: ["Identify your strongest teachable skill", "Define a clear learner outcome", "Review HRX LMS quality standards"],
    actionLabel: "Start a Draft Course",
    actionTo: "/instructor/courses/new",
  },
  "become-an-instructor": {
    slug: "become-an-instructor",
    section: "Teaching on HRX LMS",
    title: "How to become an instructor on HRX LMS",
    subtitle: "Complete onboarding, verify your profile, and publish your first course.",
    highlights: ["Single-session onboarding", "No separate login required", "Fast Super Admin review"],
    steps: [
      { heading: "Activate Teach on HRX", detail: "Use your existing HRX LMS learner account to submit your instructor profile." },
      { heading: "Build your first curriculum", detail: "Structure sections, video lectures, and practice exercises in the Course Wizard." },
      { heading: "Submit for quality review", detail: "Once approved, publish your course to the HRX LMS Learner Portal." },
    ],
    checklist: ["Complete instructor bio & headline", "Upload a 1–3 minute test video", "Submit first course for review"],
    actionLabel: "Open Instructor Profile",
    actionTo: "/instructor/profile",
  },
  "transforming-lives": {
    slug: "transforming-lives",
    section: "Teaching on HRX LMS",
    title: "Transforming Lives Through Education",
    subtitle: "How practical, project-based courses help learners switch careers and level up.",
    highlights: ["Project-based learning", "Career-ready skills", "High learner retention"],
    steps: [
      { heading: "Focus on real job tasks", detail: "Design assignments that mirror what learners will actually build on the job." },
      { heading: "Provide actionable feedback", detail: "Use Q&A and assignment comments to unblock learners quickly." },
    ],
    checklist: ["Include at least one portfolio project", "Add downloadable starter files"],
    actionLabel: "View Student Reviews",
    actionTo: "/instructor/performance/reviews",
  },
  "generative-ai-program": {
    slug: "generative-ai-program",
    section: "Teaching on HRX LMS",
    title: "HRX LMS Instructor Generative AI Program",
    subtitle: "Innovate responsibly with AI-assisted outlining, quiz drafting, and content guidelines.",
    highlights: ["Transparent AI disclosure", "Human-verified accuracy", "Faster curriculum planning"],
    steps: [
      { heading: "Use AI for brainstorming, not replacement", detail: "Draft quiz distractors and lecture outlines, then verify every technical detail yourself." },
      { heading: "Keep your authentic voice", detail: "Learners enroll for your personal insights, debugging stories, and live demos." },
    ],
    checklist: ["Verify all generated code examples", "Disclose AI-assisted visuals where applicable"],
    actionLabel: "Explore Production Hub",
    actionTo: "/instructor/production-hub/learn",
  },
  "marketing-benefits": {
    slug: "marketing-benefits",
    section: "Teaching on HRX LMS",
    title: "How HRX LMS marketing benefits you",
    subtitle: "Leverage marketplace discovery, category placement, and promotional bundles.",
    highlights: ["Organic catalog search", "Course bundle promotions", "Conversion tracking"],
    steps: [
      { heading: "Optimize your course landing page", detail: "Use clear keywords in your title and subtitle so learners find your course in search." },
      { heading: "Package related courses into bundles", detail: "Increase average order value by grouping complementary courses." },
    ],
    checklist: ["Add a compelling 16:9 thumbnail", "Publish at least 2 related courses for a bundle"],
    actionLabel: "Open Course Bundles",
    actionTo: "/instructor/courses/bundles",
  },
  "instructor-journey-resources": {
    slug: "instructor-journey-resources",
    section: "Teaching on HRX LMS",
    title: "Resources for your instructor journey",
    subtitle: "Everything you need from equipment advice to community discussions and support.",
    highlights: ["Equipment & studio guides", "Peer instructor community", "Dedicated support"],
    steps: [
      { heading: "Set up your recording space", detail: "Follow our audio, lighting, and camera recommendations." },
      { heading: "Connect with fellow instructors", detail: "Share milestones and get feedback in the Instructor Community." },
    ],
    checklist: ["Bookmark Equipment Advice", "Join Instructor Community"],
    actionLabel: "Open Resources Hub",
    actionTo: "/instructor/resources",
  },
  "hrx-business": {
    slug: "hrx-business",
    section: "Teaching on HRX LMS",
    title: "About HRX LMS Business",
    subtitle: "Deliver high-impact enterprise training to corporate engineering and leadership teams.",
    highlights: ["Enterprise cohort access", "Team skill analytics", "Higher engagement"],
    steps: [
      { heading: "Meet enterprise quality standards", detail: "Keep audio crisp, captions accurate, and modules modular for busy teams." },
      { heading: "Include practical assessments", detail: "Enterprise L&D teams prioritize courses with measurable quizzes and projects." },
    ],
    checklist: ["Add clear learning objectives", "Keep lectures under 10 minutes"],
    actionLabel: "View Revenue Analytics",
    actionTo: "/instructor/performance/revenue",
  },
  "connect-community": {
    slug: "connect-community",
    section: "Teaching on HRX LMS",
    title: "Connect with instructors in our community",
    subtitle: "Collaborate with published instructors, share teaching tips, and join webinars.",
    highlights: ["Published Instructor Club", "Studio U for new creators", "Monthly webinars"],
    steps: [
      { heading: "Introduce yourself in Studio U", detail: "Share your course topic and get early curriculum feedback." },
      { heading: "Learn from top-rated instructors", detail: "Browse threads on audio setup, student engagement, and launches." },
    ],
    checklist: ["Post your introduction", "Subscribe to community announcements"],
    actionLabel: "Go to Instructor Community",
    actionTo: "/instructor/resources/community",
  },
  "partner-program": {
    slug: "partner-program",
    section: "Teaching on HRX LMS",
    title: "About the HRX LMS Instructor Partner Program",
    subtitle: "Recognition, featured placement, and co-marketing for top-performing instructors.",
    highlights: ["Featured catalog placement", "Early access to tools", "Dedicated partner support"],
    steps: [
      { heading: "Maintain a 4.5+ course rating", detail: "Consistent learner satisfaction unlocks partner eligibility." },
      { heading: "Keep courses updated", detail: "Refresh frameworks and recordings annually to stay ahead." },
    ],
    checklist: ["Maintain 4.5+ average rating", "Respond to Q&A within 48 hours"],
    actionLabel: "Check Content Quality",
    actionTo: "/instructor/performance/content-quality",
  },
  "maggies-story": {
    slug: "maggies-story",
    section: "Teaching on HRX LMS",
    title: "Maggie's story: From employee to entrepreneur",
    subtitle: "How one instructor turned internal team workshops into a full-time HRX LMS catalog.",
    highlights: ["Started with 1 weekend course", "Grew to 5 published courses", "Built a loyal student base"],
    steps: [
      { heading: "Start small with what you already teach", detail: "Maggie recorded the exact onboarding workshop she gave new hires." },
      { heading: "Iterate based on student Q&A", detail: "Every repeated learner question became a new 4-minute bonus lecture." },
    ],
    checklist: ["List 3 questions colleagues always ask you", "Turn them into your first section"],
    actionLabel: "Create Your First Course",
    actionTo: "/instructor/courses/new",
  },
};

function buildFallbackTopic(slug: string): TeachingCenterTopicDetail {
  const title = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return {
    slug,
    section: "Teaching Center",
    title,
    subtitle: `Practical HRX LMS guide and action plan for ${title}.`,
    highlights: ["Actionable workflow", "HRX LMS best practices", "Direct studio integration"],
    steps: [
      { heading: "Plan your implementation", detail: `Review the core requirements for ${title} and align them with your course goals.` },
      { heading: "Apply in Instructor Studio", detail: "Use the built-in HRX LMS tools to execute and track your progress." },
    ],
    checklist: [`Review ${title} guidelines`, "Apply changes to your active course", "Verify in preview mode"],
    actionLabel: "Go to Instructor Courses",
    actionTo: "/instructor/courses",
  };
}

export function InstructorTeachingCenterTopicPage() {
  const { slug = "why-teach-online" } = useParams();
  const navigate = useNavigate();
  const topic = TEACHING_CENTER_TOPICS[slug] ?? buildFallbackTopic(slug);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <Link to="/instructor/resources/teaching-center" className="font-medium text-[#6D28D9] hover:underline">
            Teaching Center
          </Link>
          <ChevronRight className="size-3.5" />
          <span>{topic.section}</span>
          <ChevronRight className="size-3.5" />
          <span className="font-semibold text-[#171717]">{topic.title}</span>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back
        </Button>
      </div>

      <section className="rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-7 text-white shadow-md">
        <Badge className="mb-3 bg-white/15 text-white">{topic.section}</Badge>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{topic.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/85">{topic.subtitle}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {topic.highlights.map((item) => (
            <span key={item} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <Sparkles className="size-3" />
              {item}
            </span>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.6fr)]">
        <Card className="border-[#E8E4F3] shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="size-4 text-[#6D28D9]" />
              Step-by-Step Guide
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {topic.steps.map((step, idx) => (
              <div key={step.heading} className="rounded-lg border border-[#F1F5F9] bg-[#FAF9FC] p-4">
                <p className="text-sm font-bold text-[#171717]">
                  {idx + 1}. {step.heading}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">{step.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-[#E8E4F3] shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Action Checklist</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {topic.checklist.map((item) => (
              <label key={item} className="flex cursor-pointer items-start gap-2.5 text-xs text-[#334155]">
                <input
                  type="checkbox"
                  checked={Boolean(checked[item])}
                  onChange={() => setChecked((prev) => ({ ...prev, [item]: !prev[item] }))}
                  className="mt-0.5 accent-[#6D28D9]"
                />
                <span className={checked[item] ? "line-through text-[#94A3B8]" : ""}>{item}</span>
              </label>
            ))}
            <Button
              type="button"
              onClick={() => navigate(topic.actionTo)}
              className="mt-3 w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
            >
              <CheckCircle2 className="mr-1.5 size-4" />
              {topic.actionLabel}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
