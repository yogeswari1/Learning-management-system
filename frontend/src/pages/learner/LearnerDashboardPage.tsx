import { useState } from "react";
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  FileCheck2,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KpiCard, type KpiMetricItem } from "@/components/ui/kpi-card";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { DEMO_PUBLIC_COURSES } from "@/data/demoPublicCourses";
import {
  computeEnrollmentStats,
  DEMO_LEARNING_ACTIVITY_SERIES,
  DEMO_WEEKLY_LEARNING_HOURS,
  getCourseMetaById,
} from "@/data/learnerDemoData";
import { formatRevenue, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

function WeeklyHoursBarChart() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 460;
  const height = 210;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxHours = Math.max(
    ...DEMO_WEEKLY_LEARNING_HOURS.map((d) => d.hours),
    4.5
  );
  const totalHours = DEMO_WEEKLY_LEARNING_HOURS.reduce(
    (sum, d) => sum + d.hours,
    0
  );
  const step = plotW / DEMO_WEEKLY_LEARNING_HOURS.length;
  const barW = Math.min(34, step * 0.56);
  const activeDay =
    hoveredIdx !== null ? DEMO_WEEKLY_LEARNING_HOURS[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[#64748B]">Weekly Total</span>
          <span className="font-bold text-[#171717] tabular-nums">
            {totalHours.toFixed(1)} hrs
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#6D28D9]">
          Target: 15.0 hrs / week
        </span>
      </div>

      <div className="relative">
        {activeDay && (
          <div className="pointer-events-none absolute top-1 right-2 z-10 rounded-md bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
            {activeDay.day}:{" "}
            <span className="font-semibold text-[#DDD6FE] tabular-nums">
              {activeDay.hours.toFixed(1)}h ({activeDay.modulesCompleted} modules)
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full"
          role="img"
          aria-label="Weekly Learning Hours bar chart"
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
                  stroke="#E2E8F0"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="10"
                >
                  {(maxHours * ratio).toFixed(1)}h
                </text>
              </g>
            );
          })}

          {DEMO_WEEKLY_LEARNING_HOURS.map((point, index) => {
            const barH = Math.max(4, (point.hours / maxHours) * plotH);
            const x = padLeft + index * step + (step - barW) / 2;
            const y = padTop + plotH - barH;
            const isActive = hoveredIdx === index || index === 5;
            return (
              <g
                key={point.day}
                onMouseEnter={() => setHoveredIdx(index)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx="6"
                  fill={isActive ? "#6D28D9" : "#C4B5FD"}
                />
                <text
                  x={x + barW / 2}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10"
                  fontWeight={hoveredIdx === index ? "700" : "500"}
                >
                  {point.day}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function LearningActivityChart() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 460;
  const height = 210;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxMinutes = Math.max(
    ...DEMO_LEARNING_ACTIVITY_SERIES.map((d) => d.minutes),
    700
  );
  const stepX = plotW / (DEMO_LEARNING_ACTIVITY_SERIES.length - 1);

  const coords = DEMO_LEARNING_ACTIVITY_SERIES.map((point, idx) => {
    const x = padLeft + idx * stepX;
    const y = padTop + plotH - (point.minutes / maxMinutes) * plotH;
    return { ...point, x, y };
  });

  const polylinePoints = coords.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints = `${padLeft},${padTop + plotH} ${polylinePoints} ${coords[coords.length - 1].x},${padTop + plotH}`;
  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[#64748B]">6-Week Study Sessions</span>
          <span className="font-bold text-[#171717] tabular-nums">
            {DEMO_LEARNING_ACTIVITY_SERIES.reduce((s, d) => s + d.sessions, 0)}{" "}
            sessions
          </span>
        </div>
        <span className="text-[11px] font-medium text-[#16A34A]">
          +22% steady pace
        </span>
      </div>

      <div className="relative">
        {activePoint && (
          <div className="pointer-events-none absolute top-1 right-2 z-10 rounded-md bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
            {activePoint.label}:{" "}
            <span className="font-semibold text-[#DDD6FE] tabular-nums">
              {activePoint.minutes} min · {activePoint.sessions} sessions
            </span>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full"
          role="img"
          aria-label="Learning Activity trend chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="learnerActivityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH * (1 - ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={ratio === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="10"
                >
                  {Math.round(maxMinutes * ratio)}m
                </text>
              </g>
            );
          })}

          <polygon points={areaPoints} fill="url(#learnerActivityFill)" />
          <polyline
            fill="none"
            stroke="#6D28D9"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />

          {coords.map((pt, index) => (
            <g
              key={pt.label}
              onMouseEnter={() => setHoveredIdx(index)}
              className="cursor-pointer"
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoveredIdx === index ? 6 : 4}
                fill="#FFFFFF"
                stroke="#6D28D9"
                strokeWidth="2.5"
              />
              <text
                x={pt.x}
                y={height - 10}
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontWeight={hoveredIdx === index ? "700" : "500"}
              >
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/** Protected Learner Portal home dashboard with KPIs, Continue Learning, interactive charts, and summaries. */
export function LearnerDashboardPage() {
  const { user } = useAuth();
  const {
    enrollments,
    assessments,
    certificates,
    notifications,
    kpis,
    enrollCourse,
    markNotificationRead,
  } = useLearnerDemo();

  const displayName = user?.full_name?.trim() || user?.email || "Learner";

  const kpiItems: KpiMetricItem[] = [
    {
      id: "enrolled-courses",
      label: "Enrolled Courses",
      value: String(kpis.enrolledCourses),
      caption: "Active demo enrollments",
      icon: BookOpen,
      badgeText: "Synced",
      badgeVariant: "brand",
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "in-progress-courses",
      label: "Courses In Progress",
      value: String(kpis.inProgressCourses),
      caption: "Currently studying modules",
      icon: PlayCircle,
      badgeText: "Active Track",
      badgeVariant: "warning",
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "completed-courses",
      label: "Completed Courses",
      value: String(kpis.completedCourses),
      caption: "100% modules finished",
      icon: CheckCircle2,
      badgeText: "On Pace",
      badgeVariant: "success",
      isAvailable: true,
      tone: "success",
    },
    {
      id: "learning-hours",
      label: "Learning Hours",
      value: `${kpis.learningHours}h`,
      caption: "Logged this week (+2.4h)",
      icon: Clock,
      badgeText: "+15% vs prior",
      badgeVariant: "brand",
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "avg-assessment-score",
      label: "Average Assessment Score",
      value:
        kpis.averageAssessmentScore !== null
          ? `${kpis.averageAssessmentScore}%`
          : "—",
      caption: "Across completed quizzes",
      icon: FileCheck2,
      badgeText: "Passing >= 70%",
      badgeVariant: "success",
      isAvailable: kpis.averageAssessmentScore !== null,
      tone: "success",
    },
    {
      id: "certificates-earned",
      label: "Certificates Earned",
      value: String(kpis.certificatesEarned),
      caption: "Verified demo credentials",
      icon: Award,
      badgeText: "Verified",
      badgeVariant: "brand",
      isAvailable: true,
      tone: "brand",
    },
  ];

  const continueLearningCards = enrollments
    .map((enrollment) => {
      const course = getCourseMetaById(enrollment.courseId);
      const stats = computeEnrollmentStats(enrollment);
      return course ? { enrollment, course, stats } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .filter((entry) => entry.stats.status === "in_progress")
    .slice(0, 3);

  const upcomingAssessments = assessments.filter(
    (item) => item.status === "available" || item.status === "upcoming"
  );

  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const recommendedCourses = DEMO_PUBLIC_COURSES.filter(
    (c) => !enrolledIds.has(c.id)
  ).slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Learner Portal"
        title="Learner Dashboard"
        description={`Welcome back, ${displayName} (${user?.email ?? "—"}). Resume active modules, track weekly hours, and complete assessments.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SampleDataBadge />
            <Link
              to="/learn/my-learning"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              My Learning
            </Link>
            <Link
              to="/learn/explore"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              <Compass className="size-4" />
              <span>Explore Courses</span>
            </Link>
          </div>
        }
      />

      {/* 6 KPI Cards */}
      <section aria-label="Learner KPI Summary">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpiItems.map((item) => (
            <KpiCard key={item.id} item={item} />
          ))}
        </div>
      </section>

      {/* Continue Learning Section */}
      <section aria-label="Continue Learning" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#171717]">
              Continue Learning
            </h2>
            <p className="text-xs text-[#64748B]">
              Pick up directly where you paused across in-progress courses.
            </p>
          </div>
          <Link
            to="/learn/my-learning"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:underline"
          >
            <span>All enrolled courses</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {continueLearningCards.map(({ enrollment, course, stats }) => (
            <Card
              key={course.id}
              className="flex flex-col overflow-hidden border-[#E2E8F0] bg-white py-0 transition-all hover:border-[#DDD6FE] hover:shadow-md"
            >
              <div className="relative aspect-video w-full overflow-hidden border-b border-[#E2E8F0]">
                <img
                  src={course.thumbnail_url ?? ""}
                  alt={course.title}
                  className="size-full object-cover"
                />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-[#171717]/85 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {enrollment.lastAccessedLabel}
                </span>
              </div>
              <CardContent className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="brand">{course.category}</Badge>
                    <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                      {stats.completedModules}/{stats.totalModules} modules
                    </span>
                  </div>
                  <h3 className="line-clamp-2 text-sm font-bold text-[#171717]">
                    {course.title}
                  </h3>
                  <ProgressBar value={stats.progressPct} />
                </div>
                <Link
                  to={`/learn/my-learning?course=${encodeURIComponent(course.id)}`}
                  className={cn(
                    buttonVariants({ variant: "default", size: "xs" }),
                    "w-full"
                  )}
                >
                  <PlayCircle className="size-3.5" />
                  <span>Continue Learning</span>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Learning Activity & Weekly Hours Charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Activity className="size-4 text-[#6D28D9]" />
                <span>Learning Activity</span>
              </CardTitle>
              <SampleDataBadge />
            </div>
            <CardDescription className="text-xs">
              Weekly study sessions and focused minutes over the last 6 weeks.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LearningActivityChart />
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <BarChart3 className="size-4 text-[#6D28D9]" />
                <span>Weekly Learning Hours</span>
              </CardTitle>
              <SampleDataBadge />
            </div>
            <CardDescription className="text-xs">
              Daily hours invested across active course modules this week.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WeeklyHoursBarChart />
          </CardContent>
        </Card>
      </div>

      {/* Bottom Summary Panels: Upcoming Assessments, Recent Certificates, Recommended, Recent Notifications */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Upcoming Assessments */}
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <FileCheck2 className="size-4 text-[#6D28D9]" />
                <span>Upcoming Assessments</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Pending quizzes and scheduled course evaluations.
              </CardDescription>
            </div>
            <Link
              to="/learn/assessments"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Open Assessments
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingAssessments.map((asm) => (
              <div
                key={asm.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={asm.status === "available" ? "brand" : "warning"}
                      className="text-[10px]"
                    >
                      {asm.status === "available" ? "Available" : "Upcoming"}
                    </Badge>
                    <span className="text-[11px] text-[#64748B]">
                      {asm.questions.length} Qs · {asm.durationMinutes} min
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-[#171717]">
                    {asm.title}
                  </p>
                  <p className="truncate text-[11px] text-[#64748B]">
                    {asm.courseTitle}
                  </p>
                </div>
                <Link
                  to={`/learn/assessments?start=${encodeURIComponent(asm.id)}`}
                  className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                >
                  {asm.status === "available" ? "Start" : "Preview"}
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recently Earned Certificates */}
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Award className="size-4 text-[#6D28D9]" />
                <span>Recently Earned Certificates</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Verified credentials issued upon 100% module completion.
              </CardDescription>
            </div>
            <Link
              to="/learn/certificates"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/60 p-3.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="text-[10px]">
                      {cert.status}
                    </Badge>
                    <span className="font-mono text-[11px] text-[#5B21B6]">
                      {cert.certificateCode}
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-[#171717]">
                    {cert.courseTitle}
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Issued {formatShortDate(cert.issuedAt)} · Score{" "}
                    {cert.scorePct}%
                  </p>
                </div>
                <Link
                  to="/learn/certificates"
                  className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                >
                  Open Vault
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recommended Courses */}
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Sparkles className="size-4 text-[#6D28D9]" />
                <span>Recommended Courses</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Suggested next programs matching your active stack.
              </CardDescription>
            </div>
            <Link
              to="/learn/explore"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Browse Catalog
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recommendedCourses.map((course) => (
              <div
                key={course.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={course.thumbnail_url ?? ""}
                    alt={course.title}
                    className="h-12 w-20 shrink-0 rounded-md border border-[#E2E8F0] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#171717]">
                      {course.title}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {course.category} · {course.level} ·{" "}
                      {formatRevenue(course.price, course.currency) ?? "—"}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => enrollCourse(course.id)}
                >
                  Enroll Now
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recent Notifications */}
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Bell className="size-4 text-[#6D28D9]" />
                <span>Recent Notifications</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Course reminders, certificates, and billing updates.
              </CardDescription>
            </div>
            <Link
              to="/learn/notifications"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              All Alerts
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notifications.slice(0, 3).map((notif) => (
              <Link
                key={notif.id}
                to={notif.actionPath}
                onClick={() => markNotificationRead(notif.id)}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-colors hover:border-[#DDD6FE] hover:bg-white"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {notif.category}
                    </Badge>
                    <span className="text-[11px] text-[#64748B]">
                      {notif.timeLabel}
                    </span>
                  </div>
                  <p className="truncate text-xs font-bold text-[#171717]">
                    {notif.title}
                  </p>
                  <p className="line-clamp-1 text-[11px] text-[#64748B]">
                    {notif.message}
                  </p>
                </div>
                {!notif.read && (
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-[#6D28D9]" />
                )}
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
