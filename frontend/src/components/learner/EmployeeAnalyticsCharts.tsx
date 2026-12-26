import { useEffect, useState } from "react";
import { Activity, BarChart3, PieChart, ShieldAlert, Target } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/shared/ProgressBar";
import type { EmployeeAssignedCourse } from "@/hooks/useEmployeeDashboard";
import { authenticatedFetch } from "@/lib/api";
import type { MyLearningRecord } from "@/lib/my-learning-api";

interface EmployeeAnalyticsChartsProps {
  assignedCourses: EmployeeAssignedCourse[];
  mandatoryTraining: EmployeeAssignedCourse[];
  myLearning: MyLearningRecord[];
  weeklyStats: { completedHours: number; completionPct: number };
}

interface SessionRecord {
  activity_date: string;
  active_seconds: number;
}

export function EmployeeAnalyticsCharts({
  assignedCourses,
  mandatoryTraining,
  myLearning,
  weeklyStats,
}: EmployeeAnalyticsChartsProps) {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);

  useEffect(() => {
    authenticatedFetch("/api/v1/organizations/employee/sessions/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.results && setSessions(d.results))
      .catch(() => {});
  }, []);

  // 1. Learning Progress Analytics
  const completedCount = assignedCourses.filter((c) => c.status === "Completed").length;
  const inProgressCount = assignedCourses.filter((c) => c.status === "In Progress").length;
  const notStartedCount = Math.max(0, assignedCourses.length - completedCount - inProgressCount);
  const overallPct =
    assignedCourses.length > 0
      ? Math.round(assignedCourses.reduce((s, c) => s + (c.progress_pct || 0), 0) / assignedCourses.length)
      : 0;

  // 2. Mandatory Training Analytics
  const mandCompleted = mandatoryTraining.filter((c) => c.status === "Completed").length;
  const mandPending = mandatoryTraining.length - mandCompleted;
  const mandPct =
    mandatoryTraining.length > 0
      ? Math.round((mandCompleted / mandatoryTraining.length) * 100)
      : 0;

  // 3. Company Assigned vs Self-Enrolled
  const selfCourses = myLearning.filter((r) => r.enrollment_type === "self_enrolled");
  const selfCompleted = selfCourses.filter((r) => (r.progress_percent || 0) >= 100).length;
  const selfInProgress = selfCourses.filter((r) => {
    const p = r.progress_percent || 0;
    return p > 0 && p < 100;
  }).length;

  // 4. Daily Learning Activity (last 7 days from real sessions)
  const dayBuckets: Array<{ label: string; minutes: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { weekday: "short" });
    const mins = Math.round(
      sessions
        .filter((s) => s.activity_date === iso)
        .reduce((acc, s) => acc + (s.active_seconds || 0), 0) / 60
    );
    dayBuckets.push({ label, minutes: mins });
  }
  const maxMins = Math.max(30, ...dayBuckets.map((b) => b.minutes));

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Learning Activity Graph */}
      <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#171717] dark:text-white">
            <Activity className="size-4 text-[#6D28D9]" />
            Learning Activity (Last 7 Days)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-36 items-end justify-between gap-2 pt-3">
            {dayBuckets.map((b) => {
              const heightPct = Math.max(6, Math.round((b.minutes / maxMins) * 100));
              return (
                <div key={b.label} className="flex flex-1 flex-col items-center gap-1.5" title={`${b.label}: ${b.minutes} min`}>
                  <span className="text-[10px] font-semibold text-[#64748B]">{b.minutes}m</span>
                  <div className="flex h-24 w-full items-end justify-center rounded-md bg-[#F8FAFC] dark:bg-slate-800/60">
                    <div
                      className="w-full max-w-7 rounded-t-md bg-[#6D28D9] transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-[#64748B]">{b.label}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Learning Progress & Mandatory Training Analytics */}
      <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#171717] dark:text-white">
            <PieChart className="size-4 text-[#6D28D9]" />
            Learning Progress & Mandatory Analytics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-[#171717] dark:text-white">
                Overall Course Completion ({completedCount}/{assignedCourses.length})
              </span>
              <span className="font-bold text-[#6D28D9]">{overallPct}%</span>
            </div>
            <ProgressBar value={overallPct} />
            <div className="flex flex-wrap gap-3 text-[11px] text-[#64748B]">
              <span>Completed: {completedCount}</span>
              <span>In Progress: {inProgressCount}</span>
              <span>Not Started: {notStartedCount}</span>
            </div>
          </div>

          <div className="space-y-1.5 border-t border-[#F1F5F9] pt-3 dark:border-slate-800">
            <div className="flex justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[#171717] dark:text-white">
                <ShieldAlert className="size-3.5 text-red-600" />
                Mandatory Training ({mandCompleted}/{mandatoryTraining.length})
              </span>
              <span className="font-bold text-emerald-600">{mandPct}%</span>
            </div>
            <ProgressBar value={mandPct} />
            <div className="flex flex-wrap gap-3 text-[11px] text-[#64748B]">
              <span>Completed: {mandCompleted}</span>
              <span>Pending: {mandPending}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Company Assigned vs Self-Enrolled Analytics */}
      <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#171717] dark:text-white">
            <BarChart3 className="size-4 text-[#6D28D9]" />
            Company Assigned vs Self-Enrolled
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-semibold text-[#171717] dark:text-white">
                Company Assigned ({assignedCourses.length})
              </span>
              <span className="text-[#64748B]">
                {completedCount} completed · {inProgressCount} in progress
              </span>
            </div>
            <ProgressBar value={assignedCourses.length ? Math.round((completedCount / assignedCourses.length) * 100) : 0} />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="font-semibold text-[#171717] dark:text-white">
                Self-Enrolled ({selfCourses.length})
              </span>
              <span className="text-[#64748B]">
                {selfCompleted} completed · {selfInProgress} in progress
              </span>
            </div>
            <ProgressBar value={selfCourses.length ? Math.round((selfCompleted / selfCourses.length) * 100) : 0} />
          </div>
        </CardContent>
      </Card>

      {/* Weekly Learning Goals Graph */}
      <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#171717] dark:text-white">
            <Target className="size-4 text-emerald-600" />
            Weekly Learning Goal Progress
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div className="flex justify-between">
            <span className="text-[#64748B]">Completed this week</span>
            <span className="font-bold text-[#171717] dark:text-white">
              {weeklyStats.completedHours}h ({weeklyStats.completionPct}%)
            </span>
          </div>
          <ProgressBar value={weeklyStats.completionPct} />
        </CardContent>
      </Card>
    </div>
  );
}
