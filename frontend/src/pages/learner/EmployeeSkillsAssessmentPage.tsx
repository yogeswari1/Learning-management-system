import { useEffect, useState } from "react";
import { Compass, PlayCircle, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { authenticatedFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

interface SkillItem {
  skill: string;
  score: number;
  courses_count: number;
  gap: number;
}

interface SuggestedCourse {
  id: string;
  title: string;
  category: string;
  level: string;
  duration_label: string;
}

export function EmployeeSkillsAssessmentPage() {
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [plan, setPlan] = useState<SuggestedCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authenticatedFetch("/api/v1/organizations/employee/hub/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setSkills(d.skills || []);
          setPlan(d.personalized_plan || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skills Assessment & Personalized Plan"
        description="Evaluate your current skill proficiency from completed coursework and bridge skill gaps."
        badge="Development"
      />

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-5 text-[#6D28D9]" />
              <h2 className="text-base font-bold text-[#171717] dark:text-white">
                Skill Proficiency & Gaps
              </h2>
            </div>
            {skills.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                Enroll in courses to generate your live skill assessment.
              </p>
            ) : (
              <div className="space-y-4">
                {skills.map((s) => (
                  <div key={s.skill} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717] dark:text-white">
                        {s.skill} ({s.courses_count} courses)
                      </span>
                      <span className="font-semibold text-[#6D28D9]">
                        {s.score}% {s.gap > 0 ? `· ${s.gap}% gap to target` : "· Target met"}
                      </span>
                    </div>
                    <ProgressBar value={s.score} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Compass className="size-5 text-[#6D28D9]" />
              <h2 className="text-base font-bold text-[#171717] dark:text-white">
                Personalized Learning Plan
              </h2>
            </div>
            <div className="space-y-3">
              {plan.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#171717] dark:text-white">
                      {c.title}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <Badge variant="outline">{c.category}</Badge>
                      <span className="text-[11px] text-[#64748B]">
                        {c.level} · {c.duration_label}
                      </span>
                    </div>
                  </div>
                  <Link
                    to={`/learn/courses/${encodeURIComponent(c.id)}`}
                    className={cn(buttonVariants({ variant: "default", size: "xs" }), "shrink-0 gap-1")}
                  >
                    <PlayCircle className="size-3.5" />
                    View Course
                  </Link>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
