import { ArrowRight, CheckCircle2, Layers, Sparkles } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AI_TRANSFORMATION_TOPICS,
  HOW_WE_DO_IT_TOPICS,
  WHAT_WE_DO_TOPICS,
  type BusinessNavTopic,
} from "@/data/businessPortalData";
import { cn } from "@/lib/utils";

interface BusinessTopicPageProps {
  section: "what-we-do" | "how-we-do-it" | "ai-transformations";
}

const SECTION_CONFIG: Record<
  BusinessTopicPageProps["section"],
  {
    basePath: string;
    sectionLabel: string;
    topics: BusinessNavTopic[];
    workflowSteps: Array<{ step: string; detail: string }>;
  }
> = {
  "what-we-do": {
    basePath: "/business/what-we-do",
    sectionLabel: "What We Do",
    topics: WHAT_WE_DO_TOPICS,
    workflowSteps: [
      {
        step: "1. Align Skills to Business Goals",
        detail: "Identify capability priorities across engineering, cloud, data, and leadership.",
      },
      {
        step: "2. Deploy Curated Tracks",
        detail: "Assign courses or sequenced learning paths to departments and teams.",
      },
      {
        step: "3. Measure Real Adoption",
        detail: "Track completions, learning hours, and department readiness in real time.",
      },
    ],
  },
  "how-we-do-it": {
    basePath: "/business/how-we-do-it",
    sectionLabel: "How We Do It",
    topics: HOW_WE_DO_IT_TOPICS,
    workflowSteps: [
      {
        step: "1. Expert-Led Instruction",
        detail: "Bite-sized video modules structured for busy enterprise schedules.",
      },
      {
        step: "2. Applied Practice & Labs",
        detail: "Hands-on coding exercises, quizzes, and real-world assignments.",
      },
      {
        step: "3. Accountability & Analytics",
        detail: "Deadlines, manager visibility, and downloadable CSV executive reports.",
      },
    ],
  },
  "ai-transformations": {
    basePath: "/business/ai-transformations",
    sectionLabel: "AI Transformations",
    topics: AI_TRANSFORMATION_TOPICS,
    workflowSteps: [
      {
        step: "1. Establish AI Fluency",
        detail: "Build baseline generative AI literacy across technical and business teams.",
      },
      {
        step: "2. Specialize by Role",
        detail: "Deepen applied ML, LLM engineering, and responsible AI governance skills.",
      },
      {
        step: "3. Scale AI Impact",
        detail: "Track organization-wide AI adoption across departments and learning paths.",
      },
    ],
  },
};

export function BusinessTopicPage({ section }: BusinessTopicPageProps) {
  const { slug } = useParams<{ slug?: string }>();
  const config = SECTION_CONFIG[section];
  const activeTopic =
    config.topics.find((t) => t.slug === slug) ?? config.topics[0];

  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      {/* Section Hero */}
      <section className="border-b border-[#E2E8F0] bg-[#171717] text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
                {section === "ai-transformations" && (
                  <Sparkles className="mr-1 size-3" />
                )}
                {activeTopic.eyebrow}
              </Badge>
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {activeTopic.title}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-slate-300">
                {activeTopic.heroDescription}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to={activeTopic.ctaTo}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "bg-[#6D28D9] hover:bg-[#5B21B6]"
                  )}
                >
                  <span>{activeTopic.ctaLabel}</span>
                  <ArrowRight className="size-4" />
                </Link>
                <a
                  href="/business#request-demo"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-slate-600 bg-transparent text-white hover:bg-white/10"
                  )}
                >
                  Request a Demo
                </a>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
              {activeTopic.outcomes.map((o) => (
                <Card
                  key={o.label}
                  className="border-slate-800 bg-slate-900/90 text-white"
                >
                  <CardContent className="flex items-center justify-between gap-4 p-4">
                    <span className="text-2xl font-extrabold text-[#A78BFA]">
                      {o.metric}
                    </span>
                    <span className="text-right text-xs text-slate-300">
                      {o.label}
                    </span>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Topic Switcher + Key Capabilities */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Navigation Rail */}
          <aside className="space-y-2 lg:col-span-4">
            <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
              {config.sectionLabel} Solutions
            </p>
            <div className="space-y-1.5">
              {config.topics.map((topic) => {
                const isActive = topic.slug === activeTopic.slug;
                return (
                  <Link
                    key={topic.slug}
                    to={`${config.basePath}/${topic.slug}`}
                    className={cn(
                      "block rounded-lg border px-4 py-3 transition-colors",
                      isActive
                        ? "border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                        : "border-[#E2E8F0] bg-white text-[#171717] hover:bg-[#F8FAFC]"
                    )}
                  >
                    <p className="text-sm font-bold">{topic.title}</p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {topic.summary}
                    </p>
                  </Link>
                );
              })}
            </div>
          </aside>

          {/* Right Detail Content */}
          <div className="space-y-6 lg:col-span-8">
            <Card className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <CardTitle className="text-xl">
                  Key Capabilities & Outcomes
                </CardTitle>
                <CardDescription>
                  How HRX Business delivers {activeTopic.title.toLowerCase()} for enterprise teams.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {activeTopic.highlights.map((h) => (
                  <div
                    key={h}
                    className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs font-medium text-[#171717]"
                  >
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                    <span>{h}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Layers className="size-4 text-[#6D28D9]" />
                  <span>Implementation Workflow</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                {config.workflowSteps.map((ws) => (
                  <div
                    key={ws.step}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                  >
                    <p className="text-xs font-bold text-[#6D28D9]">{ws.step}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                      {ws.detail}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
