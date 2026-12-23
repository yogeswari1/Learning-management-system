import { useEffect, useState } from "react";
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  Clock3,
  Eye,
  Gauge,
  GraduationCap,
  MousePointerClick,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/PageHeader";
import { InstructorSecondaryNavigation } from "@/pages/instructor/InstructorSecondaryNavigation";
import { InstructorKpiGrid, InstructorPanel } from "@/pages/instructor/InstructorInsights";
import {
  fetchInstructorPerformanceAnalytics,
  type InstructorPerformanceAnalyticsResponse,
} from "@/lib/instructors-api";

function usePerformanceAnalytics() {
  const [data, setData] = useState<InstructorPerformanceAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchInstructorPerformanceAnalytics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load analytics.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { data, loading, error };
}

function DemoAnalyticsBanner({ isDemo }: { isDemo?: boolean }) {
  if (!isDemo) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-violet-200 bg-violet-50/70 px-3.5 py-2 text-xs text-violet-900">
      <span>
        <strong>Demo Analytics:</strong> Displaying seeded showcase performance metrics linked to your instructor profile.
      </span>
      <Badge variant="secondary" className="bg-violet-100 text-violet-800">
        Demo Data
      </Badge>
    </div>
  );
}

export function InstructorEngagementPage() {
  const { data, loading, error } = usePerformanceAnalytics();
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");

  const summary = data?.engagement_data?.summary;
  const trends =
    period === "weekly"
      ? data?.engagement_data?.weekly_trends ?? []
      : data?.engagement_data?.monthly_trends ?? [];
  const courses = data?.engagement_data?.course_comparison ?? [];
  const maxLearners = Math.max(1, ...trends.map((t) => t.active_learners));

  const kpis = [
    {
      label: "Total Learners",
      value: summary?.total_learners ?? 0,
      icon: Users,
      detail: "Total enrolled learners",
    },
    {
      label: "Active Learners",
      value: summary?.active_learners ?? 0,
      icon: Activity,
      detail: "Learners active in period",
    },
    {
      label: "Course Completion",
      value: `${summary?.completion_rate ?? 0}%`,
      icon: CheckCircle2,
      detail: "Average completion rate",
    },
    {
      label: "Avg Learning Time",
      value: `${summary?.avg_learning_hours ?? 0} hrs`,
      icon: Clock3,
      detail: "Per active learner",
    },
    {
      label: "Assignment Submission",
      value: `${summary?.assignment_submission_rate ?? 0}%`,
      icon: GraduationCap,
      detail: "Submitted on schedule",
    },
    {
      label: "Quiz Participation",
      value: `${summary?.quiz_participation_rate ?? 0}%`,
      icon: Gauge,
      detail: "Quiz & assessment attempts",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Performance"
        title="Engagement"
        description="Track learner activity, completion rates, study time, and course-wise engagement."
        actions={
          <div className="flex items-center gap-1.5 rounded-lg border border-[#E8E4F3] bg-white p-1">
            {(["weekly", "monthly"] as const).map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={period === p ? "default" : "ghost"}
                className={period === p ? "bg-[#6D28D9] text-white" : ""}
                onClick={() => setPeriod(p)}
              >
                {p === "weekly" ? "Weekly" : "Monthly"}
              </Button>
            ))}
          </div>
        }
      />
      <InstructorSecondaryNavigation section="performance" />
      <DemoAnalyticsBanner isDemo={data?.is_demo} />
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      <InstructorKpiGrid items={kpis} loading={loading} />

      <div className="grid gap-5 lg:grid-cols-2">
        <InstructorPanel
          title={period === "weekly" ? "Weekly Learner Activity" : "Monthly Learner Activity"}
          description="Active learners and engagement percentage over time."
        >
          {trends.length === 0 ? (
            <p className="text-sm text-[#64748B]">No engagement trend data available yet.</p>
          ) : (
            <div className="space-y-3">
              {trends.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#334155]">{item.label}</span>
                    <span className="text-[#64748B]">
                      {item.active_learners} learners · {item.engagement_rate}% · {item.hours}h
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div
                      className="h-full rounded-full bg-[#6D28D9] transition-all"
                      style={{ width: `${Math.round((item.active_learners / maxLearners) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </InstructorPanel>

        <InstructorPanel
          title="Engagement Breakdown"
          description="Lecture engagement, retention, assignment, and quiz participation."
        >
          <div className="space-y-3">
            {[
              { label: "Lecture Engagement Rate", value: summary?.lecture_engagement_rate ?? 0 },
              { label: "Learner Retention Rate", value: summary?.retention_rate ?? 0 },
              { label: "Quiz Participation", value: summary?.quiz_participation_rate ?? 0 },
              { label: "Assignment Submission", value: summary?.assignment_submission_rate ?? 0 },
              { label: "Course Completion", value: summary?.completion_rate ?? 0 },
            ].map((metric) => (
              <div key={metric.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#334155]">{metric.label}</span>
                  <span className="font-semibold text-[#6D28D9]">{metric.value}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${Math.min(100, metric.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </InstructorPanel>
      </div>

      <InstructorPanel
        title="Course-wise Engagement Comparison"
        description="Compare active learners, completion rate, and average study hours across courses."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-3 py-3 font-semibold">Course</th>
                <th className="px-3 py-3 text-right font-semibold">Active Learners</th>
                <th className="px-3 py-3 text-right font-semibold">Completion</th>
                <th className="px-3 py-3 text-right font-semibold">Avg Hours</th>
                <th className="px-3 py-3 text-right font-semibold">Assignments</th>
                <th className="px-3 py-3 text-right font-semibold">Quizzes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {courses.map((course) => (
                <tr key={course.course_title} className="hover:bg-[#FAF9FC]">
                  <td className="px-3 py-3 font-semibold text-[#334155]">{course.course_title}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.active_learners}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.completion_rate}%</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.avg_learning_hours}h</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.assignment_submission_rate}%</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.quiz_participation_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InstructorPanel>
    </div>
  );
}

export function InstructorContentQualityPage() {
  const { data, loading, error } = usePerformanceAnalytics();
  const summary = data?.content_quality_data?.summary;
  const distribution = data?.content_quality_data?.rating_distribution ?? [];
  const courses = data?.content_quality_data?.course_comparison ?? [];
  const recommendations = data?.content_quality_data?.recommendations ?? [];

  const kpis = [
    {
      label: "Overall Quality Score",
      value: `${summary?.overall_score ?? 0}/100`,
      icon: Award,
      detail: "Composite content quality index",
    },
    {
      label: "Average Course Rating",
      value: `${summary?.avg_rating ?? 0}/5`,
      icon: Star,
      detail: "Across student reviews",
    },
    {
      label: "Video Quality",
      value: `${summary?.video_quality ?? 0}%`,
      icon: Sparkles,
      detail: "HD clarity & framing",
    },
    {
      label: "Audio Quality",
      value: `${summary?.audio_quality ?? 0}%`,
      icon: BarChart3,
      detail: "Voice clarity & levels",
    },
    {
      label: "Course Structure",
      value: `${summary?.course_structure ?? 0}%`,
      icon: CheckCircle2,
      detail: "Pacing & curriculum flow",
    },
    {
      label: "Assessment Quality",
      value: `${summary?.assessment_quality ?? 0}%`,
      icon: Gauge,
      detail: "Quiz & project alignment",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Performance"
        title="Content Quality"
        description="Review video/audio quality scores, course structure, ratings, and improvement recommendations."
      />
      <InstructorSecondaryNavigation section="performance" />
      <DemoAnalyticsBanner isDemo={data?.is_demo} />
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      <InstructorKpiGrid items={kpis} loading={loading} />

      <div className="grid gap-5 lg:grid-cols-2">
        <InstructorPanel
          title="Rating Distribution"
          description="Breakdown of student ratings across published courses."
        >
          <div className="space-y-3">
            {distribution.map((row) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <span className="w-12 font-semibold text-[#334155]">{row.stars} ★</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{ width: `${row.percentage}%` }}
                  />
                </div>
                <span className="w-20 text-right text-[#64748B]">
                  {row.percentage}% ({row.count})
                </span>
              </div>
            ))}
          </div>
        </InstructorPanel>

        <InstructorPanel
          title="Improvement Recommendations"
          description="Actionable suggestions to raise lecture completion and quality scores."
        >
          <div className="space-y-3">
            {recommendations.map((rec) => (
              <Card key={rec.title} className="border-[#E8E4F3] shadow-none">
                <CardContent className="space-y-1 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#171717]">{rec.title}</span>
                    <Badge variant={rec.impact === "High" ? "default" : "secondary"}>
                      {rec.impact} impact
                    </Badge>
                  </div>
                  <p className="text-xs text-[#64748B]">{rec.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </InstructorPanel>
      </div>

      <InstructorPanel
        title="Course-wise Quality Comparison"
        description="Quality scores and lecture completion across your courses."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-3 py-3 font-semibold">Course</th>
                <th className="px-3 py-3 text-right font-semibold">Overall</th>
                <th className="px-3 py-3 text-right font-semibold">Rating</th>
                <th className="px-3 py-3 text-right font-semibold">Video</th>
                <th className="px-3 py-3 text-right font-semibold">Audio</th>
                <th className="px-3 py-3 text-right font-semibold">Structure</th>
                <th className="px-3 py-3 text-right font-semibold">Completion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {courses.map((course) => (
                <tr key={course.course_title} className="hover:bg-[#FAF9FC]">
                  <td className="px-3 py-3 font-semibold text-[#334155]">{course.course_title}</td>
                  <td className="px-3 py-3 text-right font-semibold text-[#6D28D9]">{course.overall_score}/100</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.rating}/5</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.video_quality}%</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.audio_quality}%</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.course_structure}%</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.lecture_completion_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InstructorPanel>
    </div>
  );
}

export function InstructorTrafficConversionPage() {
  const { data, loading, error } = usePerformanceAnalytics();
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");

  const summary = data?.traffic_conversion_data?.summary;
  const sources = data?.traffic_conversion_data?.traffic_sources ?? [];
  const trends =
    period === "daily"
      ? data?.traffic_conversion_data?.daily_trends ?? []
      : period === "weekly"
        ? data?.traffic_conversion_data?.weekly_trends ?? []
        : data?.traffic_conversion_data?.monthly_trends ?? [];
  const topCourses = data?.traffic_conversion_data?.top_courses ?? [];
  const maxVisitors = Math.max(1, ...trends.map((t) => t.visitors));

  const kpis = [
    {
      label: "Total Visitors",
      value: (summary?.total_visitors ?? 0).toLocaleString(),
      icon: Users,
      detail: `${(summary?.unique_visitors ?? 0).toLocaleString()} unique visitors`,
    },
    {
      label: "Page Views",
      value: (summary?.page_views ?? 0).toLocaleString(),
      icon: Eye,
      detail: `${(summary?.impressions ?? 0).toLocaleString()} impressions`,
    },
    {
      label: "Click-Through Rate",
      value: `${summary?.ctr ?? 0}%`,
      icon: MousePointerClick,
      detail: "Search & catalog CTR",
    },
    {
      label: "Course Enrollments",
      value: (summary?.enrollments ?? 0).toLocaleString(),
      icon: GraduationCap,
      detail: "Converted enrollments",
    },
    {
      label: "Conversion Rate",
      value: `${summary?.conversion_rate ?? 0}%`,
      icon: TrendingUp,
      detail: "Visitors to enrollments",
    },
  ];

  const sourceColors = ["#6D28D9", "#10B981", "#F59E0B", "#3B82F6"];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Performance"
        title="Traffic & Conversion"
        description="Analyze course visitors, traffic sources, click-through rates, and enrollment conversions."
        actions={
          <div className="flex items-center gap-1.5 rounded-lg border border-[#E8E4F3] bg-white p-1">
            {(["daily", "weekly", "monthly"] as const).map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={period === p ? "default" : "ghost"}
                className={period === p ? "bg-[#6D28D9] text-white" : ""}
                onClick={() => setPeriod(p)}
              >
                {p === "daily" ? "Daily" : p === "weekly" ? "Weekly" : "Monthly"}
              </Button>
            ))}
          </div>
        }
      />
      <InstructorSecondaryNavigation section="performance" />
      <DemoAnalyticsBanner isDemo={data?.is_demo} />
      {error && (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      <InstructorKpiGrid items={kpis} loading={loading} />

      <div className="grid gap-5 lg:grid-cols-2">
        <InstructorPanel
          title={`${period.charAt(0).toUpperCase() + period.slice(1)} Traffic & Enrollment Trend`}
          description="Visitor volume and resulting course enrollments."
        >
          <div className="space-y-3">
            {trends.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#334155]">{item.label}</span>
                  <span className="text-[#64748B]">
                    {item.visitors.toLocaleString()} visitors · {item.enrollments} enrollments
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full bg-[#6D28D9]"
                    style={{ width: `${Math.round((item.visitors / maxVisitors) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </InstructorPanel>

        <InstructorPanel
          title="Traffic Sources"
          description="Share of visitors by acquisition channel."
        >
          <div className="space-y-3">
            {sources.map((src, idx) => (
              <div key={src.source} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-medium text-[#334155]">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: sourceColors[idx % sourceColors.length] }}
                    />
                    {src.source}
                  </span>
                  <span className="text-[#64748B]">
                    {src.percentage}% ({src.visitors.toLocaleString()})
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${src.percentage}%`,
                      backgroundColor: sourceColors[idx % sourceColors.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </InstructorPanel>
      </div>

      <InstructorPanel
        title="Top-Performing Courses"
        description="Course-wise visitors, page views, CTR, and enrollment conversion."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-3 py-3 font-semibold">Course</th>
                <th className="px-3 py-3 text-right font-semibold">Visitors</th>
                <th className="px-3 py-3 text-right font-semibold">Page Views</th>
                <th className="px-3 py-3 text-right font-semibold">CTR</th>
                <th className="px-3 py-3 text-right font-semibold">Enrollments</th>
                <th className="px-3 py-3 text-right font-semibold">Conversion Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {topCourses.map((course) => (
                <tr key={course.course_title} className="hover:bg-[#FAF9FC]">
                  <td className="px-3 py-3 font-semibold text-[#334155]">{course.course_title}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.visitors.toLocaleString()}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.page_views.toLocaleString()}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{course.ctr}%</td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold">{course.enrollments}</td>
                  <td className="px-3 py-3 text-right tabular-nums font-semibold text-emerald-700">{course.conversion_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </InstructorPanel>
    </div>
  );
}
