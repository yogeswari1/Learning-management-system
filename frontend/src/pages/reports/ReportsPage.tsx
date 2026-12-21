import { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  PieChart,
  RefreshCw,
  Users,
} from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import type { ReportCategory, ReportDateRange } from "@/data/sampleData/reports";
import {
  getSampleDashboardOverview,
  getSampleReportBundle,
  querySampleCourses,
} from "@/data/sampleData/sampleDataService";
import { formatCount, formatRevenue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const REPORT_TABS: readonly { value: ReportCategory; label: string }[] = [
  { value: "enrollments", label: "Enrollments" },
  { value: "completions", label: "Completions" },
  { value: "revenue", label: "Revenue" },
  { value: "learners", label: "Learners" },
  { value: "audit", label: "Audit Trail" },
];

const DATE_RANGES: readonly { value: ReportDateRange; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
];

const RANGE_DESCRIPTIONS: Record<ReportDateRange, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
};

const REPORT_COLUMNS: Record<ReportCategory, readonly string[]> = {
  enrollments: [
    "Learner",
    "Course",
    "Category",
    "Progress",
    "Status",
    "Enrolled Date",
  ],
  completions: [
    "Course",
    "Enrolled",
    "Completed",
    "Completion Rate",
    "Avg Score",
    "Updated",
  ],
  revenue: [
    "Invoice #",
    "Course",
    "Orders",
    "Gross Revenue",
    "Refunds",
    "Net Total",
  ],
  learners: [
    "Learner",
    "Organization",
    "Assigned Courses",
    "Completed",
    "Status",
    "Last Activity",
  ],
  audit: [
    "Timestamp",
    "Actor",
    "Action",
    "Target Resource",
    "IP Address",
    "Outcome",
  ],
};

export function ReportsPage() {
  const [reportCategory, setReportCategory] =
    useState<ReportCategory>("enrollments");
  const [dateRange, setDateRange] = useState<ReportDateRange>("30d");
  const [courseFilter, setCourseFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const courseOptions = querySampleCourses({ page: 1, pageSize: 100 }).results;
  const overview = getSampleDashboardOverview();
  const bundle = getSampleReportBundle({
    category: reportCategory,
    range: dateRange,
    courseTitle: courseFilter,
    search: searchInput,
    page,
    pageSize: 8,
  });

  const activeColumns = REPORT_COLUMNS[reportCategory];
  const totalPages = Math.max(1, Math.ceil(bundle.rows.count / 8));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    courseFilter !== "all" ||
    dateRange !== "30d";

  const reportKpis: KpiMetricItem[] = [
    {
      id: "report-completion-rate",
      label: "Completion Rate",
      value: "68%",
      caption: "Course finish ratio",
      icon: CheckCircle2,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "report-active-learners",
      label: "Active Learners",
      value: formatCount(overview.total_learners) ?? "--",
      caption: "Engaged in sample cohort",
      icon: Users,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "report-enrollments",
      label: "Course Enrollments",
      value: formatCount(overview.total_enrollments) ?? "--",
      caption: RANGE_DESCRIPTIONS[dateRange],
      icon: ClipboardCheck,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "report-revenue",
      label: "Gross Revenue",
      value: formatRevenue(overview.total_revenue, overview.currency) ?? "--",
      caption: "Settled sample billing",
      icon: CreditCard,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
  ];

  const maxSeriesVal = Math.max(
    ...bundle.series.map((p) => Math.max(p.primaryValue, p.secondaryValue)),
    1
  );
  const periodPrimarySum = bundle.series.reduce(
    (sum, p) => sum + p.primaryValue,
    0
  );
  const periodFormatted =
    reportCategory === "revenue"
      ? (formatRevenue(periodPrimarySum, "INR") ?? "--")
      : reportCategory === "completions"
        ? `${Math.round(periodPrimarySum / Math.max(1, bundle.series.length))}% avg`
        : `${formatCount(periodPrimarySum) ?? "--"} total`;

  const svgWidth = 480;
  const svgHeight = 195;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 32;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const groupW = plotW / Math.max(1, bundle.series.length);
  const barW = Math.max(10, Math.min(24, groupW * 0.34));
  const hoveredPoint =
    hoveredIdx !== null ? bundle.series[hoveredIdx] ?? null : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS Â· Compliance & Analytics"
        title="Reports"
        description="Analyze enrollment trends, completion performance, revenue metrics, and platform audit trails across configurable date windows."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setPage(1)}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Backend export API pending"
            >
              <Download />
              <span>Export CSV</span>
            </Button>
          </>
        }
      />

      <KpiCardGrid
        items={reportKpis}
        ariaLabel="Reports summary metrics"
        showInlineBadges={false}
      />

      {/* Report Domain & Date-Range Toolbar */}
      <FilterToolbar
        topSlot={
          <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] pb-3 lg:flex-row lg:items-center">
            <div
              role="tablist"
              aria-label="Report category selector"
              className="flex flex-wrap items-center gap-4"
            >
              {REPORT_TABS.map((tab) => {
                const active = reportCategory === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setReportCategory(tab.value);
                      setPage(1);
                    }}
                    className={cn(
                      "border-b-2 pb-2 text-xs font-semibold transition-colors",
                      active
                        ? "border-[#6D28D9] text-[#6D28D9]"
                        : "border-transparent text-[#64748B] hover:text-[#171717]"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Report date range"
              className="inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
            >
              <CalendarDays className="mx-1.5 size-3.5 text-[#6D28D9]" />
              {DATE_RANGES.map((option) => {
                const active = dateRange === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setDateRange(option.value);
                      setPage(1);
                    }}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-semibold transition-colors",
                      active
                        ? "bg-[#6D28D9] text-white shadow-xs"
                        : "text-[#64748B] hover:bg-white hover:text-[#171717]"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        }
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder={`Filter ${reportCategory} records...`}
        searchAriaLabel="Search report records"
        clearAriaLabel="Clear report search"
        extraControls={
          <div className="w-full sm:w-56">
            <Select
              aria-label="Filter report by course"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Courses</option>
              {courseOptions.map((course) => (
                <option key={course.id} value={course.title}>
                  {course.title}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      {/* Analytics Charts Section */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <BarChart3 className="size-4 text-[#6D28D9]" />
                <span>
                  {REPORT_TABS.find((t) => t.value === reportCategory)?.label}{" "}
                  Trend Analytics
                </span>
              </CardTitle>
              <CardDescription className="text-xs text-[#64748B]">
                {RANGE_DESCRIPTIONS[dateRange]} Â· Time-series visualization
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-3 border-t border-[#E2E8F0] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs">
              <span className="text-[#64748B]">
                Period Summary:{" "}
                <strong className="font-semibold tabular-nums text-[#171717]">
                  {periodFormatted}
                </strong>
              </span>
              <div className="flex items-center gap-3 text-[11px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-xs bg-[var(--chart-1)]" />
                  Current Period
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-xs bg-[var(--chart-3)]" />
                  Baseline
                </span>
              </div>
            </div>

            <div className="relative rounded-xl border border-[#E2E8F0] bg-white p-2">
              {hoveredPoint && (
                <div className="pointer-events-none absolute top-2 right-3 z-10 rounded-md bg-[#171717] px-2.5 py-1 text-[11px] text-white shadow-sm">
                  {hoveredPoint.label}:{" "}
                  <span className="font-semibold text-[#DDD6FE] tabular-nums">
                    {reportCategory === "revenue"
                      ? formatRevenue(hoveredPoint.primaryValue, "INR")
                      : hoveredPoint.primaryValue}
                  </span>
                </div>
              )}

              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="h-48 w-full"
                role="img"
                aria-label="Reports trend visualization canvas"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {[0, 0.5, 1].map((ratio) => {
                  const y = padTop + plotH * (1 - ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray={ratio === 0 ? undefined : "3 3"}
                      />
                      <text
                        x={padLeft - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--muted-foreground)"
                        fontSize="10"
                      >
                        {Math.round(maxSeriesVal * ratio)}
                      </text>
                    </g>
                  );
                })}

                {bundle.series.map((point, idx) => {
                  const centerX = padLeft + idx * groupW + groupW / 2;
                  const h1 = Math.max(4, (point.primaryValue / maxSeriesVal) * plotH);
                  const h2 = Math.max(
                    4,
                    (point.secondaryValue / maxSeriesVal) * plotH
                  );
                  const isHovered = hoveredIdx === idx;

                  return (
                    <g
                      key={point.label}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                    >
                      <rect
                        x={padLeft + idx * groupW}
                        y={padTop}
                        width={groupW}
                        height={plotH}
                        fill="transparent"
                      />
                      <rect
                        x={centerX - barW - 2}
                        y={padTop + plotH - h2}
                        width={barW}
                        height={h2}
                        rx={3}
                        fill="var(--chart-3)"
                      />
                      <rect
                        x={centerX + 2}
                        y={padTop + plotH - h1}
                        width={barW}
                        height={h1}
                        rx={3}
                        fill={isHovered ? "var(--chart-2)" : "var(--chart-1)"}
                      />
                      <text
                        x={centerX}
                        y={svgHeight - 8}
                        textAnchor="middle"
                        fill={
                          isHovered
                            ? "var(--foreground)"
                            : "var(--muted-foreground)"
                        }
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
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <PieChart className="size-4 text-[#6D28D9]" />
                <span>Course Performance</span>
              </CardTitle>
              <CardDescription className="text-xs text-[#64748B]">
                Completion progress across sample catalog tracks
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-3 border-t border-[#E2E8F0] pt-4">
            {bundle.coursePerformance.map((item) => (
              <div key={item.courseTitle} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-[#171717]">
                    {item.courseTitle}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-[#171717]">
                    {item.completionRate}%
                  </span>
                </div>
                <ProgressBar
                  value={item.completionRate}
                  showLabel={false}
                  tone={
                    item.completionRate >= 75
                      ? "success"
                      : item.completionRate >= 60
                        ? "brand"
                        : "warning"
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Report Data Table */}
      <DataTableShell
        title={`${
          REPORT_TABS.find((t) => t.value === reportCategory)?.label
        } Detail Table`}
        description={`${bundle.rows.count} ${
          bundle.rows.count === 1 ? "record" : "records"
        } for ${RANGE_DESCRIPTIONS[dateRange]}`}
        page={page}
        totalPages={totalPages}
        totalCount={bundle.rows.count}
        itemLabelSingular="row"
        itemLabelPlural="rows"
        hasPrevious={Boolean(bundle.rows.previous) && page > 1}
        hasNext={Boolean(bundle.rows.next)}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
      >
        <table className="block w-full text-left text-sm lg:table">
          <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
            <tr>
              {activeColumns.map((col, idx) => (
                <th
                  key={col}
                  className={cn(
                    "py-3",
                    idx === 0
                      ? "px-5"
                      : idx === activeColumns.length - 1
                        ? "px-5 text-right"
                        : "px-4"
                  )}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
            {bundle.rows.results.length === 0 ? (
              <tr className="block rounded-xl border border-[#E2E8F0] bg-white lg:table-row lg:rounded-none lg:border-0">
                <td
                  colSpan={activeColumns.length}
                  className="block px-5 py-12 text-center lg:table-cell"
                >
                  <div className="mx-auto flex max-w-md flex-col items-center space-y-2">
                    <BarChart3 className="size-6 text-[#6D28D9]" />
                    <p className="text-sm font-semibold text-[#171717]">
                      No sample report rows match your filters
                    </p>
                    {hasActiveFilters && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          setSearchInput("");
                          setCourseFilter("all");
                          setDateRange("30d");
                          setPage(1);
                        }}
                      >
                        Reset Report Filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              bundle.rows.results.map((row) => (
                <tr
                  key={row.id}
                  className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                >
                  {row.cells.map((cell, cellIdx) => (
                    <td
                      key={`${row.id}-${cellIdx}`}
                      className={cn(
                        cellIdx === 0
                          ? "block pb-1.5 font-semibold text-[#171717] lg:table-cell lg:px-5 lg:py-3.5"
                          : cellIdx === row.cells.length - 1
                            ? "flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-5 lg:py-3.5 lg:text-right lg:text-sm"
                            : "flex items-center justify-between gap-2 py-1 text-xs text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm"
                      )}
                    >
                      {cellIdx > 0 && (
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          {activeColumns[cellIdx] ?? "Detail"}
                        </span>
                      )}
                      <span>{cell}</span>
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}

