import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Clock,
  Download,
  TrendingUp,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { PanelSkeleton } from "@/components/ui/skeleton";
import {
  downloadBusinessAnalyticsCsv,
  fetchBusinessAnalytics,
  type AnalyticsRangeKey,
  type BusinessAnalyticsResponse,
} from "@/lib/business-api";

export function BusinessAnalyticsPage() {
  const [range, setRange] = useState<AnalyticsRangeKey>("30d");
  const [data, setData] = useState<BusinessAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchBusinessAnalytics(range);
      setData(res);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load analytics."
      );
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await downloadBusinessAnalyticsCsv(range);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `business-learning-report-${range}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Executive Reporting"
        title="Business Analytics & Reports"
        description="Analyze user adoption, course completion rates, department & team performance, and export CSV reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Analytics date range"
              value={range}
              onChange={(e) => setRange(e.target.value as AnalyticsRangeKey)}
              className="w-40"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="all">All Time</option>
            </Select>
            <Button
              type="button"
              size="sm"
              disabled={exporting || loading}
              onClick={() => void handleExportCsv()}
            >
              <Download className="size-4" />
              <span>{exporting ? "Exporting..." : "Export CSV"}</span>
            </Button>
          </div>
        }
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading || !data ? (
        <PanelSkeleton cards={4} label="Aggregating organization analytics..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              item={{
                id: "adoption-rate",
                label: "User Adoption Rate",
                value: `${data.kpis.adoption_rate}%`,
                caption: `${data.kpis.active_learners} of ${data.kpis.total_employees} active`,
                icon: Users,
                isAvailable: true,
              }}
            />
            <KpiCard
              item={{
                id: "completion-rate",
                label: "Course Completion Rate",
                value: `${data.kpis.completion_rate}%`,
                caption: `${data.kpis.completed_courses}/${data.kpis.total_enrolled_courses} courses`,
                icon: TrendingUp,
                isAvailable: true,
                tone: "success",
              }}
            />
            <KpiCard
              item={{
                id: "learning-hours",
                label: "Learning Hours",
                value: `${data.kpis.learning_hours}h`,
                caption: "Logged organization learning",
                icon: Clock,
                isAvailable: true,
              }}
            />
            <KpiCard
              item={{
                id: "pending-assignments",
                label: "Pending Assignments",
                value: String(data.kpis.pending_assignments),
                caption: `${data.kpis.pending_learning} enrollments in progress`,
                icon: BookOpen,
                isAvailable: true,
              }}
            />
          </div>

          {/* Department & Team Performance */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="size-4 text-[#6D28D9]" />
                  <span>Department-Wise Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.department_performance.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No departments configured.</p>
                ) : (
                  data.department_performance.map((d) => (
                    <div key={d.department_id} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-[#171717]">
                          {d.department_name} ({d.members_count} members)
                        </span>
                        <span className="text-[#64748B]">
                          {d.completed}/{d.enrollments} completed ({d.avg_progress}%)
                        </span>
                      </div>
                      <ProgressBar value={d.avg_progress} showLabel={false} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <CardTitle className="text-base">Learning Path Performance</CardTitle>
                <CardDescription>
                  Published paths and active assignments across the organization.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {data.learning_path_performance.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No learning paths created.</p>
                ) : (
                  data.learning_path_performance.map((lp) => (
                    <div
                      key={lp.id}
                      className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#171717]">{lp.title}</p>
                        <p className="text-[#64748B]">
                          {lp.courses_count} courses · {lp.assignments_count} assignments
                        </p>
                      </div>
                      <Badge variant={lp.is_published ? "success" : "secondary"}>
                        {lp.is_published ? "Published" : "Draft"}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Individual Employee Performance Table */}
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="text-base">
                Individual Employee Performance ({data.employee_performance.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2 pr-4 font-semibold">Employee</th>
                    <th className="py-2 pr-4 font-semibold">Department</th>
                    <th className="py-2 pr-4 font-semibold">Team</th>
                    <th className="py-2 pr-4 font-semibold">Enrolled</th>
                    <th className="py-2 pr-4 font-semibold">Completed</th>
                    <th className="py-2 font-semibold">Avg Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.employee_performance.map((emp) => (
                    <tr key={emp.member_id}>
                      <td className="py-2.5 pr-4">
                        <p className="font-semibold text-[#171717]">{emp.full_name}</p>
                        <p className="text-[11px] text-[#64748B]">{emp.email}</p>
                      </td>
                      <td className="py-2.5 pr-4 text-[#64748B]">{emp.department}</td>
                      <td className="py-2.5 pr-4 text-[#64748B]">{emp.team}</td>
                      <td className="py-2.5 pr-4 font-medium">{emp.enrolled_courses}</td>
                      <td className="py-2.5 pr-4 font-medium">{emp.completed_courses}</td>
                      <td className="py-2.5 w-40">
                        <ProgressBar value={emp.avg_progress} showLabel />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Learning Activity Log */}
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="text-base">
                Organization Learning Activity ({data.recent_activities.length})
              </CardTitle>
              <CardDescription>
                Recent enrollments, course assignments, learning path updates, and logged minutes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.recent_activities.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No learning activity recorded in this date range.
                </p>
              ) : (
                data.recent_activities.map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#171717]">{act.action}</p>
                      <p className="text-[#64748B]">
                        {act.actor_name || act.actor_email || "System"} ·{" "}
                        {act.target_name}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                      {act.learning_minutes > 0 && (
                        <Badge variant="brand">{act.learning_minutes}m</Badge>
                      )}
                      <span>{new Date(act.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
