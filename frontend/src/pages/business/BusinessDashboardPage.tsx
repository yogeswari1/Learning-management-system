import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Clock,
  Database,
  GraduationCap,
  Loader2,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { PanelSkeleton } from "@/components/ui/skeleton";
import {
  clearBusinessDemoData,
  fetchBusinessDashboard,
  fetchBusinessDemoDataStatus,
  seedBusinessDemoData,
  type BusinessAnalyticsResponse,
  type WorkspaceContextResponse,
} from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessDashboardPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();
  const [data, setData] = useState<BusinessAnalyticsResponse | null>(null);
  const [hasDemoData, setHasDemoData] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoMsg, setDemoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [res, demoStatus] = await Promise.all([
        fetchBusinessDashboard(),
        ctx.is_org_admin
          ? fetchBusinessDemoDataStatus().catch(() => ({ has_demo_data: false }))
          : Promise.resolve({ has_demo_data: false }),
      ]);
      setData(res);
      setHasDemoData(demoStatus.has_demo_data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [ctx.is_org_admin]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleLoadDemo = async () => {
    setDemoBusy(true);
    setDemoMsg(null);
    try {
      await seedBusinessDemoData();
      setDemoMsg(
        "Demonstration records loaded across Courses, People, Assignments, Quizzes, Learning Paths, and Analytics."
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load demo data.");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setDemoBusy(true);
    setDemoMsg(null);
    try {
      await clearBusinessDemoData();
      setDemoMsg(
        "Demonstration records cleared. Genuine organization records remain intact."
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear demo data.");
    } finally {
      setDemoBusy(false);
    }
  };

  if (loading) {
    return <PanelSkeleton cards={4} label="Loading Business Dashboard..." />;
  }

  if (error || !data) {
    return (
      <Card className="border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error ?? "Unable to load Business Dashboard."}
      </Card>
    );
  }

  const { kpis } = data;
  const maxWeeklyMinutes = Math.max(
    1,
    ...data.weekly_activity.map((d) => d.minutes)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HRX Business · ${ctx.organization?.name ?? "Organization"}`}
        title="Business Learning Dashboard"
        description="Real-time overview of employee upskilling, course completions, team progress, and recent learning activity."
        actions={
          <div className="flex flex-wrap gap-2">
            {ctx.is_org_admin && !hasDemoData && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={demoBusy}
                onClick={() => void handleLoadDemo()}
              >
                {demoBusy ? <Loader2 className="animate-spin" /> : <Database className="size-4" />}
                <span>Load Demo Data</span>
              </Button>
            )}
            {ctx.is_org_admin && hasDemoData && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={demoBusy}
                onClick={() => void handleClearDemo()}
              >
                {demoBusy ? <Loader2 className="animate-spin" /> : <Trash2 className="size-4 text-red-600" />}
                <span>Clear Demo Data</span>
              </Button>
            )}
            <Link
              to="/business/dashboard/my-learning"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <GraduationCap className="size-4" />
              <span>My Learning</span>
            </Link>
            {ctx.can_manage && (
              <Link
                to="/business/dashboard/courses"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                <BookOpen className="size-4" />
                <span>Assign Courses</span>
              </Link>
            )}
          </div>
        }
      />

      {demoMsg && (
        <div className="rounded-lg border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs font-medium text-[#5B21B6]">
          {demoMsg}
        </div>
      )}

      {/* 6 Core KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          item={{
            id: "total-employees",
            label: "Total Employees",
            value: String(kpis.total_employees),
            caption: `${kpis.seats_used ?? kpis.total_employees} used · ${kpis.seats_available ?? Math.max(0, (ctx.organization?.seat_limit ?? 0) - kpis.total_employees)} available`,
            icon: Users,
            isAvailable: true,
          }}
        />
        <KpiCard
          item={{
            id: "active-learners",
            label: "Active Learners",
            value: String(kpis.active_learners),
            caption: `${kpis.adoption_rate}% adoption`,
            icon: TrendingUp,
            isAvailable: true,
          }}
        />
        <KpiCard
          item={{
            id: "enrolled-courses",
            label: "Enrolled Courses",
            value: String(kpis.total_enrolled_courses),
            caption: "Active & completed",
            icon: BookOpen,
            isAvailable: true,
          }}
        />
        <KpiCard
          item={{
            id: "completed-courses",
            label: "Completed Courses",
            value: String(kpis.completed_courses),
            caption: `${kpis.completion_rate}% completion rate`,
            icon: CheckCircle2,
            isAvailable: true,
            tone: "success",
          }}
        />
        <KpiCard
          item={{
            id: "pending-learning",
            label: "Pending Learning",
            value: String(kpis.pending_learning),
            caption: "In-progress enrollments",
            icon: Clock,
            isAvailable: true,
          }}
        />
        <KpiCard
          item={{
            id: "overall-progress",
            label: "Overall Progress",
            value: `${kpis.overall_progress}%`,
            caption: `${kpis.learning_hours}h logged`,
            icon: Activity,
            isAvailable: true,
          }}
        />
      </div>

      {/* Weekly Activity + Team Performance */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="border-[#E2E8F0] bg-white lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">Weekly Learning Activity</CardTitle>
            <CardDescription>
              Learning minutes and workspace actions recorded over the past 7 days.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-end gap-3 pt-4">
              {data.weekly_activity.map((day) => {
                const heightPct = Math.max(
                  8,
                  Math.round((day.minutes / maxWeeklyMinutes) * 100)
                );
                return (
                  <div
                    key={day.date}
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <span className="text-[11px] font-semibold text-[#64748B]">
                      {day.minutes}m
                    </span>
                    <div className="flex h-32 w-full items-end rounded-md bg-[#F8FAFC] p-1">
                      <div
                        className="w-full rounded bg-[#6D28D9] transition-all"
                        style={{ height: `${heightPct}%` }}
                        title={`${day.date}: ${day.minutes} mins (${day.activities} events)`}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#171717]">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Team Learning Performance</CardTitle>
            <CardDescription>
              Average completion progress across organization teams.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.team_performance.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No teams configured yet. Create teams in People & Teams.
              </p>
            ) : (
              data.team_performance.map((team) => (
                <div key={team.team_id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#171717]">
                      {team.team_name} ({team.members_count})
                    </span>
                    <span className="text-[#64748B]">
                      {team.completed}/{team.enrollments} done · {team.avg_progress}%
                    </span>
                  </div>
                  <ProgressBar
                    value={team.avg_progress}
                    showLabel={false}
                    tone={team.avg_progress >= 80 ? "success" : "brand"}
                  />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Popular Courses + Recent Activities */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="border-[#E2E8F0] bg-white lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Popular Courses</CardTitle>
            <CardDescription>
              Most enrolled courses across your organization.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.popular_courses.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No course enrollments recorded yet.
              </p>
            ) : (
              data.popular_courses.map((c) => (
                <div
                  key={c.course_id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#171717]">
                      {c.title}
                    </p>
                    <p className="text-[#64748B]">{c.category}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="brand">{c.enrollments} enrolled</Badge>
                    <Badge variant="success">{c.avg_progress}% avg</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Recent Activities</CardTitle>
            <CardDescription>
              Latest organization assignments, enrollments, and milestones.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recent_activities.length === 0 ? (
              <p className="text-xs text-[#64748B]">No recent activities yet.</p>
            ) : (
              data.recent_activities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#171717]">
                      {act.action}
                    </p>
                    <p className="truncate text-[#64748B]">
                      {act.actor_name || act.actor_email || "System"} ·{" "}
                      {act.target_name}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#64748B]">
                    {new Date(act.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
