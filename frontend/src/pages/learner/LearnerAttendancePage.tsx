import { CalendarCheck2, Clock, Flame, TrendingUp } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard, type KpiMetricItem } from "@/components/ui/kpi-card";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { formatShortDate } from "@/lib/formatters";

/** Learner Attendance & Study Activity log synced with centralized demo actions. */
export function LearnerAttendancePage() {
  const { attendanceLogs } = useDemoPlatformStore();

  const totalMinutes = attendanceLogs.reduce(
    (sum, item) => sum + item.durationMinutes,
    0
  );
  const activeDates = new Set(attendanceLogs.map((item) => item.date)).size;

  const kpis: KpiMetricItem[] = [
    {
      id: "attd-streak",
      label: "Active Study Days",
      value: String(activeDates),
      caption: "Recorded demo sessions",
      icon: Flame,
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "attd-sessions",
      label: "Logged Sessions",
      value: String(attendanceLogs.length),
      caption: "Lessons, quizzes & tasks",
      icon: CalendarCheck2,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "attd-minutes",
      label: "Focused Time Logged",
      value: `${Math.round((totalMinutes / 60) * 10) / 10}h`,
      caption: `${totalMinutes} total minutes`,
      icon: Clock,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "attd-consistency",
      label: "Attendance Status",
      value: "Active",
      caption: "Steady weekly cadence",
      icon: TrendingUp,
      isAvailable: true,
      tone: "success",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Activity"
        title="Attendance & Activity"
        description="Track study attendance, lesson completions, quiz attempts, and focused learning logs."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((item) => (
          <KpiCard key={item.id} item={item} showInlineBadge={false} />
        ))}
      </div>

      <Card className="border-[#E2E8F0] bg-white">
        <CardHeader className="border-b border-[#E2E8F0] pb-3">
          <CardTitle className="text-base font-bold text-[#171717]">
            Recent Learning Attendance &amp; Study Log
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div>
            <table className="block w-full border-collapse text-left text-xs lg:table">
              <thead className="hidden lg:table-header-group">
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Course</th>
                  <th className="px-5 py-3 font-semibold">Activity Type</th>
                  <th className="px-5 py-3 font-semibold">Duration</th>
                  <th className="px-5 py-3 font-semibold">Attendance</th>
                </tr>
              </thead>
              <tbody className="block space-y-2.5 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
                {attendanceLogs.map((row) => (
                  <tr
                    key={row.id}
                    className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs hover:bg-[#F8FAFC]/80 lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                  >
                    <td className="flex items-center justify-between gap-2 pb-1 font-medium text-[#171717] tabular-nums lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                        Date
                      </span>
                      <span>{formatShortDate(row.date)}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-0.5 font-semibold text-[#171717] lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                        Course
                      </span>
                      <span className="truncate">{row.courseTitle}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[10px] font-semibold uppercase lg:hidden">
                        Activity
                      </span>
                      <span>{row.activityType}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] tabular-nums lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[10px] font-semibold uppercase lg:hidden">
                        Duration
                      </span>
                      <span>{row.durationMinutes} min</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 pt-1 lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                        Attendance
                      </span>
                      <Badge variant="success">{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
