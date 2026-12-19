import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  DollarSign,
  FileEdit,
  Globe,
  GraduationCap,
  Layers,
  PlusCircle,
  Star,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InstructorDashboardCharts } from "@/pages/instructor/InstructorDashboardCharts";
import {
  fetchInstructorDashboard,
  type InstructorDashboardPayload,
} from "@/lib/instructors-api";

function formatMoney(amount: number): string {
  return `$${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function InstructorDashboardPage() {
  const [data, setData] = useState<InstructorDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchInstructorDashboard();
        if (active) setData(res);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load instructor analytics."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const kpis = data?.kpis;
  const pendingReviews =
    (data?.status_summary?.submitted ?? 0) +
    (data?.status_summary?.under_review ?? 0);
  const kpiItems = [
    { label: "Total Courses", value: kpis?.total_courses ?? 0, icon: BookOpen, tone: "violet" },
    { label: "Published Courses", value: kpis?.published_courses ?? 0, icon: Globe, tone: "green" },
    { label: "Total Students", value: kpis?.total_students ?? 0, icon: Users, tone: "blue" },
    { label: "Total Enrollments", value: kpis?.total_enrollments ?? 0, icon: GraduationCap, tone: "violet" },
    { label: "Total Revenue", value: formatMoney(kpis?.total_revenue ?? 0), icon: DollarSign, tone: "green" },
    {
      label: "Average Course Rating",
      value:
        kpis?.average_rating !== null && kpis?.average_rating !== undefined
          ? `${kpis.average_rating.toFixed(1)} / 5`
          : "—",
      icon: Star,
      tone: "amber",
    },
    { label: "Pending Course Reviews", value: pendingReviews, icon: ClipboardCheck, tone: "amber" },
    { label: "Draft Courses", value: kpis?.draft_courses ?? 0, icon: FileEdit, tone: "slate" },
  ] as const;
  const performance = [...(data?.course_performance ?? [])].sort(
    (a, b) => b.revenue - a.revenue || b.enrollments - a.enrollments
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Instructor Workspace"
        title="Instructor Dashboard Overview"
        description={
          data?.demo_mode
            ? "Explore Alex Morgan's local demo courses, learner activity, and sample revenue."
            : "Monitor course publications, curriculum progress, real student enrollments, and verified review metrics."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/instructor/curriculum"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
                <Layers className="mr-1.5 h-3.5 w-3.5" />
                Manage Curriculum
            </Link>
            <Link
              to="/instructor/courses/new"
              className={buttonVariants({
                size: "sm",
                className: "bg-[#6D28D9] text-white hover:bg-[#5B21B6]",
              })}
            >
                <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
                Create New Course
            </Link>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section aria-label="Instructor overview KPIs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpiItems.map(({ label, value, icon: Icon, tone }) => (
            <Card
              key={label}
              className="border-[#E8E4F3] py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md"
            >
              <CardContent className="flex min-h-28 items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#64748B]">{label}</p>
                  {loading ? (
                    <Skeleton className="mt-2 h-8 w-20" />
                  ) : (
                    <p className="mt-1.5 truncate text-2xl font-bold tracking-tight text-[#171717] tabular-nums">
                      {value}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    {label === "Pending Course Reviews"
                      ? "Submitted and awaiting review"
                      : label === "Average Course Rating"
                        ? "Across submitted learner reviews"
                        : "Current instructor portfolio"}
                  </p>
                </div>
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                    tone === "green"
                      ? "bg-emerald-50 text-emerald-700"
                      : tone === "amber"
                        ? "bg-amber-50 text-amber-700"
                        : tone === "blue"
                          ? "bg-sky-50 text-sky-700"
                          : tone === "slate"
                            ? "bg-slate-100 text-slate-700"
                            : "bg-violet-50 text-[#6D28D9]"
                  }`}
                >
                  <Icon className="size-5" />
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : data ? (
        <InstructorDashboardCharts data={data} />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-[#E8E4F3] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">
                Recent Enrollments
              </CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">Latest learners across your courses</p>
            </div>
            <Link
              to="/instructor/students"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "text-xs" })}
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : !data?.recent_enrollments.length ? (
              <p className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-sm text-[#64748B]">
                No enrollment records yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="border-y border-[#F1F5F9] text-[10px] uppercase tracking-wide text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Student</th>
                      <th className="py-2.5 pr-3 font-semibold">Course</th>
                      <th className="py-2.5 pr-3 font-semibold">Enrolled</th>
                      <th className="py-2.5 font-semibold">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {data.recent_enrollments.slice(0, 6).map((item) => {
                      const paid = Number(item.amount_paid) > 0;
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-[#FAF9FC]">
                          <td className="py-3 pr-3 font-semibold text-[#334155]">{item.learner_name}</td>
                          <td className="max-w-44 truncate py-3 pr-3 text-[#64748B]">{item.course_title}</td>
                          <td className="whitespace-nowrap py-3 pr-3 text-[#64748B]">{formatDate(item.created_at)}</td>
                          <td className="py-3">
                            <Badge
                              variant="outline"
                              className={paid ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"}
                            >
                              {paid ? "Paid" : "Not recorded"}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E8E4F3] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">
                Top Performing Courses
              </CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">Ranked by recorded revenue</p>
            </div>
            <Link
              to="/instructor/courses"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "text-xs" })}
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : performance.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-sm text-[#64748B]">
                Create a course to see performance here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead className="border-y border-[#F1F5F9] text-[10px] uppercase tracking-wide text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Course</th>
                      <th className="py-2.5 pr-3 text-right font-semibold">Students</th>
                      <th className="py-2.5 pr-3 text-right font-semibold">Revenue</th>
                      <th className="py-2.5 text-right font-semibold">Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {performance.slice(0, 5).map((course) => (
                      <tr key={course.id} className="transition-colors hover:bg-[#FAF9FC]">
                        <td className="max-w-56 truncate py-3 pr-3 font-semibold text-[#334155]">{course.title}</td>
                        <td className="py-3 pr-3 text-right tabular-nums text-[#64748B]">{course.enrollments}</td>
                        <td className="py-3 pr-3 text-right font-semibold tabular-nums text-[#334155]">{formatMoney(course.revenue)}</td>
                        <td className="whitespace-nowrap py-3 text-right text-[#475569]">
                          <span className="inline-flex items-center gap-1">
                            <Star className="size-3 fill-amber-400 text-amber-500" />
                            {course.average_rating?.toFixed(1) ?? "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E8E4F3] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">Recent Reviews</CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">Latest feedback from your learners</p>
            </div>
            <Link
              to="/instructor/reviews"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "text-xs" })}
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : !data?.recent_reviews.length ? (
              <p className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-sm text-[#64748B]">
                No reviews received yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="border-y border-[#F1F5F9] text-[10px] uppercase tracking-wide text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Student</th>
                      <th className="py-2.5 pr-3 font-semibold">Course & review</th>
                      <th className="py-2.5 pr-3 text-right font-semibold">Rating</th>
                      <th className="py-2.5 text-right font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {data.recent_reviews.slice(0, 5).map((review) => (
                      <tr key={review.id} className="transition-colors hover:bg-[#FAF9FC]">
                        <td className="whitespace-nowrap py-3 pr-3 font-semibold text-[#334155]">{review.reviewer_name}</td>
                        <td className="max-w-60 py-3 pr-3">
                          <p className="truncate font-medium text-[#475569]">{review.course_title}</p>
                          <p className="mt-0.5 line-clamp-2 text-[#94A3B8]">{review.comment || "No written review."}</p>
                        </td>
                        <td className="whitespace-nowrap py-3 pr-3 text-right">
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Star className="size-3 fill-amber-400 text-amber-500" />
                            {review.rating.toFixed(1)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 text-right text-[#64748B]">{formatDate(review.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E8E4F3] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">Recent Student Activity</CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">Learning milestones and course engagement</p>
            </div>
            <Link
              to="/instructor/students"
              className={buttonVariants({ variant: "ghost", size: "sm", className: "text-xs" })}
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : !data?.recent_activities?.length ? (
              <p className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-sm text-[#64748B]">
                No recent student activity recorded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead className="border-y border-[#F1F5F9] text-[10px] uppercase tracking-wide text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Student</th>
                      <th className="py-2.5 pr-3 font-semibold">Activity</th>
                      <th className="py-2.5 pr-3 font-semibold">Course</th>
                      <th className="py-2.5 text-right font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {data.recent_activities.slice(0, 6).map((activity) => (
                      <tr key={activity.id} className="transition-colors hover:bg-[#FAF9FC]">
                        <td className="whitespace-nowrap py-3 pr-3 font-semibold text-[#334155]">{activity.learner_name}</td>
                        <td className="max-w-48 py-3 pr-3 text-[#64748B]">{activity.activity}</td>
                        <td className="max-w-44 truncate py-3 pr-3 text-[#6D28D9]">{activity.course_title}</td>
                        <td className="whitespace-nowrap py-3 text-right text-[#64748B]">{formatDate(activity.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
