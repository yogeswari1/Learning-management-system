import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  PlayCircle,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";

import { TeamUserActivityDashboard } from "@/components/team/TeamUserActivityDashboard";
import {
  fetchSeatSummary,
  fetchTeamAdoption,
  type TeamAdoptionResponse,
  fetchAllTeamCourseAssignments,
  type TeamCourseAssignment,
} from "@/lib/team-plan-api";

type AnalyticsTab = "activity" | "courses" | "progress" | "adoption";

export function LearnerTeamAnalyticsPage() {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("activity");
  const [adoption, setAdoption] = useState<TeamAdoptionResponse | null>(null);
  const [adoptionError, setAdoptionError] = useState("");
  const [assignments, setAssignments] = useState<TeamCourseAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    async function loadData() {
      try {
        const seat = await fetchSeatSummary();

        if (seat.my_role !== "owner" && seat.my_role !== "admin") {
          throw new Error("Only team owners and admins can view learning analytics.");
        }

        const data = await fetchAllTeamCourseAssignments("active");
        setAssignments(data);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load learning analytics."
        );
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, []);


  useEffect(() => {
    let cancelled = false;

    fetchTeamAdoption()
      .then((data) => {
        if (!cancelled) setAdoption(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setAdoptionError(
            err instanceof Error
              ? err.message
              : "Unable to load adoption funnel."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const summary = useMemo(() => {
    const total = assignments.length;

    const notStarted = assignments.filter(
      (item) => item.learning_status === "not_started"
    ).length;

    const inProgress = assignments.filter(
      (item) => item.learning_status === "in_progress"
    ).length;

    const completed = assignments.filter(
      (item) => item.learning_status === "completed"
    ).length;

    const average =
      total > 0
        ? Math.round(
            assignments.reduce(
              (sum, item) => sum + item.progress_percent,
              0
            ) / total
          )
        : 0;

    return { total, notStarted, inProgress, completed, average };
  }, [assignments]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return assignments.filter((item) => {
      const matchesSearch =
        !query ||
        item.member_name.toLowerCase().includes(query) ||
        item.member_email.toLowerCase().includes(query) ||
        item.course_title.toLowerCase().includes(query);

      const matchesStatus =
        status === "all" || item.learning_status === status;

      return matchesSearch && matchesStatus;
    });
  }, [assignments, search, status]);


  const courseSummary = useMemo(() => {
    const courses = new Map<
      string,
      {
        id: string;
        title: string;
        assigned: number;
        completed: number;
        inProgress: number;
        notStarted: number;
        totalProgress: number;
      }
    >();

    for (const item of assignments) {
      const course = courses.get(item.course_id) ?? {
        id: item.course_id,
        title: item.course_title,
        assigned: 0,
        completed: 0,
        inProgress: 0,
        notStarted: 0,
        totalProgress: 0,
      };

      course.assigned += 1;
      course.totalProgress += item.progress_percent;

      if (item.learning_status === "completed") {
        course.completed += 1;
      } else if (item.learning_status === "in_progress") {
        course.inProgress += 1;
      } else if (item.learning_status === "not_started") {
        course.notStarted += 1;
      }

      courses.set(item.course_id, course);
    }

    return Array.from(courses.values())
      .map((course) => ({
        ...course,
        averageProgress: Math.round(
          course.totalProgress / course.assigned
        ),
        completionRate: Math.round(
          (course.completed / course.assigned) * 100
        ),
      }))
      .sort((a, b) => b.completionRate - a.completionRate);
  }, [assignments]);

  const statusStyles: Record<string, string> = {
    not_started: "bg-slate-100 text-slate-700",
    in_progress: "bg-blue-100 text-blue-700",
    completed: "bg-green-100 text-green-700",
    revoked: "bg-red-100 text-red-700",
  };

  function statusLabel(value: string) {
    const labels: Record<string, string> = {
      not_started: "Not started",
      in_progress: "In progress",
      completed: "Completed",
      revoked: "Revoked",
    };

    return labels[value] ?? value;
  }



  function downloadCsv(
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

  function exportMemberReport() {
    downloadCsv(
      "team-learning-progress.csv",
      [
        "Member Name",
        "Member Email",
        "Course",
        "Completed Lessons",
        "Total Lessons",
        "Progress Percentage",
        "Learning Status",
      ],
      filtered.map((item) => [
        item.member_name,
        item.member_email,
        item.course_title,
        item.completed_lessons,
        item.total_lessons,
        item.progress_percent,
        statusLabel(item.learning_status),
      ])
    );
  }

  function exportCourseReport() {
    downloadCsv(
      "team-course-performance.csv",
      [
        "Course",
        "Assigned Learners",
        "Completed Learners",
        "In Progress Learners",
        "Not Started Learners",
        "Average Progress Percentage",
        "Completion Rate Percentage",
      ],
      courseSummary.map((course) => [
        course.title,
        course.assigned,
        course.completed,
        course.inProgress,
        course.notStarted,
        course.averageProgress,
        course.completionRate,
      ])
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-9 w-9 animate-spin text-violet-700" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-2xl border bg-white p-8 text-center">
          <p className="text-red-600">{error}</p>
          <Link
            to="/learn/team-plan"
            className="mt-4 inline-block text-violet-700"
          >
            Back to My Team Plan
          </Link>
        </div>
      </div>
    );
  }

  const cards = [
    {
      title: "Total assignments",
      value: summary.total,
      icon: BookOpen,
      color: "text-violet-700",
    },
    {
      title: "Not started",
      value: summary.notStarted,
      icon: Clock,
      color: "text-slate-600",
    },
    {
      title: "In progress",
      value: summary.inProgress,
      icon: PlayCircle,
      color: "text-blue-600",
    },
    {
      title: "Completed",
      value: summary.completed,
      icon: CheckCircle2,
      color: "text-green-600",
    },
    {
      title: "Average progress",
      value: `${summary.average}%`,
      icon: TrendingUp,
      color: "text-violet-700",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      <section className="rounded-3xl bg-gradient-to-br from-[#32105f] via-[#58209b] to-[#7c3aed] p-6 text-white md:p-8">
        <Link
          to="/learn/team-plan"
          className="inline-flex items-center gap-2 text-sm text-violet-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Team Plan
        </Link>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Users className="h-8 w-8" />
          <h1 className="text-2xl font-bold md:text-3xl">
            Team Learning Analytics
          </h1>
        </div>

        <p className="mt-2 text-sm text-violet-100">
          Track user activity, learner engagement, course progress, and completed lessons.
        </p>
      </section>

      <nav
        aria-label="Team analytics sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
      >
        {(
          [
            { key: "activity", label: "User Activity", icon: Activity },
            { key: "courses", label: "Course Performance", icon: BarChart3 },
            { key: "progress", label: "Member Learning Progress", icon: BookOpen },
            { key: "adoption", label: "Adoption Funnel", icon: TrendingUp },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
                isActive
                  ? "bg-violet-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {activeTab === "activity" && <TeamUserActivityDashboard />}

      {activeTab === "adoption" && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Team Adoption Funnel
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              All-time learning adoption for your organization.
            </p>
          </div>

          {adoptionError ? (
            <p className="text-sm text-red-600">{adoptionError}</p>
          ) : !adoption ? (
            <div className="flex items-center gap-2 py-8 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading adoption data...
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-slate-100 p-5">
                  <p className="text-sm text-slate-600">Total licenses</p>
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    {adoption.total_licenses}
                  </p>
                </div>

                <div className="rounded-xl bg-violet-50 p-5">
                  <p className="text-sm text-slate-600">Adoption rate</p>
                  <p className="mt-2 text-3xl font-bold text-violet-700">
                    {adoption.adoption_rate}%
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-5">
                  <p className="text-sm text-slate-600">Not started</p>
                  <p className="mt-2 text-3xl font-bold text-amber-700">
                    {adoption.not_started}
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 p-5">
                  <p className="text-sm text-slate-600">Pending invitations</p>
                  <p className="mt-2 text-3xl font-bold text-blue-700">
                    {adoption.pending_invitations}
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                {adoption.stages.map((stage) => (
                  <div key={stage.key} className="space-y-2">

                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-800">
                        {stage.label}
                      </p>

                      <p className="text-sm font-semibold text-slate-700">
                        {stage.count} ({stage.percentage}%)
                      </p>
                    </div>

                    <div
                      role="progressbar"
                      aria-label={stage.label}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={stage.percentage}
                      className="h-3 overflow-hidden rounded-full bg-slate-100"
                    >
                      <div
                        className="h-full rounded-full bg-violet-600 transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, stage.percentage))}%`,
                        }}
                      />
                    </div>

                    {stage.key !== "invited" && (
                      <p className="text-xs text-slate-500">
                        Conversion from previous stage: {stage.conversion_rate}%
                      </p>
                    )}

                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}



      {activeTab !== "activity" && activeTab !== "adoption" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map((card) => (
            <div
              key={card.title}
              className="rounded-2xl border bg-white p-5 shadow-sm"
            >
              <card.icon className={`h-6 w-6 ${card.color}`} />
              <p className="mt-3 text-sm text-slate-500">{card.title}</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">
                {card.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {activeTab === "courses" && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">
            Course-wise team performance
          </h2>

          <button
            type="button"
            onClick={exportCourseReport}
            disabled={courseSummary.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-violet-700 px-4 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export Course CSV
          </button>
        </div>


        <p className="mt-1 text-sm text-slate-500">
          Compare learner progress and completion rates across courses.
        </p>

        {courseSummary.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No active course assignments available.
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {courseSummary.map((course) => (
              <div
                key={course.id}
                className="rounded-xl border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">
                    {course.title}
                  </h3>

                  <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700">
                    {course.completionRate}% completion
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    ["Assigned", course.assigned],
                    ["Completed", course.completed],
                    ["In progress", course.inProgress],
                    ["Not started", course.notStarted],
                    ["Avg. progress", `${course.averageProgress}%`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">{label}</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-slate-500">
                    Course completion rate
                  </span>
                  <span className="font-semibold">
                    {course.completionRate}%
                  </span>
                </div>

                <div
                  className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label={`${course.title} completion rate`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={course.completionRate}
                >
                  <div
                    className="h-full rounded-full bg-green-600 transition-all"
                    style={{ width: `${course.completionRate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {activeTab === "progress" && (
        <section className="rounded-2xl border bg-white p-5 shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">
            Member learning progress
          </h2>

          <button
            type="button"
            onClick={exportMemberReport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>


        <div className="mt-4 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search member or course"
              className="w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm"
            />
          </div>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border px-4 py-2.5 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="not_started">Not started</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No matching course assignments found.
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      {item.member_name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {item.member_email}
                    </p>
                    <p className="mt-2 text-sm font-medium">
                      {item.course_title}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      statusStyles[item.learning_status]
                    }`}
                  >
                    {statusLabel(item.learning_status)}
                  </span>
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-slate-500">
                    {item.completed_lessons} / {item.total_lessons} lessons
                  </span>
                  <span className="font-semibold">
                    {item.progress_percent}%
                  </span>
                </div>

                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-violet-600 transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, item.progress_percent))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );
}
