import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  FileCheck2,
  Map,
  PlayCircle,
  ShieldAlert,
  Target,
} from "lucide-react";
import { Link } from "react-router-dom";

import { EmployeeAnalyticsCharts } from "@/components/learner/EmployeeAnalyticsCharts";
import { EmployeeUpcomingDeadlines } from "@/components/learner/EmployeeUpcomingDeadlines";
import { EmployeeWeeklyLearningGoalsCard } from "@/components/learner/EmployeeWeeklyLearningGoalsCard";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { getCourseThumbnailUrl } from "@/lib/course-thumbnails";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { authenticatedFetch } from "@/lib/api";
import { fetchLearnerMyLearning, type MyLearningRecord } from "@/lib/my-learning-api";
import { cn } from "@/lib/utils";

export function EmployeeDashboardPage() {
  const { user } = useAuth();
  const { assessments, certificates } = useLearnerDemo();
  const { organization, assignedCourses, mandatoryTraining, learningPaths, loading } =
    useEmployeeDashboard();
  const [myLearning, setMyLearning] = useState<MyLearningRecord[]>([]);
  const [recommendedPlan, setRecommendedPlan] = useState<
    Array<{ id: string; title: string; category: string; level: string; duration_label: string }>
  >([]);
  const [weeklyStats, setWeeklyStats] = useState({
    completedHours: 0,
    completionPct: 0,
  });

  useEffect(() => {
    const controller = new AbortController();
    fetchLearnerMyLearning(controller.signal)
      .then(setMyLearning)
      .catch(() => {});

    authenticatedFetch("/api/v1/organizations/employee/goals/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.weekly_summary) {
          setWeeklyStats({
            completedHours: d.weekly_summary.completed_hours ?? 0,
            completionPct: d.weekly_summary.completion_pct ?? 0,
          });
        }
      })
      .catch(() => {});

    authenticatedFetch("/api/v1/organizations/employee/hub/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.personalized_plan) setRecommendedPlan(d.personalized_plan);
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  const displayName = user?.full_name?.trim() || "HRX Employee";
  const inProgressCount = assignedCourses.filter((c) => c.status === "In Progress").length;
  const completedCourses = assignedCourses.filter((c) => c.status === "Completed");
  const selfEnrolledCourses = myLearning.filter((r) => r.enrollment_type === "self_enrolled");
  const pendingCount = assignedCourses.filter((c) => c.status !== "Completed").length;

  const pendingAssessments = assessments.filter((a) => a.status !== "completed");
  const trainingCompletionPct =
    assignedCourses.length > 0
      ? Math.round(
          assignedCourses.reduce((acc, c) => acc + (c.progress_pct || 0), 0) /
            assignedCourses.length
        )
      : 0;

  const overviewCards = [
    { label: "Total Assigned", value: String(assignedCourses.length), icon: Briefcase, tone: "text-[#6D28D9]", to: "/learn/assigned-courses" },
    { label: "Mandatory Training", value: String(mandatoryTraining.length), icon: ShieldAlert, tone: "text-red-600", to: "/learn/mandatory-training" },
    { label: "Self-Enrolled", value: String(selfEnrolledCourses.length), icon: BookOpen, tone: "text-indigo-600", to: "/learn/my-learning" },
    { label: "In Progress", value: String(inProgressCount), icon: PlayCircle, tone: "text-blue-600", to: "/learn/my-learning" },
    { label: "Completed", value: String(completedCourses.length), icon: CheckCircle2, tone: "text-emerald-600", to: "/learn/my-learning" },
    { label: "Pending Assessments", value: String(pendingAssessments.length), icon: FileCheck2, tone: "text-amber-600", to: "/learn/assessments" },
    { label: "Learning Hours", value: `${weeklyStats.completedHours}h`, icon: Clock, tone: "text-[#6D28D9]", to: "/learn/progress" },
    { label: "Weekly Goal", value: `${weeklyStats.completionPct}%`, icon: Target, tone: "text-emerald-600", to: "/learn/learning-goals" },
    { label: "Training Completion", value: `${trainingCompletionPct}%`, icon: Award, tone: "text-[#6D28D9]", to: "/learn/progress" },
    { label: "Upcoming Deadlines", value: String(pendingCount), icon: Clock, tone: "text-amber-600", to: "/learn/learning-calendar" },
  ];

  return (
    <div className="space-y-6 pb-8">
      {/* Corporate Employee Welcome Header */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-[#6D28D9] text-white">
              {organization?.name || "HRX Technologies"}
            </Badge>
            <Badge variant="outline" className="capitalize">
              {organization?.role || "Employee"} · Enterprise Learning
            </Badge>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#171717] sm:text-2xl dark:text-white">
            Welcome back, {displayName}
          </h1>
          <p className="text-xs text-[#64748B] sm:text-sm">
            {pendingCount} pending assigned {pendingCount === 1 ? "course" : "courses"} ·{" "}
            {completedCourses.length} completed · {weeklyStats.completedHours}h logged this week
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/learn/my-learning"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
          >
            <BookOpen className="size-4" />
            My Learning
          </Link>
          <Link
            to="/learn/learning-paths"
            className={cn(buttonVariants({ variant: "default", size: "sm" }), "gap-1.5")}
          >
            <Map className="size-4" />
            Learning Paths
          </Link>
        </div>
      </section>

      {/* Continue Learning (4-6 enrolled courses with thumbnails) */}
      {assignedCourses.length > 0 && (
        <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
              <PlayCircle className="size-4 text-[#6D28D9]" />
              Continue Learning
            </CardTitle>
            <Link to="/learn/my-learning" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              My Learning
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {assignedCourses.slice(0, 6).map((course) => (
                <div
                  key={`cl-${course.course_id}`}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    <CourseThumbnail
                      src={getCourseThumbnailUrl(course.title, course.thumbnail_url, course.category)}
                      alt={course.title}
                      className="h-32 w-full"
                    />
                    <div className="space-y-2 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#6D28D9]">{course.category}</span>
                        <Badge variant={course.status === "Completed" ? "success" : "brand"}>
                          {course.status}
                        </Badge>
                      </div>
                      <h3 className="line-clamp-2 text-sm font-bold text-[#171717] dark:text-white">
                        {course.title}
                      </h3>
                      <p className="text-[11px] text-[#64748B]">{course.instructor_name}</p>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#64748B]">Completion</span>
                          <span className="font-bold text-[#171717] dark:text-white">{course.progress_pct}%</span>
                        </div>
                        <ProgressBar value={course.progress_pct} />
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-[#F1F5F9] px-3.5 py-2.5 dark:border-slate-800">
                    <Link
                      to={`/learn/courses/${encodeURIComponent(course.course_id)}/play`}
                      className={cn(buttonVariants({ variant: "default", size: "xs" }), "w-full gap-1.5")}
                    >
                      <PlayCircle className="size-3.5" />
                      {course.progress_pct > 0 ? "Continue Learning" : "Start Learning"}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 10 Clickable Employee Overview Cards */}
      <section aria-label="Employee overview metrics" className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {overviewCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.to} className="block">
              <Card className="h-full border-[#E2E8F0] bg-white shadow-xs transition-all hover:border-[#DDD6FE] hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <CardContent className="p-2.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[10px] font-semibold text-[#64748B]">{card.label}</span>
                    <Icon className={cn("size-3.5 shrink-0", card.tone)} />
                  </div>
                  <p className="mt-1 text-base font-bold text-[#171717] dark:text-white">
                    {loading ? "—" : card.value}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </section>

      {/* Upcoming Deadlines & Weekly Learning Goals */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <EmployeeUpcomingDeadlines assignedCourses={assignedCourses} />
        </div>
        <div className="lg:col-span-5">
          <EmployeeWeeklyLearningGoalsCard />
        </div>
      </div>

      {/* Employee Analytics & Graphs */}
      <EmployeeAnalyticsCharts
        assignedCourses={assignedCourses}
        mandatoryTraining={mandatoryTraining}
        myLearning={myLearning}
        weeklyStats={weeklyStats}
      />

      {/* Company Assigned Courses */}
      <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
            <Briefcase className="size-4 text-[#6D28D9]" />
            Company Assigned Courses
          </CardTitle>
          <Link to="/learn/assigned-courses" className="text-xs font-semibold text-[#6D28D9] hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {assignedCourses.length === 0 ? (
            <p className="text-xs text-[#64748B]">No company courses assigned yet.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {assignedCourses.slice(0, 6).map((course) => (
                <div
                  key={course.assignment_id || course.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 p-4 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={course.is_mandatory ? "destructive" : "outline"}>
                        {course.is_mandatory ? (
                          <span className="flex items-center gap-1">
                            <ShieldAlert className="size-3" />
                            Mandatory
                          </span>
                        ) : (
                          "Optional"
                        )}
                      </Badge>
                      <Badge variant={course.status === "Completed" ? "success" : "brand"}>
                        {course.status}
                      </Badge>
                    </div>
                    <h3 className="line-clamp-2 text-sm font-bold text-[#171717] dark:text-white">
                      {course.title}
                    </h3>
                    {course.due_date && (
                      <p className="text-[11px] font-medium text-[#B45309]">Due: {course.due_date}</p>
                    )}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-[#64748B]">Progress</span>
                        <span className="font-bold text-[#171717] dark:text-white">{course.progress_pct}%</span>
                      </div>
                      <ProgressBar value={course.progress_pct} />
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <Link
                      to={`/learn/courses/${encodeURIComponent(course.course_id)}/play`}
                      className={cn(buttonVariants({ variant: "default", size: "xs" }), "gap-1")}
                    >
                      <PlayCircle className="size-3.5" />
                      {course.progress_pct > 0 ? "Continue Learning" : "Start Learning"}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Self-Enrolled Courses & Completed Learning */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
              <BookOpen className="size-4 text-[#6D28D9]" />
              Self-Enrolled Courses
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {selfEnrolledCourses.length === 0 ? (
              <p className="text-xs text-[#64748B]">No independent self-enrolled courses.</p>
            ) : (
              selfEnrolledCourses.slice(0, 4).map((c) => (
                <div
                  key={c.course_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#171717] dark:text-white">{c.course_title}</p>
                    <p className="text-[11px] text-[#64748B]">{Math.round(c.progress_percent || 0)}% complete</p>
                  </div>
                  <Link
                    to={`/learn/courses/${encodeURIComponent(c.course_id)}/play`}
                    className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                  >
                    Continue
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
              <Award className="size-4 text-emerald-600" />
              Completed Learning & Learning Paths
            </CardTitle>
            <Link to="/learn/certificates" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              Certificates
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {learningPaths.slice(0, 3).map((lp) => (
              <div key={lp.id} className="space-y-1 rounded-xl border border-[#F1F5F9] p-3 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#171717] dark:text-white">{lp.title}</span>
                  <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                </div>
                <ProgressBar value={lp.progress_pct} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Recommended Courses (non-enrolled skill/role suggestions) */}
      {recommendedPlan.length > 0 && (
        <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
              <Map className="size-4 text-[#6D28D9]" />
              Recommended Courses for Your Role
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recommendedPlan.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col justify-between overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/60 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    <CourseThumbnail
                      src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                      alt={c.title}
                      className="h-28 w-full"
                    />
                    <div className="space-y-1.5 p-3">
                      <Badge variant="outline">{c.category}</Badge>
                      <h3 className="line-clamp-2 text-xs font-bold text-[#171717] dark:text-white">
                        {c.title}
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        {c.level} · {c.duration_label}
                      </p>
                    </div>
                  </div>
                  <div className="px-3 pb-3">
                    <Link
                      to={`/learn/courses/${encodeURIComponent(c.id)}`}
                      className={cn(buttonVariants({ variant: "outline", size: "xs" }), "w-full")}
                    >
                      View Course
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upcoming Assessments & Recently Earned Certificates */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
              <FileCheck2 className="size-4 text-amber-600" />
              Upcoming Assessments
            </CardTitle>
            <Link to="/learn/assessments" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pendingAssessments.length === 0 ? (
              <p className="text-xs text-[#64748B]">No pending assessments.</p>
            ) : (
              pendingAssessments.slice(0, 3).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#171717] dark:text-white">{a.title}</p>
                    <p className="text-[11px] text-[#64748B]">{a.courseTitle}</p>
                  </div>
                  <Link
                    to="/learn/assessments"
                    className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                  >
                    Start
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
              <Award className="size-4 text-emerald-600" />
              Recently Earned Certificates
            </CardTitle>
            <Link to="/learn/certificates" className="text-xs font-semibold text-[#6D28D9] hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {certificates.length === 0 ? (
              <p className="text-xs text-[#64748B]">Complete a course to earn your first certificate.</p>
            ) : (
              certificates.slice(0, 3).map((cert) => (
                <div
                  key={cert.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#171717] dark:text-white">{cert.courseTitle}</p>
                    <p className="text-[11px] text-[#64748B]">Issued {cert.issuedAt}</p>
                  </div>
                  <Link
                    to="/learn/certificates"
                    className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                  >
                    View
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
