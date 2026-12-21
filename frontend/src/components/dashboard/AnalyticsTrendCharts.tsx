import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  PieChart,
  TrendingUp,
} from "lucide-react";

import { ProgressBar } from "@/components/shared/ProgressBar";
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
  DashboardLearnerActivityPoint,
} from "@/data/sampleData/sampleDataService";
import {
  DASHBOARD_TRENDS_ENDPOINT,
  type AnalyticsRange,
  type DashboardTrendsResponse,
  type EnrollmentTrendPoint,
  type RevenueTrendPoint,
} from "@/lib/api";
import { formatCount, formatRevenue } from "@/lib/formatters";

export type SectionLoadState = "loading" | "ready" | "unavailable";

interface AnalyticsTrendChartsProps {
  range: AnalyticsRange;
  rangeLabel: string;
  loadState: SectionLoadState;
  trends: DashboardTrendsResponse | null;
  coursePerformance?: DashboardCoursePerformanceItem[];
  learnerActivity?: DashboardLearnerActivityPoint[];
  statusCode: number | null;
  errorMessage: string | null;
  isSampleData?: boolean;
}

function ChartSkeleton({ label }: { label: string }) {
  return (
    <div
      className="space-y-4 rounded-lg border border-border bg-background/50 p-4"
      role="status"
      aria-label={label}
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="flex h-44 items-end justify-between gap-2.5 pt-4">
        {[42, 68, 55, 84, 62, 92, 74].map((heightPct, idx) => (
          <Skeleton
            key={idx}
            className="w-full rounded-t-md"
            style={{ height: `${heightPct}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function UnavailableChartBody({
  range,
  statusCode,
  errorMessage,
}: {
  range: AnalyticsRange;
  statusCode: number | null;
  errorMessage: string | null;
}) {
  return (
    <div className="flex min-h-[210px] flex-col justify-center rounded-lg border border-warning/35 bg-warning-muted/60 p-4 text-xs text-warning-foreground">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            {statusCode === 404
              ? "Analytics Trends Endpoint Not Implemented (404)"
              : "Analytics Trends Data Unavailable"}
          </p>
          <p className="text-warning-foreground/90">
            {errorMessage ??
              "Trend analytics data could not be loaded from the backend."}
          </p>
          <p>
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET {DASHBOARD_TRENDS_ENDPOINT}?range={range}
            </code>
          </p>
          <p className="text-[11px] text-warning-foreground/80">
            No sample or hardcoded chart values are displayed.
          </p>
        </div>
      </div>
    </div>
  );
}

function formatCompactAxisValue(value: number): string {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M`;
  }
  if (value >= 1000) {
    return `${Math.round(value / 1000)}k`;
  }
  return String(Math.round(value));
}

function RevenueBarChart({
  data,
  currency,
}: {
  data: RevenueTrendPoint[];
  currency: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const width = 500;
  const height = 225;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...data.map((d) => d.revenue), 1);
  const totalRevenue = data.reduce((sum, d) => sum + d.revenue, 0);
  const step = plotW / data.length;
  const barW = Math.max(12, Math.min(36, step * 0.56));
  const activePoint = hoveredIndex !== null ? data[hoveredIndex] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">Period Total</span>
          <span className="font-semibold text-foreground tabular-nums">
            {formatRevenue(totalRevenue, currency) ?? "â€”"}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-[var(--chart-3)]" />
            Prior
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-xs bg-[var(--chart-1)]" />
            Latest
          </span>
        </div>
      </div>

      <div className="relative">
        {activePoint && (
          <div className="pointer-events-none absolute top-1 right-2 z-10 rounded-md bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
            {activePoint.label}:{" "}
            <span className="font-semibold text-[#DDD6FE] tabular-nums">
              {formatRevenue(activePoint.revenue, currency) ?? "â€”"}
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full"
          role="img"
          aria-label="Revenue Overview bar chart"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            const tickValue = maxVal * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--muted-foreground)"
                  fontSize="10"
                >
                  {formatCompactAxisValue(tickValue)}
                </text>
              </g>
            );
          })}

          {data.map((point, index) => {
            const barHeight =
              point.revenue <= 0 ? 0 : Math.max(4, (point.revenue / maxVal) * plotH);
            const x = padLeft + index * step + (step - barW) / 2;
            const y = padTop + plotH - barHeight;
            const formatted = formatRevenue(point.revenue, currency) ?? "₹0";
            const isHovered = hoveredIndex === index;
            const fill = isHovered
              ? "var(--chart-2)"
              : index === data.length - 1
                ? "var(--chart-1)"
                : "var(--chart-3)";

            return (
              <g
                key={`${point.label}-${index}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(index)}
              >
                <rect
                  x={padLeft + index * step}
                  y={padTop}
                  width={step}
                  height={plotH}
                  fill="transparent"
                />
                {barHeight > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barHeight}
                    rx={4}
                    fill={fill}
                    style={{ transition: "fill 140ms ease" }}
                  >
                    <title>{`${point.label}: ${formatted}`}</title>
                  </rect>
                )}
                <text
                  x={x + barW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fill={isHovered ? "var(--foreground)" : "var(--muted-foreground)"}
                  fontWeight={isHovered ? "600" : "400"}
                  fontSize="11"
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function EnrollmentLineChart({ data }: { data: EnrollmentTrendPoint[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const width = 500;
  const height = 225;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...data.map((d) => d.enrollments), 1);
  const totalEnrollments = data.reduce((sum, d) => sum + d.enrollments, 0);

  const coords = data.map((point, index) => {
    const x =
      data.length === 1
        ? padLeft + plotW / 2
        : padLeft + (index / (data.length - 1)) * plotW;
    const y = padTop + plotH - (point.enrollments / maxVal) * plotH;
    return { x, y, point };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x} ${c.y}`)
    .join(" ");
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x} ${padTop + plotH} L ${coords[0].x} ${padTop + plotH} Z`
      : "";

  const activeCoord = hoveredIndex !== null ? coords[hoveredIndex] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">Period Total</span>
          <span className="font-semibold text-foreground tabular-nums">
            {formatCount(totalEnrollments) ?? "â€”"} enrollments
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="size-2.5 rounded-full bg-[var(--chart-1)]" />
          Enrollments
        </span>
      </div>

      <div className="relative">
        {activeCoord && (
          <div className="pointer-events-none absolute top-1 right-2 z-10 rounded-md bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
            {activeCoord.point.label}:{" "}
            <span className="font-semibold text-[#DDD6FE] tabular-nums">
              {formatCount(activeCoord.point.enrollments)} enrollments
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full"
          role="img"
          aria-label="Enrollment Trends line chart"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            const tickValue = maxVal * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--muted-foreground)"
                  fontSize="10"
                >
                  {formatCompactAxisValue(tickValue)}
                </text>
              </g>
            );
          })}

          {activeCoord && (
            <line
              x1={activeCoord.x}
              y1={padTop}
              x2={activeCoord.x}
              y2={padTop + plotH}
              stroke="var(--chart-2)"
              strokeDasharray="3 3"
              strokeOpacity="0.45"
            />
          )}

          {areaPath && (
            <path d={areaPath} fill="var(--chart-3)" fillOpacity="0.22" />
          )}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--chart-1)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map(({ x, y, point }, index) => {
            const isHovered = hoveredIndex === index;
            return (
              <g
                key={`${point.label}-${index}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(index)}
              >
                <circle cx={x} cy={y} r={14} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isHovered ? 6 : 4.5}
                  fill={isHovered ? "var(--chart-1)" : "var(--card)"}
                  stroke={isHovered ? "var(--chart-2)" : "var(--chart-1)"}
                  strokeWidth="2.5"
                >
                  <title>{`${point.label}: ${point.enrollments} enrollments`}</title>
                </circle>
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fill={isHovered ? "var(--foreground)" : "var(--muted-foreground)"}
                  fontWeight={isHovered ? "600" : "400"}
                  fontSize="11"
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function LearnerActivityBarChart({
  data,
}: {
  data: DashboardLearnerActivityPoint[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 500;
  const height = 225;
  const padLeft = 38;
  const padRight = 14;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxHours = Math.max(...data.map((d) => d.hours), 1);
  const totalHours = data.reduce((s, d) => s + d.hours, 0);
  const totalSessions = data.reduce((s, d) => s + d.sessions, 0);
  const step = plotW / data.length;
  const barW = Math.max(14, Math.min(36, step * 0.54));
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">Recorded Activity</span>
          <span className="font-semibold text-foreground tabular-nums">
            {totalHours.toFixed(1)}h Â· {totalSessions}{" "}
            {totalSessions === 1 ? "session" : "sessions"}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="size-2.5 rounded-xs bg-[#6D28D9]" />
          Study Hours
        </span>
      </div>

      <div className="relative">
        {activePoint && (
          <div className="pointer-events-none absolute top-1 right-2 z-10 rounded-md bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
            {activePoint.label}:{" "}
            <span className="font-semibold text-[#DDD6FE] tabular-nums">
              {activePoint.hours.toFixed(1)}h ({activePoint.sessions}{" "}
              {activePoint.sessions === 1 ? "session" : "sessions"})
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full"
          role="img"
          aria-label="Learner Activity bar chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--muted-foreground)"
                  fontSize="10"
                >
                  {(maxHours * ratio).toFixed(1)}h
                </text>
              </g>
            );
          })}

          {data.map((point, index) => {
            const barH =
              point.hours <= 0 ? 0 : Math.max(4, (point.hours / maxHours) * plotH);
            const x = padLeft + index * step + (step - barW) / 2;
            const y = padTop + plotH - barH;
            const isHovered = hoveredIdx === index;
            return (
              <g
                key={point.dateKey}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(index)}
              >
                <rect
                  x={padLeft + index * step}
                  y={padTop}
                  width={step}
                  height={plotH}
                  fill="transparent"
                />
                {barH > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={5}
                    fill={
                      isHovered
                        ? "#5B21B6"
                        : index === data.length - 1
                          ? "#6D28D9"
                          : "#C4B5FD"
                    }
                  >
                    <title>{`${point.label}: ${point.hours.toFixed(1)}h`}</title>
                  </rect>
                )}
                <text
                  x={x + barW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fill={isHovered ? "var(--foreground)" : "var(--muted-foreground)"}
                  fontWeight={isHovered ? "600" : "400"}
                  fontSize="11"
                >
                  {point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function AnalyticsTrendCharts({
  range,
  rangeLabel,
  loadState,
  trends,
  coursePerformance = [],
  learnerActivity = [],
  statusCode,
  errorMessage,
  isSampleData = false,
}: AnalyticsTrendChartsProps) {
  const revenueData = trends?.monthly_revenue ?? [];
  const enrollmentData = trends?.enrollment_trends ?? [];
  const currency = trends?.currency ?? "INR";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Revenue Overview Chart Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="size-4 text-[#6D28D9]" />
                Revenue Overview
              </CardTitle>
              <CardDescription>{rangeLabel}</CardDescription>
            </div>
            {loadState === "ready" ? (
              !isSampleData && <Badge variant="brand">Live</Badge>
            ) : loadState === "loading" ? (
              <Badge variant="secondary">Loading</Badge>
            ) : (
              <Badge variant="outline">Unavailable</Badge>
            )}
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {loadState === "loading" && (
              <ChartSkeleton label="Loading revenue overview chart" />
            )}

            {loadState === "unavailable" && (
              <UnavailableChartBody
                range={range}
                statusCode={statusCode}
                errorMessage={errorMessage}
              />
            )}

            {loadState === "ready" && revenueData.length === 0 && (
              <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No paid revenue recorded for {rangeLabel.toLowerCase()}.
              </div>
            )}

            {loadState === "ready" && revenueData.length > 0 && (
              <RevenueBarChart data={revenueData} currency={currency} />
            )}
          </CardContent>
        </Card>

        {/* 2. Enrollment Trends Chart Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="size-4 text-[#6D28D9]" />
                Enrollment Trends
              </CardTitle>
              <CardDescription>{rangeLabel}</CardDescription>
            </div>
            {loadState === "ready" ? (
              !isSampleData && <Badge variant="brand">Live</Badge>
            ) : loadState === "loading" ? (
              <Badge variant="secondary">Loading</Badge>
            ) : (
              <Badge variant="outline">Unavailable</Badge>
            )}
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {loadState === "loading" && (
              <ChartSkeleton label="Loading enrollment trends chart" />
            )}

            {loadState === "unavailable" && (
              <UnavailableChartBody
                range={range}
                statusCode={statusCode}
                errorMessage={errorMessage}
              />
            )}

            {loadState === "ready" && enrollmentData.length === 0 && (
              <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No enrollment trends recorded for {rangeLabel.toLowerCase()}.
              </div>
            )}

            {loadState === "ready" && enrollmentData.length > 0 && (
              <EnrollmentLineChart data={enrollmentData} />
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3 & 4: Course Performance & Learner Activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <PieChart className="size-4 text-[#6D28D9]" />
                Course Performance
              </CardTitle>
              <CardDescription>
                Average learner progress and completed tracks per course
              </CardDescription>
            </div>
            {loadState === "loading" && (
              <Badge variant="secondary">Loading</Badge>
            )}
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {loadState === "loading" ? (
              <ChartSkeleton label="Loading course performance chart" />
            ) : isSampleData && coursePerformance.length > 0 ? (
              <div
                className="space-y-3"
                role="img"
                aria-label="Course Performance chart"
              >
                {coursePerformance.map((course) => (
                  <div key={course.courseId} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-[#171717]">
                        {course.courseTitle}
                      </span>
                      <span className="shrink-0 font-bold text-[#171717] tabular-nums">
                        {course.avgProgress}% avg Â· {course.enrolled} enrolled
                      </span>
                    </div>
                    <ProgressBar
                      value={course.avgProgress}
                      showLabel={false}
                      tone={
                        course.avgProgress >= 75
                          ? "success"
                          : course.avgProgress >= 50
                            ? "brand"
                            : "warning"
                      }
                    />
                  </div>
                ))}
              </div>
            ) : isSampleData ? (
              <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No active course enrollments recorded yet.
              </div>
            ) : (
              <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                Course-level completion telemetry will appear once the backend
                course analytics endpoint is connected.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="size-4 text-[#6D28D9]" />
                Learner Activity
              </CardTitle>
              <CardDescription>
                Recorded learning hours &amp; sessions ({rangeLabel})
              </CardDescription>
            </div>
            {loadState === "loading" && (
              <Badge variant="secondary">Loading</Badge>
            )}
          </CardHeader>

          <CardContent className="border-t border-border pt-4">
            {loadState === "loading" ? (
              <ChartSkeleton label="Loading learner activity chart" />
            ) : isSampleData && learnerActivity.length > 0 ? (
              <LearnerActivityBarChart data={learnerActivity} />
            ) : isSampleData ? (
              <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                No learning sessions recorded for {rangeLabel.toLowerCase()}.
              </div>
            ) : (
              <div className="flex min-h-[210px] items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 text-center text-xs text-muted-foreground">
                Learner session telemetry will appear once the backend
                activity stream endpoint is connected.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

