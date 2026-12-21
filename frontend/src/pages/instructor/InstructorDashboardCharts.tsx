import { useMemo, useState } from "react";
import { Activity, BarChart3, CalendarDays, CircleDollarSign } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { InstructorCourseStatus, InstructorDashboardPayload } from "@/lib/instructors-api";
import {
  getInstructorPeriodAnalytics,
  type AnalyticsBucket,
  type AnalyticsPeriod,
  type CoursePeriodMetric,
} from "@/pages/instructor/instructorDashboardAnalytics";

const PERIOD_OPTIONS: Array<{ value: AnalyticsPeriod; label: string }> = [
  { value: "7-days", label: "7 Days" },
  { value: "30-days", label: "30 Days" },
  { value: "90-days", label: "90 Days" },
  { value: "this-year", label: "This Year" },
];

const STATUS_COLORS: Partial<Record<InstructorCourseStatus, string>> = {
  published: "#16A34A",
  approved: "#0D9488",
  draft: "#64748B",
  submitted: "#7C3AED",
  under_review: "#D97706",
  rejected: "#DC2626",
  archived: "#94A3B8",
};

const STATUS_LABELS: Partial<Record<InstructorCourseStatus, string>> = {
  published: "Published",
  approved: "Approved",
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  rejected: "Rejected",
  archived: "Archived",
};

function formatCurrency(value: number): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-[#E2E8F0] bg-[#FAFAFC] px-4 text-center text-sm text-[#64748B]">
      {message}
    </div>
  );
}

function RevenueChart({ buckets }: { buckets: AnalyticsBucket[] }) {
  const width = 640;
  const height = 190;
  const padding = { top: 16, right: 12, bottom: 30, left: 12 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const max = Math.max(1, ...buckets.map((bucket) => bucket.revenue));
  const points = buckets.map((bucket, index) => ({
    x:
      padding.left +
      (buckets.length === 1 ? plotWidth / 2 : (index / (buckets.length - 1)) * plotWidth),
    y: padding.top + plotHeight - (bucket.revenue / max) * plotHeight,
    bucket,
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `${padding.left},${padding.top + plotHeight} ${line} ${padding.left + plotWidth},${padding.top + plotHeight}`;
  const labelStep = Math.max(1, Math.ceil(buckets.length / 6));

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#6D28D9]" /> Revenue
        </span>
        <span className="ml-auto font-semibold text-[#334155]">
          {formatCurrency(buckets.reduce((sum, item) => sum + item.revenue, 0))}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-48 w-full overflow-visible"
        role="img"
        aria-label="Monthly revenue overview area chart"
      >
        {[0, 1, 2].map((lineIndex) => {
          const y = padding.top + (plotHeight / 2) * lineIndex;
          return (
            <line
              key={lineIndex}
              x1={padding.left}
              x2={width - padding.right}
              y1={y}
              y2={y}
              stroke="#E2E8F0"
              strokeDasharray="4 5"
            />
          );
        })}
        <polygon points={area} fill="url(#revenue-area)" />
        <defs>
          <linearGradient id="revenue-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polyline
          points={line}
          fill="none"
          stroke="#6D28D9"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map(({ x, y, bucket }, index) => (
          <g key={`${bucket.label}-${index}`}>
            <circle cx={x} cy={y} r="4" fill="white" stroke="#6D28D9" strokeWidth="2.5">
              <title>{`${bucket.label}: ${formatCurrency(bucket.revenue)}`}</title>
            </circle>
            {index % labelStep === 0 && (
              <text
                x={x}
                y={height - 8}
                textAnchor="middle"
                fontSize="10"
                fill="#64748B"
              >
                {bucket.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function EnrollmentChart({ buckets }: { buckets: AnalyticsBucket[] }) {
  const max = Math.max(1, ...buckets.map((bucket) => bucket.enrollments));
  const labelStep = Math.max(1, Math.ceil(buckets.length / 8));
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-sm bg-[#8B5CF6]" /> Enrollments
        </span>
        <span className="ml-auto font-semibold text-[#334155]">
          {buckets.reduce((sum, item) => sum + item.enrollments, 0)} total
        </span>
      </div>
      <div
        className="flex h-48 items-end gap-1.5 border-b border-[#E2E8F0] px-1 sm:gap-2"
        role="img"
        aria-label="Student enrollment trends bar chart"
      >
        {buckets.map((bucket, index) => (
          <div
            key={`${bucket.label}-${index}`}
            className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-[10px] font-medium text-[#64748B] opacity-0 transition-opacity group-hover:opacity-100">
              {bucket.enrollments}
            </span>
            <div className="flex h-[78%] w-full items-end">
              <div
                className="w-full rounded-t bg-gradient-to-t from-[#6D28D9] to-[#A78BFA] transition-[height] duration-300 hover:brightness-110"
                style={{
                  height: `${bucket.enrollments ? Math.max(7, (bucket.enrollments / max) * 100) : 0}%`,
                }}
                title={`${bucket.label}: ${bucket.enrollments} enrollments`}
              />
            </div>
            {index % labelStep === 0 && (
              <span className="h-4 truncate text-[9px] text-[#64748B] sm:text-[10px]">
                {bucket.label}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CoursePerformanceChart({ courses }: { courses: CoursePeriodMetric[] }) {
  const topCourses = courses.slice(0, 5);
  const max = Math.max(1, ...topCourses.map((course) => course.enrollments));
  if (topCourses.length === 0) {
    return <ChartEmptyState message="No enrollment records in this period." />;
  }
  return (
    <div className="space-y-4">
      {topCourses.map((course) => (
        <div key={course.id} className="space-y-1.5">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="min-w-0 truncate font-medium text-[#334155]">
              {course.title}
            </span>
            <span className="shrink-0 tabular-nums text-[#64748B]">
              {course.enrollments} Â· {formatCurrency(course.revenue)}
            </span>
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-[#F1F5F9]"
            role="img"
            aria-label={`${course.title}: ${course.enrollments} enrollments`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#A78BFA] transition-[width] duration-300"
              style={{ width: `${Math.max(4, (course.enrollments / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusDistributionChart({
  statusSummary,
}: {
  statusSummary: InstructorDashboardPayload["status_summary"];
}) {
  const entries = Object.entries(statusSummary).filter(([, count]) => count > 0) as Array<
    [InstructorCourseStatus, number]
  >;
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  if (!total) return <ChartEmptyState message="No course status data available." />;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
      <div className="relative size-36 shrink-0">
        <svg
          viewBox="0 0 100 100"
          className="size-full -rotate-90"
          role="img"
          aria-label="Course status distribution donut chart"
        >
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="14" />
          {entries.map(([status, count]) => {
            const segment = (count / total) * circumference;
            const currentOffset = offset;
            offset += segment;
            return (
              <circle
                key={status}
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={STATUS_COLORS[status] ?? "#94A3B8"}
                strokeWidth="14"
                strokeDasharray={`${segment} ${circumference - segment}`}
                strokeDashoffset={-currentOffset}
              >
                <title>{`${STATUS_LABELS[status] ?? status}: ${count}`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-[#171717]">{total}</span>
          <span className="text-[10px] text-[#64748B]">courses</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2 sm:w-auto sm:grid-cols-1">
        {entries.map(([status, count]) => (
          <div key={status} className="flex items-center gap-2 text-xs">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: STATUS_COLORS[status] ?? "#94A3B8" }}
            />
            <span className="text-[#64748B]">{STATUS_LABELS[status] ?? status}</span>
            <span className="ml-auto font-semibold tabular-nums text-[#334155]">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InstructorDashboardCharts({
  data,
}: {
  data: InstructorDashboardPayload;
}) {
  const [period, setPeriod] = useState<AnalyticsPeriod>("90-days");
  const analytics = useMemo(
    () => getInstructorPeriodAnalytics(data, period),
    [data, period]
  );
  const hasTransactions = analytics.transactions.length > 0;

  return (
    <section aria-label="Instructor analytics" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7C3AED]">
            Performance
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#171717]">
            Analytics & insights
          </h2>
        </div>
        <label className="flex items-center gap-2 self-start rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-[#475569] sm:self-auto">
          <CalendarDays className="size-4 text-[#6D28D9]" />
          <span className="sr-only">Analytics date range</span>
          <select
            aria-label="Analytics date range"
            value={period}
            onChange={(event) => setPeriod(event.target.value as AnalyticsPeriod)}
            className="bg-transparent font-semibold text-[#334155] outline-none"
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="border-[#E2E8F0] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">
                Monthly Revenue Overview
              </CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">
                Revenue recorded in the selected period
              </p>
            </div>
            <CircleDollarSign className="size-5 text-[#6D28D9]" />
          </CardHeader>
          <CardContent className="pt-3">
            {hasTransactions ? (
              <RevenueChart buckets={analytics.buckets} />
            ) : (
              <ChartEmptyState message="No revenue transactions in this period." />
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">
                Student Enrollment Trends
              </CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">
                New enrollments by day or time bucket
              </p>
            </div>
            <Activity className="size-5 text-[#6D28D9]" />
          </CardHeader>
          <CardContent className="pt-3">
            {hasTransactions ? (
              <EnrollmentChart buckets={analytics.buckets} />
            ) : (
              <ChartEmptyState message="No enrollment records in this period." />
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">
                Course Performance
              </CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">
                Enrollments Â· revenue for selected period
              </p>
            </div>
            <BarChart3 className="size-5 text-[#6D28D9]" />
          </CardHeader>
          <CardContent className="pt-4">
            <CoursePerformanceChart courses={analytics.courses} />
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <div>
              <CardTitle className="text-sm font-bold text-[#171717]">
                Course Status Distribution
              </CardTitle>
              <p className="mt-1 text-xs text-[#64748B]">
                Current catalog snapshot Â· not date-filtered
              </p>
            </div>
            <BarChart3 className="size-5 text-[#6D28D9]" />
          </CardHeader>
          <CardContent className="pt-4">
            <StatusDistributionChart statusSummary={data.status_summary} />
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

