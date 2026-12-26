import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Code2,
  Download,
  Info,
  Loader2,
  PlayCircle,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  Users,
  Video,
} from "lucide-react";

import {
  fetchTeamUserActivity,
  type TeamActivityRange,
  type TeamActivityResponse,
} from "@/lib/team-plan-api";

const RANGE_OPTIONS: { key: TeamActivityRange; label: string }[] = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "custom", label: "Custom range" },
];

const BREAKDOWN_META: Record<
  string,
  { color: string; bg: string; icon: typeof PlayCircle }
> = {
  lecture_started: {
    color: "bg-violet-600",
    bg: "bg-violet-50 text-violet-700",
    icon: PlayCircle,
  },
  video_progress: {
    color: "bg-indigo-600",
    bg: "bg-indigo-50 text-indigo-700",
    icon: Video,
  },
  lecture_completed: {
    color: "bg-emerald-600",
    bg: "bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  course_completed: {
    color: "bg-amber-500",
    bg: "bg-amber-50 text-amber-700",
    icon: Award,
  },
  practice_attempted: {
    color: "bg-sky-600",
    bg: "bg-sky-50 text-sky-700",
    icon: Code2,
  },
};

function formatDateTime(value: string | null) {
  if (!value) return "No activity yet";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "No activity yet";
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatShortDate(isoDate: string) {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function downloadActivityCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const escapeCell = (value: string | number) => {
    let cell = String(value);
    if (/^[=+@-]/.test(cell)) {
      cell = "'" + cell;
    }
    return '"' + cell.replace(/"/g, '""') + '"';
  };

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toIsoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function TeamUserActivityDashboard() {
  const defaultEnd = useMemo(() => toIsoDate(new Date()), []);
  const defaultStart = useMemo(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 29);
    return toIsoDate(d);
  }, []);

  const [range, setRange] = useState<TeamActivityRange>("30d");
  const [customStart, setCustomStart] = useState(defaultStart);
  const [customEnd, setCustomEnd] = useState(defaultEnd);
  const [appliedCustom, setAppliedCustom] = useState({
    startDate: defaultStart,
    endDate: defaultEnd,
  });
  const [rangeError, setRangeError] = useState("");

  const [data, setData] = useState<TeamActivityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetchTeamUserActivity(
        range === "custom"
          ? {
              range: "custom",
              startDate: appliedCustom.startDate,
              endDate: appliedCustom.endDate,
            }
          : { range }
      );
      setData(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load team user activity."
      );
    } finally {
      setLoading(false);
    }
  }, [range, appliedCustom]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  function handleRangeChange(next: TeamActivityRange) {
    setRangeError("");
    setRange(next);
  }

  function handleApplyCustomRange() {
    if (!customStart || !customEnd) {
      setRangeError("Select both start and end dates.");
      return;
    }
    if (customStart > customEnd) {
      setRangeError("Start date must be on or before end date.");
      return;
    }
    const diffDays =
      Math.floor(
        (Date.parse(`${customEnd}T00:00:00Z`) -
          Date.parse(`${customStart}T00:00:00Z`)) /
          86400000
      ) + 1;
    if (diffDays > 366) {
      setRangeError("Custom range cannot exceed 366 days.");
      return;
    }
    setRangeError("");
    setAppliedCustom({ startDate: customStart, endDate: customEnd });
  }

  const filteredLearners = useMemo(() => {
    const learners = data?.learners ?? [];
    const query = search.trim().toLowerCase();
    return learners.filter((learner) => {
      const matchesQuery =
        !query ||
        learner.full_name.toLowerCase().includes(query) ||
        learner.email.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && learner.is_active) ||
        (statusFilter === "inactive" && !learner.is_active);
      return matchesQuery && matchesStatus;
    });
  }, [data, search, statusFilter]);

  const maxDailyActivities = useMemo(() => {
    const trend = data?.daily_trend ?? [];
    return Math.max(1, ...trend.map((point) => point.activities));
  }, [data]);

  const totalBreakdown = useMemo(() => {
    return (data?.activity_breakdown ?? []).reduce(
      (sum, item) => sum + item.count,
      0
    );
  }, [data]);

  const xLabelStep = useMemo(() => {
    const len = data?.daily_trend.length ?? 0;
    if (len <= 10) return 1;
    if (len <= 31) return 5;
    if (len <= 92) return 15;
    return Math.ceil(len / 7);
  }, [data]);

  const activeHoveredPoint = useMemo(() => {
    if (!hoveredDay || !data) return null;
    return data.daily_trend.find((pt) => pt.date === hoveredDay) ?? null;
  }, [hoveredDay, data]);

  function exportLearnersCsv() {
    if (!data) return;
    downloadActivityCsv(
      `team-user-activity-${data.date_range.start_date}-to-${data.date_range.end_date}.csv`,
      [
        "Member Name",
        "Email",
        "Role",
        "Status",
        "Assigned Courses",
        "Activities in Period",
        "Lectures Completed",
        "Courses Completed",
        "Practice Attempts",
        "Last Learning Activity",
        "Last Activity Type",
        "Last Course",
      ],
      filteredLearners.map((learner) => [
        learner.full_name,
        learner.email,
        learner.role_display,
        learner.is_active ? "Active" : "Inactive",
        learner.assigned_courses_count,
        learner.activity_count,
        learner.lectures_completed,
        learner.courses_completed,
        learner.practice_attempts,
        learner.last_activity_at ? formatDateTime(learner.last_activity_at) : "Never",
        learner.last_activity_type ?? "",
        learner.last_course_title ?? "",
      ])
    );
  }

  return (
    <div className="space-y-6">
      {/* Date range toolbar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Calendar className="h-4 w-4 text-violet-700" />
            <span>Reporting period</span>
            {data && (
              <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                {formatShortDate(data.date_range.start_date)} –{" "}
                {formatShortDate(data.date_range.end_date)} ({data.date_range.days}{" "}
                {data.date_range.days === 1 ? "day" : "days"})
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => handleRangeChange(option.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  range === option.key
                    ? "bg-violet-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {option.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => void loadActivity()}
              disabled={loading}
              aria-label="Refresh user activity"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {range === "custom" && (
          <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
            <div>
              <label
                htmlFor="activity-start-date"
                className="block text-xs font-medium text-slate-600"
              >
                Start date
              </label>
              <input
                id="activity-start-date"
                type="date"
                value={customStart}
                max={customEnd || defaultEnd}
                onChange={(e) => setCustomStart(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
              />
            </div>

            <div>
              <label
                htmlFor="activity-end-date"
                className="block text-xs font-medium text-slate-600"
              >
                End date
              </label>
              <input
                id="activity-end-date"
                type="date"
                value={customEnd}
                min={customStart}
                max={defaultEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="mt-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
              />
            </div>

            <button
              type="button"
              onClick={handleApplyCustomRange}
              className="rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800"
            >
              Apply range
            </button>

            {rangeError && (
              <p className="text-xs font-medium text-red-600">{rangeError}</p>
            )}
          </div>
        )}
      </section>

      {loading && (
        <div className="flex min-h-[280px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
            <span>Loading real user activity data...</span>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => void loadActivity()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* Summary KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <Users className="h-6 w-6 text-violet-700" />
              <p className="mt-3 text-sm text-slate-500">Total members</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {data.summary.total_members}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Active team memberships
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <UserCheck className="h-6 w-6 text-emerald-600" />
              <p className="mt-3 text-sm text-slate-500">Active learners</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {data.summary.active_learners}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                With qualifying activity
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <UserX className="h-6 w-6 text-slate-500" />
              <p className="mt-3 text-sm text-slate-500">Inactive learners</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {data.summary.inactive_learners}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                No activity in period
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <Activity className="h-6 w-6 text-violet-700" />
              <p className="mt-3 text-sm text-slate-500">Engagement rate</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {data.summary.engagement_percentage}%
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-violet-600 transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, data.summary.engagement_percentage))}%`,
                  }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <BarChart3 className="h-6 w-6 text-indigo-600" />
              <p className="mt-3 text-sm text-slate-500">Total activities</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {data.summary.total_activities}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Recorded learning events
              </p>
            </div>
          </div>

          {/* Data-source transparency note */}
          <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-700" />
            <div className="space-y-0.5">
              <p>
                <span className="font-semibold text-slate-800">
                  Active learner definition:
                </span>{" "}
                {data.data_sources.active_learner_definition}
              </p>
              {data.data_sources.legacy_lecture_completions_count > 0 && (
                <p>
                  Includes {data.data_sources.activity_events_count} live activity{" "}
                  {data.data_sources.activity_events_count === 1 ? "event" : "events"}{" "}
                  and {data.data_sources.legacy_lecture_completions_count} existing
                  lecture completion{" "}
                  {data.data_sources.legacy_lecture_completions_count === 1
                    ? "record"
                    : "records"}{" "}
                  from real database timestamps.
                </p>
              )}
            </div>
          </div>

          {/* Activity trend chart */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Daily activity trend
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Qualifying learning events recorded each day (UTC).
                </p>
              </div>
              {activeHoveredPoint ? (
                <div className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs text-violet-900">
                  <span className="font-semibold">
                    {formatShortDate(activeHoveredPoint.date)}:
                  </span>{" "}
                  {activeHoveredPoint.activities}{" "}
                  {activeHoveredPoint.activities === 1 ? "activity" : "activities"} ·{" "}
                  {activeHoveredPoint.active_learners} active{" "}
                  {activeHoveredPoint.active_learners === 1 ? "learner" : "learners"}
                </div>
              ) : (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  Peak: {data.summary.total_activities === 0 ? 0 : maxDailyActivities}{" "}
                  / day
                </span>
              )}
            </div>

            {data.summary.total_activities === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 py-14 text-center">
                <BarChart3 className="h-9 w-9 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No learning activity recorded in this period
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-500">
                  Once team members start lectures, watch videos, complete lessons,
                  or submit coding exercises, their daily trend will appear here.
                </p>
              </div>
            ) : (
              <div className="mt-6">
                <div className="flex h-52 items-end gap-1 border-b border-slate-200 pb-1">
                  {data.daily_trend.map((point) => {
                    const heightPct =
                      point.activities > 0
                        ? Math.max((point.activities / maxDailyActivities) * 100, 6)
                        : 0;
                    const isHovered = hoveredDay === point.date;
                    return (
                      <div
                        key={point.date}
                        className="group relative flex h-full flex-1 items-end"
                        onMouseEnter={() => setHoveredDay(point.date)}
                        onMouseLeave={() => setHoveredDay(null)}
                        title={`${formatShortDate(point.date)}: ${point.activities} activities, ${point.active_learners} active learners`}
                      >
                        {point.activities > 0 ? (
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              isHovered ? "bg-violet-800" : "bg-violet-600"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        ) : (
                          <div className="h-[2px] w-full rounded bg-slate-100" />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-slate-500">
                  {data.daily_trend.map((point, index) => {
                    const showLabel =
                      index === 0 ||
                      index === data.daily_trend.length - 1 ||
                      index % xLabelStep === 0;
                    return (
                      <span
                        key={point.date}
                        className="flex-1 truncate text-center first:text-left last:text-right"
                      >
                        {showLabel ? formatShortDate(point.date) : ""}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Breakdown + Most Active Learners */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                Activity breakdown by type
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Distribution of qualifying learning actions in the selected period.
              </p>

              <div className="mt-5 space-y-4">
                {data.activity_breakdown.map((item) => {
                  const meta = BREAKDOWN_META[item.activity_type] ?? {
                    color: "bg-slate-500",
                    bg: "bg-slate-100 text-slate-700",
                    icon: Activity,
                  };
                  const Icon = meta.icon;
                  const share =
                    totalBreakdown > 0
                      ? Math.round((item.count / totalBreakdown) * 100)
                      : 0;

                  return (
                    <div key={item.activity_type} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-lg ${meta.bg}`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="font-medium text-slate-800">
                            {item.label}
                          </span>
                        </div>
                        <div className="text-right tabular-nums">
                          <span className="font-bold text-slate-900">
                            {item.count}
                          </span>
                          <span className="ml-1.5 text-xs text-slate-400">
                            ({share}%)
                          </span>
                        </div>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${meta.color}`}
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                Most active learners
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Top team members ranked by learning activities during this period.
              </p>

              {data.most_active_learners.length === 0 ? (
                <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 py-12 text-center">
                  <Award className="h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No active learners yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Top learners will appear once activity is recorded.
                  </p>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.most_active_learners.map((learner, index) => (
                    <div
                      key={learner.membership_id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-5 text-center text-xs font-bold text-slate-400">
                          {index + 1}
                        </span>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">
                          {getInitials(learner.full_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {learner.full_name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {learner.lectures_completed} lessons ·{" "}
                            {learner.courses_completed} courses completed
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 tabular-nums">
                        {learner.activity_count}{" "}
                        {learner.activity_count === 1 ? "event" : "events"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Learner activity table */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Learner activity directory
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Includes all active organization members, including members without
                  assigned courses.
                </p>
              </div>

              <button
                type="button"
                onClick={exportLearnersCsv}
                disabled={filteredLearners.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                Export Activity CSV
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 md:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search member by name or email"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | "active" | "inactive")
                }
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
              >
                <option value="all">All members</option>
                <option value="active">Active in period</option>
                <option value="inactive">Inactive in period</option>
              </select>
            </div>

            {filteredLearners.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No matching organization members found.
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="mt-5 hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="py-3 pr-4">Learner</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3 text-right">Assigned</th>
                        <th className="px-3 py-3 text-right">Activities</th>
                        <th className="px-3 py-3 text-right">Lessons done</th>
                        <th className="pl-3 py-3">Last learning activity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLearners.map((learner) => (
                        <tr
                          key={learner.membership_id}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="py-3.5 pr-4">
                            <p className="font-semibold text-slate-900">
                              {learner.full_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {learner.email} · {learner.role_display}
                            </p>
                          </td>
                          <td className="px-3 py-3.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                learner.is_active
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {learner.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">
                            {learner.assigned_courses_count === 0 ? (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                <BookOpen className="h-3.5 w-3.5" />0
                              </span>
                            ) : (
                              learner.assigned_courses_count
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                            {learner.activity_count}
                          </td>
                          <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">
                            {learner.lectures_completed}
                          </td>
                          <td className="pl-3 py-3.5">
                            <p className="text-xs font-medium text-slate-800">
                              {formatDateTime(learner.last_activity_at)}
                            </p>
                            {learner.last_activity_type && (
                              <p className="truncate text-[11px] text-slate-500">
                                {learner.last_activity_type}
                                {learner.last_course_title
                                  ? ` · ${learner.last_course_title}`
                                  : ""}
                              </p>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="mt-5 space-y-3 md:hidden">
                  {filteredLearners.map((learner) => (
                    <div
                      key={learner.membership_id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {learner.full_name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {learner.email}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            learner.is_active
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {learner.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                        <div>
                          <p className="text-[11px] text-slate-500">Assigned</p>
                          <p className="text-sm font-bold text-slate-900 tabular-nums">
                            {learner.assigned_courses_count}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">Activities</p>
                          <p className="text-sm font-bold text-slate-900 tabular-nums">
                            {learner.activity_count}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">Lessons</p>
                          <p className="text-sm font-bold text-slate-900 tabular-nums">
                            {learner.lectures_completed}
                          </p>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs text-slate-500">
                        Last activity:{" "}
                        <span className="font-medium text-slate-800">
                          {formatDateTime(learner.last_activity_at)}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
