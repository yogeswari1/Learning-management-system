import {
  Activity,
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Receipt,
} from "lucide-react";
import { Link } from "react-router-dom";

import type { SectionLoadState } from "@/components/dashboard/AnalyticsTrendCharts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  DashboardCoursePerformanceItem,
  DashboardPlatformActivityItem,
} from "@/data/sampleData/sampleDataService";
import {
  RECENT_ENROLLMENTS_ENDPOINT,
  RECENT_TRANSACTIONS_ENDPOINT,
  type AnalyticsRange,
  type RecentEnrollmentRecord,
  type RecentTransactionRecord,
} from "@/lib/api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";

interface TableState<T> {
  loadState: SectionLoadState;
  rows: T[];
  statusCode: number | null;
  errorMessage: string | null;
  isSampleData?: boolean;
}

interface RecentActivityTablesProps {
  range: AnalyticsRange;
  rangeLabel: string;
  enrollments: TableState<RecentEnrollmentRecord>;
  transactions: TableState<RecentTransactionRecord>;
  topCourses?: DashboardCoursePerformanceItem[];
  recentActivities?: DashboardPlatformActivityItem[];
}

function getStatusVariant(
  rawStatus: string
): "success" | "warning" | "error" | "secondary" {
  const normalized = rawStatus.trim().toLowerCase();
  if (["active", "completed", "paid", "succeeded"].includes(normalized)) {
    return "success";
  }
  if (["pending", "processing", "in_progress"].includes(normalized)) {
    return "warning";
  }
  if (["failed", "cancelled", "refunded", "revoked"].includes(normalized)) {
    return "error";
  }
  return "secondary";
}

function UnavailableTableNotice({
  endpoint,
  range,
  statusCode,
  errorMessage,
}: {
  endpoint: string;
  range: AnalyticsRange;
  statusCode: number | null;
  errorMessage: string | null;
}) {
  return (
    <div className="flex min-h-[168px] flex-col justify-center rounded-lg border border-warning/35 bg-warning-muted/60 p-4 text-xs text-warning-foreground">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            {statusCode === 404
              ? "Endpoint Not Implemented (404)"
              : "Table Data Unavailable"}
          </p>
          <p className="text-warning-foreground/90">
            {errorMessage ?? "Records could not be retrieved from the backend."}
          </p>
          <p>
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET {endpoint}?range={range}&amp;limit=10
            </code>
          </p>
          <p className="text-[11px] text-warning-foreground/80">
            No sample or hardcoded table rows are displayed.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Responsive 4-table Super Admin activity suite matching Phase 1 requirements. */
export function RecentActivityTables({
  range,
  rangeLabel,
  enrollments,
  transactions,
  topCourses = [],
  recentActivities = [],
}: RecentActivityTablesProps) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        {/* 1. Recent Enrollments Table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardCheck className="size-4 text-[#6D28D9]" />
                Recent Enrollments
              </CardTitle>
              <CardDescription>{rangeLabel}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {enrollments.loadState === "ready" ? (
                !enrollments.isSampleData && <Badge variant="brand">Live</Badge>
              ) : enrollments.loadState === "loading" ? (
                <Badge variant="secondary">Loading</Badge>
              ) : (
                <Badge variant="outline">Unavailable</Badge>
              )}
              <Link
                to="/enrollments"
                className="text-xs font-semibold text-[#6D28D9] hover:underline"
              >
                View all
              </Link>
            </div>
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {enrollments.loadState === "loading" && (
              <div
                className="space-y-2.5 rounded-lg border border-border bg-background/50 p-3.5"
                role="status"
                aria-label="Loading recent enrollments"
              >
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-4 items-center gap-3 py-1.5"
                  >
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3.5 w-16" />
                    <Skeleton className="ml-auto h-5 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            )}

            {enrollments.loadState === "unavailable" && (
              <UnavailableTableNotice
                endpoint={RECENT_ENROLLMENTS_ENDPOINT}
                range={range}
                statusCode={enrollments.statusCode}
                errorMessage={enrollments.errorMessage}
              />
            )}

            {enrollments.loadState === "ready" && enrollments.rows.length === 0 && (
              <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No recent enrollments recorded for {rangeLabel.toLowerCase()}.
              </div>
            )}

            {enrollments.loadState === "ready" && enrollments.rows.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full text-left text-sm">
                  <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#64748B] sm:table-header-group">
                    <tr>
                      <th className="px-4 py-2.5">Learner</th>
                      <th className="px-4 py-2.5">Course</th>
                      <th className="px-4 py-2.5">Enrollment Date</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="block divide-y divide-slate-100 bg-white sm:table-row-group">
                    {enrollments.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="block p-3.5 transition-colors hover:bg-[#F8FAFC] sm:table-row sm:p-0"
                      >
                        <td className="block pb-1 sm:table-cell sm:px-4 sm:py-3">
                          <div className="flex items-center justify-between gap-2 sm:block">
                            <p className="font-semibold text-[#171717]">
                              {row.learner_name}
                            </p>
                            <Badge
                              variant={getStatusVariant(row.status)}
                              className="capitalize sm:hidden"
                            >
                              {row.status}
                            </Badge>
                          </div>
                          <p className="truncate text-xs text-[#64748B]">
                            {row.learner_email}
                          </p>
                        </td>
                        <td className="block py-0.5 text-xs font-medium text-[#171717] sm:table-cell sm:px-4 sm:py-3">
                          {row.course_title}
                        </td>
                        <td className="block pt-0.5 text-xs text-[#64748B] tabular-nums sm:table-cell sm:px-4 sm:py-3">
                          {formatShortDate(row.enrolled_at)}
                        </td>
                        <td className="hidden text-right sm:table-cell sm:px-4 sm:py-3">
                          <Badge
                            variant={getStatusVariant(row.status)}
                            className="capitalize"
                          >
                            {row.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Recent Orders Table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Receipt className="size-4 text-[#6D28D9]" />
                Recent Orders
              </CardTitle>
              <CardDescription>{rangeLabel}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {transactions.loadState === "ready" ? (
                !transactions.isSampleData && <Badge variant="brand">Live</Badge>
              ) : transactions.loadState === "loading" ? (
                <Badge variant="secondary">Loading</Badge>
              ) : (
                <Badge variant="outline">Unavailable</Badge>
              )}
              <Link
                to="/orders-payments"
                className="text-xs font-semibold text-[#6D28D9] hover:underline"
              >
                View all
              </Link>
            </div>
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {transactions.loadState === "loading" && (
              <div
                className="space-y-2.5 rounded-lg border border-border bg-background/50 p-3.5"
                role="status"
                aria-label="Loading recent transactions"
              >
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-5 items-center gap-3 py-1.5"
                  >
                    <Skeleton className="h-3.5 w-20" />
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3.5 w-14" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="ml-auto h-3.5 w-14" />
                  </div>
                ))}
              </div>
            )}

            {transactions.loadState === "unavailable" && (
              <UnavailableTableNotice
                endpoint={RECENT_TRANSACTIONS_ENDPOINT}
                range={range}
                statusCode={transactions.statusCode}
                errorMessage={transactions.errorMessage}
              />
            )}

            {transactions.loadState === "ready" &&
              transactions.rows.length === 0 && (
                <div className="flex min-h-[168px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                  No orders recorded for {rangeLabel.toLowerCase()}.
                </div>
              )}

            {transactions.loadState === "ready" &&
              transactions.rows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                  <table className="w-full text-left text-sm">
                    <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#64748B] sm:table-header-group">
                      <tr>
                        <th className="px-4 py-2.5">Order ID</th>
                        <th className="px-4 py-2.5">Learner</th>
                        <th className="px-4 py-2.5">Amount</th>
                        <th className="px-4 py-2.5">Payment Status</th>
                        <th className="px-4 py-2.5 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="block divide-y divide-slate-100 bg-white sm:table-row-group">
                      {transactions.rows.map((row) => (
                        <tr
                          key={row.id}
                          className="block p-3.5 transition-colors hover:bg-[#F8FAFC] sm:table-row sm:p-0"
                        >
                          <td className="block pb-1 sm:table-cell sm:px-4 sm:py-3">
                            <div className="flex items-center justify-between gap-2 sm:block">
                              <p className="font-mono text-xs font-bold text-[#171717]">
                                {row.order_number}
                              </p>
                              <Badge
                                variant={getStatusVariant(row.status)}
                                className="capitalize sm:hidden"
                              >
                                {row.status}
                              </Badge>
                            </div>
                            <p className="truncate text-[11px] text-[#64748B]">
                              {row.course_title}
                            </p>
                          </td>
                          <td className="block py-0.5 text-xs font-medium text-[#171717] sm:table-cell sm:px-4 sm:py-3">
                            {row.learner_name}
                          </td>
                          <td className="block py-0.5 font-bold text-[#171717] tabular-nums sm:table-cell sm:px-4 sm:py-3">
                            {formatRevenue(row.amount, row.currency) ?? "â€”"}
                          </td>
                          <td className="hidden sm:table-cell sm:px-4 sm:py-3">
                            <Badge
                              variant={getStatusVariant(row.status)}
                              className="capitalize"
                            >
                              {row.status}
                            </Badge>
                          </td>
                          <td className="block pt-1 text-xs text-[#64748B] tabular-nums sm:table-cell sm:px-4 sm:py-3 sm:text-right">
                            {formatShortDate(row.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </CardContent>
        </Card>
      </div>

      {/* 3 & 4: Top Performing Courses & Recent Platform Activities */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="size-4 text-[#6D28D9]" />
                Top Performing Courses
              </CardTitle>
              <CardDescription>
                Ranked by enrolled learners, paid revenue, and completion
              </CardDescription>
            </div>
            <Link
              to="/courses"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Manage courses
            </Link>
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {topCourses.length === 0 ? (
              <div className="flex min-h-[140px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No course enrollment metrics available yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full text-left text-sm">
                  <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#64748B] sm:table-header-group">
                    <tr>
                      <th className="px-4 py-2.5">Course Name</th>
                      <th className="px-4 py-2.5 text-right">Enrollments</th>
                      <th className="px-4 py-2.5 text-right">Revenue</th>
                      <th className="px-4 py-2.5 text-right">Completion Rate</th>
                    </tr>
                  </thead>
                  <tbody className="block divide-y divide-slate-100 bg-white sm:table-row-group">
                    {topCourses.map((course) => (
                      <tr
                        key={course.courseId}
                        className="block p-3.5 transition-colors hover:bg-[#F8FAFC] sm:table-row sm:p-0"
                      >
                        <td className="block pb-1 sm:table-cell sm:px-4 sm:py-3">
                          <Link
                            to={`/courses/${encodeURIComponent(course.courseId)}`}
                            className="block truncate font-semibold text-[#171717] hover:text-[#6D28D9]"
                          >
                            {course.courseTitle}
                          </Link>
                          <p className="truncate text-xs text-[#64748B]">
                            {course.category}
                          </p>
                        </td>
                        <td className="block py-0.5 text-xs font-semibold text-[#171717] tabular-nums sm:table-cell sm:px-4 sm:py-3 sm:text-right">
                          <span className="text-[#64748B] sm:hidden">
                            Enrollments:{" "}
                          </span>
                          {course.enrolled}
                        </td>
                        <td className="block py-0.5 text-xs font-bold text-[#171717] tabular-nums sm:table-cell sm:px-4 sm:py-3 sm:text-right">
                          <span className="font-normal text-[#64748B] sm:hidden">
                            Revenue:{" "}
                          </span>
                          {formatRevenue(course.revenue, "INR") ?? "₹0"}
                        </td>
                        <td className="block pt-0.5 text-xs font-semibold text-[#171717] tabular-nums sm:table-cell sm:px-4 sm:py-3 sm:text-right">
                          <span className="font-normal text-[#64748B] sm:hidden">
                            Completion Rate:{" "}
                          </span>
                          {course.completionRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="size-4 text-[#6D28D9]" />
                Recent Platform Activities
              </CardTitle>
              <CardDescription>
                Audited lifecycle activity ({rangeLabel})
              </CardDescription>
            </div>
            <Link
              to="/audit-logs"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Audit logs
            </Link>
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {recentActivities.length === 0 ? (
              <div className="flex min-h-[140px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No platform activities logged for {rangeLabel.toLowerCase()}.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-[#E2E8F0]">
                <table className="w-full text-left text-sm">
                  <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-bold text-[#64748B] sm:table-header-group">
                    <tr>
                      <th className="px-4 py-2.5">Activity</th>
                      <th className="px-4 py-2.5">User</th>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-4 py-2.5 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="block divide-y divide-slate-100 bg-white sm:table-row-group">
                    {recentActivities.map((entry) => (
                      <tr
                        key={entry.id}
                        className="block p-3.5 transition-colors hover:bg-[#F8FAFC] sm:table-row sm:p-0"
                      >
                        <td className="block pb-0.5 sm:table-cell sm:px-4 sm:py-3">
                          <p className="text-xs font-semibold text-[#171717]">
                            {entry.resource}
                          </p>
                          <p className="line-clamp-1 text-[11px] text-[#64748B]">
                            {entry.activity}
                          </p>
                        </td>
                        <td className="block py-0.5 text-xs text-[#64748B] sm:table-cell sm:px-4 sm:py-3">
                          {entry.user}
                        </td>
                        <td className="block py-0.5 sm:table-cell sm:px-4 sm:py-3">
                          <Badge variant="outline" className="text-[10px]">
                            {entry.action}
                          </Badge>
                        </td>
                        <td className="block pt-1 text-xs text-[#64748B] tabular-nums sm:table-cell sm:px-4 sm:py-3 sm:text-right">
                          {formatShortDate(entry.date)}
                        </td>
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

