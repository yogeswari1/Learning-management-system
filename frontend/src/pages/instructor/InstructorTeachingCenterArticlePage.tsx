import { ArrowLeft, BookOpen, CheckCircle2, Compass, HelpCircle, MessageSquare, ShieldCheck, TrendingUp } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface TeachingArticle {
  slug: string;
  title: string;
  summary: string;
  steps: string[];
  tips: string[];
  example: string;
  actionLabel: string;
  actionTo: string;
}

export const TEACHING_ARTICLES: Record<string, TeachingArticle> = {
  "getting-started": {
    slug: "getting-started",
    title: "Getting Started with HRX LMS",
    summary:
      "Set up your HRX LMS instructor profile, understand portal workflows, and prepare your teaching workspace.",
    steps: [
      "Complete your Instructor Profile headline, biography, and expertise areas.",
      "Explore Market Insights to validate learner demand before outlining your curriculum.",
      "Review the HRX LMS publishing workflow from Draft to Super Admin approval.",
    ],
    tips: [
      "Keep your instructor bio focused on practical outcomes learners will achieve.",
      "Use your existing HRX LMS session to switch seamlessly between Learner and Instructor portals.",
    ],
    example:
      "Example: An instructor teaching Full Stack React & Django outlines 3–5 clear learning outcomes before recording the first lecture.",
    actionLabel: "Open Instructor Profile",
    actionTo: "/instructor/profile",
  },
  "create-first-course": {
    slug: "create-first-course",
    title: "Create Your First Course",
    summary:
      "Structure sections, record crisp video lessons, and add assessments and assignments.",
    steps: [
      "Open Create New Course and define your title, category, level, and pricing.",
      "Organize content into logical sections with 5–12 minute video lectures.",
      "Add at least one quiz assessment or hands-on assignment to reinforce learning.",
    ],
    tips: [
      "Start with a 2-minute Test Video to verify audio clarity and lighting.",
      "Include downloadable starter code or checklists where appropriate.",
    ],
    example:
      "Example: Section 1 introduces core architecture; Section 2 walks through a real-world build with a 10-question quiz.",
    actionLabel: "Create New Course",
    actionTo: "/instructor/courses/new",
  },
  "course-quality": {
    slug: "course-quality",
    title: "Course Quality Guidelines",
    summary:
      "Meet HRX LMS audio, video, accessibility, and curriculum standards for faster approval.",
    steps: [
      "Record in 720p or 1080p HD (16:9 widescreen) with minimal background noise.",
      "Ensure every lecture has a clear objective and accurate title.",
      "Run Content Quality checks before submitting your course for Super Admin review.",
    ],
    tips: [
      "Use an external USB or lavalier microphone 6–8 inches away.",
      "Include captions or readable slide text for accessibility.",
    ],
    example:
      "Example: Passing the Test Video check before recording a 20-lecture course prevents re-recording audio later.",
    actionLabel: "Open Test Video",
    actionTo: "/instructor/tools/test-video",
  },
  "grow-teaching-business": {
    slug: "grow-teaching-business",
    title: "Grow Your Teaching Business",
    summary:
      "Use Market Insights, learner reviews, and pricing strategies to grow enrollments.",
    steps: [
      "Research high-demand topics and top search keywords in Market Insights.",
      "Monitor student ratings and completion rates in Performance.",
      "Update course content regularly based on learner feedback.",
    ],
    tips: [
      "Respond promptly to early learner questions to build strong course ratings.",
      "Highlight concrete portfolio projects in your course description.",
    ],
    example:
      "Example: Refining a course title with high-intent keywords from Market Insights improves discovery.",
    actionLabel: "Open Market Insights",
    actionTo: "/instructor/tools/market-insights",
  },
  "instructor-communication": {
    slug: "instructor-communication",
    title: "Instructor Communication",
    summary:
      "Keep learners engaged through Q&A threads, announcements, and assignment feedback.",
    steps: [
      "Check unanswered Q&A threads daily and provide clear, actionable answers.",
      "Publish cohort announcements when adding new lectures or practice labs.",
      "Grade submitted assignments with constructive feedback.",
    ],
    tips: [
      "Pin common troubleshooting steps in Q&A replies to help future learners.",
      "Keep announcements concise and focused on learner next steps.",
    ],
    example:
      "Example: Posting a weekly announcement summarizing key takeaways boosts course completion.",
    actionLabel: "Open Q&A",
    actionTo: "/instructor/questions",
  },
  "instructor-help-support": {
    slug: "instructor-help-support",
    title: "Instructor Help & Support",
    summary:
      "Find answers to common HRX LMS instructor questions, payout settings, and policy guidance.",
    steps: [
      "Verify your payout settings and tax/account details in Payout Settings.",
      "Check course submission status in Instructor Courses.",
      "Use Instructor Resources and Community for peer guidance.",
    ],
    tips: [
      "Review rejection notes in your course list if a submission needs updates.",
      "Keep your contact email verified for important platform notifications.",
    ],
    example:
      "Example: Checking Payout Settings before your first published course ensures smooth revenue tracking.",
    actionLabel: "Open Payout Settings",
    actionTo: "/instructor/payouts",
  },
};

const ARTICLE_ICONS: Record<string, typeof BookOpen> = {
  "getting-started": Compass,
  "create-first-course": BookOpen,
  "course-quality": ShieldCheck,
  "grow-teaching-business": TrendingUp,
  "instructor-communication": MessageSquare,
  "instructor-help-support": HelpCircle,
};

export function InstructorTeachingCenterArticlePage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const article = TEACHING_ARTICLES[slug];

  if (!article) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#171717]">Guide not found</h1>
        <p className="mt-2 text-sm text-[#64748B]">
          The requested HRX LMS Teaching Center guide does not exist.
        </p>
        <Button
          type="button"
          className="mt-6 bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
          onClick={() => navigate("/instructor/resources/teaching-center")}
        >
          Back to Teaching Center
        </Button>
      </div>
    );
  }

  const Icon = ARTICLE_ICONS[article.slug] ?? BookOpen;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#171717]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/instructor/resources/teaching-center"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Teaching Center</span>
          </Link>
          <span className="text-xs font-bold tracking-wide uppercase text-[#64748B]">
            HRX LMS Teaching Guide
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="space-y-3 border-b border-[#E2E8F0]">
            <div className="flex size-12 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#6D28D9]">
              <Icon className="size-6" />
            </div>
            <CardTitle className="text-2xl font-extrabold text-[#171717]">
              {article.title}
            </CardTitle>
            <p className="text-sm text-[#475569]">{article.summary}</p>
          </CardHeader>

          <CardContent className="space-y-6 pt-6">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#171717]">
                Step-by-Step Instructions
              </h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#334155]">
                {article.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#171717]">
                Practical Tips
              </h2>
              <ul className="mt-3 space-y-2">
                {article.tips.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2 text-sm text-[#334155]"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#16A36A]" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#334155]">
              {article.example}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/instructor/resources/teaching-center")}
              >
                Back to Teaching Center
              </Button>
              <Button
                type="button"
                className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                onClick={() => navigate(article.actionTo)}
              >
                {article.actionLabel}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
