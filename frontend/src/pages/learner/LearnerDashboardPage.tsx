import { useEffect, useState } from "react";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  FileCheck2,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";

import { CourseCard } from "@/components/shared/CourseCard";
import { CourseCarousel } from "@/components/shared/CourseCarousel";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  computeEnrollmentStats,
  DEMO_LEARNING_ACTIVITY_SERIES,
  DEMO_WEEKLY_LEARNING_HOURS,
} from "@/data/learnerDemoData";
import { formatShortDate } from "@/lib/formatters";
import { authenticatedFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  DEFAULT_COURSE_THUMBNAIL,
  getCourseThumbnailUrl,
} from "@/lib/course-thumbnails";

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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return (name.slice(0, 2) || "LR").toUpperCase();
}

/** Learner Home with welcome banner, horizontal course carousels, compact summary, and upcoming tasks. */
export function LearnerDashboardPage() {
  const { user } = useAuth();
  const {
    enrollments,
    wishlistIds,
    cartIds,
    assessments,
    certificates,
    notifications,
    kpis,
    addToCart,
    toggleWishlist,
    markNotificationRead,
  } = useLearnerDemo();
  const { courses: demoStoreCourses, assignments, submissions } =
    useDemoPlatformStore();

  const learnerEmail = user?.email ?? "demo.learner@hrxlms.com";
  const displayName = user?.full_name?.trim() || user?.email || "Learner";
  const [employeeData, setEmployeeData] = useState<{
    is_employee: boolean;
    organization?: { id: string; name: string; role: string };
    assigned_courses?: Array<{
      id: string;
      title: string;
      category: string;
      instructor_name: string;
      thumbnail_url: string;
      duration_label: string;
      progress_pct: number;
      status: string;
      due_date: string;
    }>;
    mandatory_training?: Array<{
      id: string;
      title: string;
      mandatory: boolean;
      status: string;
      due_date: string;
      progress_pct: number;
      course_id: string | null;
    }>;
    learning_paths?: Array<{
      id: string;
      title: string;
      courses_count: number;
      progress_pct: number;
    }>;
  } | null>(null);

  useEffect(() => {
    authenticatedFetch("/api/v1/organizations/employee/dashboard/")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.is_employee) setEmployeeData(data);
      })
      .catch(() => {});
  }, []);
  const initials = getInitials(displayName);

  const upcomingAssignments = assignments
    .filter((a) => a.status !== "draft")
    .map((assignment) => {
      const sub = submissions.find(
        (s) =>
          s.assignmentId === assignment.id &&
          s.learnerEmail.toLowerCase() === learnerEmail.toLowerCase()
      );
      return { assignment, sub };
    })
    .slice(0, 4);

  const kpiItems: KpiMetricItem[] = [
    {
      id: "enrolled-courses",
      label: "Enrolled Courses",
      value: String(kpis.enrolledCourses),
      caption: "Active enrollments",
      icon: BookOpen,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "in-progress-courses",
      label: "Courses In Progress",
      value: String(kpis.inProgressCourses),
      caption: "Currently studying",
      icon: PlayCircle,
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "completed-courses",
      label: "Completed Courses",
      value: String(kpis.completedCourses),
      caption: "100% finished",
      icon: CheckCircle2,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "learning-hours",
      label: "Learning Hours",
      value: `${kpis.learningHours}h`,
      caption: "This week (+2.4h)",
      icon: Clock,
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
      caption: "Completed quizzes",
      icon: FileCheck2,
      isAvailable: kpis.averageAssessmentScore !== null,
      tone: "success",
    },
    {
      id: "certificates-earned",
      label: "Certificates Earned",
      value: String(kpis.certificatesEarned),
      caption: "Verified credentials",
      icon: Award,
      isAvailable: true,
      tone: "brand",
    },
  ];

  const publishedCourses = demoStoreCourses.filter(
    (c) => c.status === "published"
  );

  const continueLearningCards = enrollments
    .map((enrollment) => {
      const course = demoStoreCourses.find((c) => c.id === enrollment.courseId);
      const stats = computeEnrollmentStats(enrollment);
      return course ? { enrollment, course, stats } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .filter((entry) => entry.stats.status !== "completed");

  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const wishlistSet = new Set(wishlistIds);
  const cartSet = new Set(cartIds);

  const recommendedCourses = publishedCourses.filter(
    (c) => !enrolledIds.has(c.id)
  ).slice(0, 8);
  const trendingCourses = publishedCourses.filter((c) => c.is_trending);
  const popularCourses = [...publishedCourses]
    .sort((a, b) => (b.enrollments_count ?? 0) - (a.enrollments_count ?? 0))
    .slice(0, 8);

  const whatToLearnNext =
    recommendedCourses[0] ?? publishedCourses[0];
  const upcomingAssessments = assessments.filter(
    (item) => item.status === "available" || item.status === "upcoming"
  );

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Learner Dashboard</h1>

      {/* 1. Compact Learner Welcome Header */}
      <section
        aria-label="Learner welcome"
        className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5 lg:flex-row lg:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-sm font-extrabold text-white shadow-xs sm:size-12 sm:text-base">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold tracking-tight text-[#171717] sm:text-xl">
              Welcome back, {displayName}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm">
              {continueLearningCards.length > 0
                ? `You have ${continueLearningCards.length} active courses and ${upcomingAssignments.filter((a) => !a.sub).length} pending assignments.`
                : "Discover expert-led courses and build your next technical milestone."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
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
      </section>

      {/* 2. Continue Learning Carousel */}
      {continueLearningCards.length > 0 && (
        <CourseCarousel
          title="Continue Learning"
          subtitle="Pick up right where you left off in the Course Player."
          viewAllTo="/learn/my-learning"
          viewAllLabel="My learning"
          ariaLabel="Continue Learning"
        >
          {continueLearningCards.map(({ enrollment, course, stats }) => (
            <CourseCard
              key={course.id}
              variant="enrolled"
              course={course}
              to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
              secondaryTo={`/learn/courses/${encodeURIComponent(course.id)}`}
              secondaryLabel="Details"
              badgeText={enrollment.lastAccessedLabel}
              progressPct={stats.progressPct}
              completedLessons={stats.completedModules}
              totalLessons={stats.totalModules}
              ctaLabel="Continue"
            />
          ))}
        </CourseCarousel>
      )}

      {/* 4. What to learn next */}
      {whatToLearnNext && (
        <section aria-label="What to learn next" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#171717] sm:text-lg">
                What to learn next
              </h2>
              <p className="text-xs text-[#64748B]">
                Personalized pick based on your active engineering skill track.
              </p>
            </div>
            <Link
              to="/learn/explore"
              className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
            >
              Explore tracks
            </Link>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#DDD6FE] bg-gradient-to-r from-[#F5F3FF] via-white to-white p-4">
            <div className="grid items-center gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <Link
                  to={`/learn/courses/${encodeURIComponent(whatToLearnNext.id)}`}
                  className="block overflow-hidden rounded-xl border border-[#E2E8F0]"
                >
                  <CourseThumbnail
                    src={whatToLearnNext.thumbnail_url}
                    alt={whatToLearnNext.title}
                    className="aspect-video w-full"
                    iconClassName="size-8"
                  />
                </Link>
              </div>
              <div className="space-y-2 md:col-span-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="brand">
                    <Sparkles className="size-3" />
                    Recommended Next
                  </Badge>
                  <span className="text-xs font-semibold text-[#6D28D9]">
                    {whatToLearnNext.category} · {whatToLearnNext.level}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#171717] sm:text-lg">
                  {whatToLearnNext.title}
                </h3>
                <p className="line-clamp-2 text-xs text-[#64748B] sm:text-sm">
                  {whatToLearnNext.description}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={`/learn/courses/${encodeURIComponent(whatToLearnNext.id)}`}
                    className={cn(
                      buttonVariants({ variant: "default", size: "sm" })
                    )}
                  >
                    View Course Details
                  </Link>
                  <span className="text-xs font-medium text-[#64748B]">
                    {whatToLearnNext.duration_label} · Rating{" "}
                    {whatToLearnNext.rating?.toFixed(1) ?? "4.8"} (
                    {whatToLearnNext.reviews_count ?? 120})
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Recommended for You Carousel */}
      <CourseCarousel
        title="Recommended for You"
        subtitle="Curated programs aligned with your completed modules and career path."
        viewAllTo="/learn/explore"
        ariaLabel="Recommended Courses"
      >
        {recommendedCourses.map((course) => (
          <CourseCard
            key={course.id}
            variant="catalog"
            course={course}
            to={`/learn/courses/${encodeURIComponent(course.id)}`}
            isEnrolled={enrolledIds.has(course.id)}
            {...(!employeeData?.is_employee
              ? {
                  isWishlisted: wishlistSet.has(course.id),
                  isInCart: cartSet.has(course.id),
                  onAddToCart: addToCart,
                  onToggleWishlist: toggleWishlist,
                }
              : {})}
          />
        ))}
      </CourseCarousel>

      {/* 6. Trending Courses Carousel */}
      <CourseCarousel
        title="Trending Courses"
        subtitle="Top engineering courses gaining momentum across teams this week."
        viewAllTo="/learn/explore?sort=popular"
        ariaLabel="Trending Courses"
      >
        {trendingCourses.map((course) => (
          <CourseCard
            key={course.id}
            variant="catalog"
            course={course}
            badgeText="Trending"
            to={`/learn/courses/${encodeURIComponent(course.id)}`}
            isEnrolled={enrolledIds.has(course.id)}
            {...(!employeeData?.is_employee
              ? {
                  isWishlisted: wishlistSet.has(course.id),
                  isInCart: cartSet.has(course.id),
                  onAddToCart: addToCart,
                  onToggleWishlist: toggleWishlist,
                }
              : {})}
          />
        ))}
      </CourseCarousel>

      {/* 6. Popular Courses Carousel */}
      <CourseCarousel
        title="Popular Courses"
        subtitle="Most-enrolled and highest-rated courses across the HRX catalog."
        viewAllTo="/learn/explore?sort=highest_rated"
        ariaLabel="Popular Courses"
      >
        {popularCourses.map((course, idx) => (
          <CourseCard
            key={course.id}
            variant="catalog"
            course={course}
            rankIndex={idx + 1}
            to={`/learn/courses/${encodeURIComponent(course.id)}`}
            isEnrolled={enrolledIds.has(course.id)}
            {...(!employeeData?.is_employee
              ? {
                  isWishlisted: wishlistSet.has(course.id),
                  isInCart: cartSet.has(course.id),
                  onAddToCart: addToCart,
                  onToggleWishlist: toggleWishlist,
                }
              : {})}
          />
        ))}
      </CourseCarousel>

      {/* 7. My Learning Summary (Placed Immediately Below Popular Courses) */}
      <section aria-label="My Learning summary" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight text-[#171717]">
            My Learning Summary
          </h2>
          <Link
            to="/learn/progress"
            className="text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
          >
            Detailed progress
          </Link>
        </div>

        <KpiCardGrid
          items={kpiItems}
          columns={6}
          ariaLabel="Learner KPI Summary"
        />
      </section>

      {/* 8. Study Pace Analytics */}
      <section aria-label="Learning activity analytics" className="space-y-4">
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Activity className="size-4 text-[#6D28D9]" />
                <span>Learning Activity</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Study sessions and focused minutes over the last 6 weeks.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LearningActivityChart />
            </CardContent>
          </Card>

      {employeeData?.is_employee && (
        <section aria-label="Enterprise Employee Learning" className="space-y-5">
          <Card className="border-[#DDD6FE] bg-[#F5F3FF]/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#6D28D9] text-white">
                    {employeeData.organization?.name ?? "HRX Technologies"}
                  </Badge>
                  <Badge variant="secondary">Employee</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#171717]">
                  Enterprise Learning Workspace · {employeeData.assigned_courses?.length ?? 0} Assigned Courses ·{" "}
                  {employeeData.mandatory_training?.length ?? 0} Mandatory Trainings
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/learn/courses" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Browse Catalog
                </Link>
              </div>
            </CardContent>
          </Card>

          {(employeeData.assigned_courses?.length ?? 0) > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#171717]">Company Assigned Courses</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {employeeData.assigned_courses?.map((c) => (
                  <Card key={c.id} className="overflow-hidden border-[#E2E8F0] py-0 shadow-sm">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#1E1B4B]">
                      <img
                        src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                        alt={c.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                          }
                        }}
                        className="size-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#6D28D9]/80 via-[#4C1D95]/75 to-[#1E1B4B]/90 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {c.category}
                          </span>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6D28D9] shadow-xs">
                              {c.status}
                            </span>
                            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white">
                              <PlayCircle className="size-5" />
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-white">
                            {c.title}
                          </h3>
                          <div className="h-1 w-10 rounded-full bg-[#38BDF8]" />
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            HRX LMS · ENTERPRISE LEARNING
                          </p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="space-y-2 p-4">
                      <p className="text-xs text-[#64748B]">
                        {c.instructor_name} · {c.duration_label} · Due {c.due_date}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${c.progress_pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-[#64748B]">{c.progress_pct}% complete</span>
                        <Link
                          to={`/learn/courses/${c.id}`}
                          className={buttonVariants({ size: "xs", className: "bg-[#6D28D9] text-white" })}
                        >
                          Learn
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mandatory Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.mandatory_training?.map((mt) => (
                  <div key={mt.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171717]">{mt.title}</span>
                        <Badge variant="destructive" className="text-[10px]">Mandatory</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Due {mt.due_date} · {mt.progress_pct}% complete</p>
                    </div>
                    <Badge variant={mt.status === "Completed" ? "success" : "secondary"}>{mt.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Learning Paths</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.learning_paths?.map((lp) => (
                  <div key={lp.id} className="space-y-1 rounded-lg border border-[#F1F5F9] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717]">{lp.title}</span>
                      <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${lp.progress_pct}%` }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <BarChart3 className="size-4 text-[#6D28D9]" />
                <span>Weekly Learning Hours</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Daily hours invested across active course modules this week.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WeeklyHoursBarChart />
            </CardContent>
          </Card>

      {employeeData?.is_employee && (
        <section aria-label="Enterprise Employee Learning" className="space-y-5">
          <Card className="border-[#DDD6FE] bg-[#F5F3FF]/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#6D28D9] text-white">
                    {employeeData.organization?.name ?? "HRX Technologies"}
                  </Badge>
                  <Badge variant="secondary">Employee</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#171717]">
                  Enterprise Learning Workspace · {employeeData.assigned_courses?.length ?? 0} Assigned Courses ·{" "}
                  {employeeData.mandatory_training?.length ?? 0} Mandatory Trainings
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/learn/courses" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Browse Catalog
                </Link>
              </div>
            </CardContent>
          </Card>

          {(employeeData.assigned_courses?.length ?? 0) > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#171717]">Company Assigned Courses</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {employeeData.assigned_courses?.map((c) => (
                  <Card key={c.id} className="overflow-hidden border-[#E2E8F0] py-0 shadow-sm">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#1E1B4B]">
                      <img
                        src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                        alt={c.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                          }
                        }}
                        className="size-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#6D28D9]/80 via-[#4C1D95]/75 to-[#1E1B4B]/90 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {c.category}
                          </span>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6D28D9] shadow-xs">
                              {c.status}
                            </span>
                            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white">
                              <PlayCircle className="size-5" />
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-white">
                            {c.title}
                          </h3>
                          <div className="h-1 w-10 rounded-full bg-[#38BDF8]" />
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            HRX LMS · ENTERPRISE LEARNING
                          </p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="space-y-2 p-4">
                      <p className="text-xs text-[#64748B]">
                        {c.instructor_name} · {c.duration_label} · Due {c.due_date}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${c.progress_pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-[#64748B]">{c.progress_pct}% complete</span>
                        <Link
                          to={`/learn/courses/${c.id}`}
                          className={buttonVariants({ size: "xs", className: "bg-[#6D28D9] text-white" })}
                        >
                          Learn
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mandatory Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.mandatory_training?.map((mt) => (
                  <div key={mt.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171717]">{mt.title}</span>
                        <Badge variant="destructive" className="text-[10px]">Mandatory</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Due {mt.due_date} · {mt.progress_pct}% complete</p>
                    </div>
                    <Badge variant={mt.status === "Completed" ? "success" : "secondary"}>{mt.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Learning Paths</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.learning_paths?.map((lp) => (
                  <div key={lp.id} className="space-y-1 rounded-lg border border-[#F1F5F9] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717]">{lp.title}</span>
                      <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${lp.progress_pct}%` }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}
        </div>
      </section>

      {/* 8. Upcoming Assignments, Assessments, Certificates & Notifications */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <ClipboardList className="size-4 text-[#6D28D9]" />
                <span>Upcoming Assignments</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Coursework deliverables, due dates, and feedback status.
              </CardDescription>
            </div>
            <Link
              to="/learn/assignments"
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Open Assignments
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingAssignments.map(({ assignment, sub }) => (
              <div
                key={assignment.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        sub?.status === "graded"
                          ? "success"
                          : sub
                            ? "brand"
                            : "warning"
                      }
                      className="text-[10px]"
                    >
                      {sub?.status === "graded"
                        ? `Graded (${sub.marks}/${assignment.maxMarks})`
                        : sub
                          ? "Submitted"
                          : "Pending"}
                    </Badge>
                    <span className="text-[11px] text-[#64748B]">
                      Due {formatShortDate(assignment.dueDate)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-[#171717]">
                    {assignment.title}
                  </p>
                  <p className="truncate text-[11px] text-[#64748B]">
                    {assignment.courseTitle}
                  </p>
                </div>
                <Link
                  to="/learn/assignments"
                  className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                >
                  {sub ? "View" : "Submit"}
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>

      {employeeData?.is_employee && (
        <section aria-label="Enterprise Employee Learning" className="space-y-5">
          <Card className="border-[#DDD6FE] bg-[#F5F3FF]/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#6D28D9] text-white">
                    {employeeData.organization?.name ?? "HRX Technologies"}
                  </Badge>
                  <Badge variant="secondary">Employee</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#171717]">
                  Enterprise Learning Workspace · {employeeData.assigned_courses?.length ?? 0} Assigned Courses ·{" "}
                  {employeeData.mandatory_training?.length ?? 0} Mandatory Trainings
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/learn/courses" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Browse Catalog
                </Link>
              </div>
            </CardContent>
          </Card>

          {(employeeData.assigned_courses?.length ?? 0) > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#171717]">Company Assigned Courses</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {employeeData.assigned_courses?.map((c) => (
                  <Card key={c.id} className="overflow-hidden border-[#E2E8F0] py-0 shadow-sm">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#1E1B4B]">
                      <img
                        src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                        alt={c.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                          }
                        }}
                        className="size-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#6D28D9]/80 via-[#4C1D95]/75 to-[#1E1B4B]/90 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {c.category}
                          </span>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6D28D9] shadow-xs">
                              {c.status}
                            </span>
                            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white">
                              <PlayCircle className="size-5" />
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-white">
                            {c.title}
                          </h3>
                          <div className="h-1 w-10 rounded-full bg-[#38BDF8]" />
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            HRX LMS · ENTERPRISE LEARNING
                          </p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="space-y-2 p-4">
                      <p className="text-xs text-[#64748B]">
                        {c.instructor_name} · {c.duration_label} · Due {c.due_date}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${c.progress_pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-[#64748B]">{c.progress_pct}% complete</span>
                        <Link
                          to={`/learn/courses/${c.id}`}
                          className={buttonVariants({ size: "xs", className: "bg-[#6D28D9] text-white" })}
                        >
                          Learn
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mandatory Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.mandatory_training?.map((mt) => (
                  <div key={mt.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171717]">{mt.title}</span>
                        <Badge variant="destructive" className="text-[10px]">Mandatory</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Due {mt.due_date} · {mt.progress_pct}% complete</p>
                    </div>
                    <Badge variant={mt.status === "Completed" ? "success" : "secondary"}>{mt.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Learning Paths</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.learning_paths?.map((lp) => (
                  <div key={lp.id} className="space-y-1 rounded-lg border border-[#F1F5F9] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717]">{lp.title}</span>
                      <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${lp.progress_pct}%` }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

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

      {employeeData?.is_employee && (
        <section aria-label="Enterprise Employee Learning" className="space-y-5">
          <Card className="border-[#DDD6FE] bg-[#F5F3FF]/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#6D28D9] text-white">
                    {employeeData.organization?.name ?? "HRX Technologies"}
                  </Badge>
                  <Badge variant="secondary">Employee</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#171717]">
                  Enterprise Learning Workspace · {employeeData.assigned_courses?.length ?? 0} Assigned Courses ·{" "}
                  {employeeData.mandatory_training?.length ?? 0} Mandatory Trainings
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/learn/courses" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Browse Catalog
                </Link>
              </div>
            </CardContent>
          </Card>

          {(employeeData.assigned_courses?.length ?? 0) > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#171717]">Company Assigned Courses</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {employeeData.assigned_courses?.map((c) => (
                  <Card key={c.id} className="overflow-hidden border-[#E2E8F0] py-0 shadow-sm">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#1E1B4B]">
                      <img
                        src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                        alt={c.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                          }
                        }}
                        className="size-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#6D28D9]/80 via-[#4C1D95]/75 to-[#1E1B4B]/90 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {c.category}
                          </span>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6D28D9] shadow-xs">
                              {c.status}
                            </span>
                            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white">
                              <PlayCircle className="size-5" />
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-white">
                            {c.title}
                          </h3>
                          <div className="h-1 w-10 rounded-full bg-[#38BDF8]" />
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            HRX LMS · ENTERPRISE LEARNING
                          </p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="space-y-2 p-4">
                      <p className="text-xs text-[#64748B]">
                        {c.instructor_name} · {c.duration_label} · Due {c.due_date}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${c.progress_pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-[#64748B]">{c.progress_pct}% complete</span>
                        <Link
                          to={`/learn/courses/${c.id}`}
                          className={buttonVariants({ size: "xs", className: "bg-[#6D28D9] text-white" })}
                        >
                          Learn
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mandatory Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.mandatory_training?.map((mt) => (
                  <div key={mt.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171717]">{mt.title}</span>
                        <Badge variant="destructive" className="text-[10px]">Mandatory</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Due {mt.due_date} · {mt.progress_pct}% complete</p>
                    </div>
                    <Badge variant={mt.status === "Completed" ? "success" : "secondary"}>{mt.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Learning Paths</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.learning_paths?.map((lp) => (
                  <div key={lp.id} className="space-y-1 rounded-lg border border-[#F1F5F9] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717]">{lp.title}</span>
                      <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${lp.progress_pct}%` }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Award className="size-4 text-[#6D28D9]" />
                <span>Recently Earned Certificates</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Verified credentials issued upon module completion.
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

      {employeeData?.is_employee && (
        <section aria-label="Enterprise Employee Learning" className="space-y-5">
          <Card className="border-[#DDD6FE] bg-[#F5F3FF]/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#6D28D9] text-white">
                    {employeeData.organization?.name ?? "HRX Technologies"}
                  </Badge>
                  <Badge variant="secondary">Employee</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#171717]">
                  Enterprise Learning Workspace · {employeeData.assigned_courses?.length ?? 0} Assigned Courses ·{" "}
                  {employeeData.mandatory_training?.length ?? 0} Mandatory Trainings
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/learn/courses" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Browse Catalog
                </Link>
              </div>
            </CardContent>
          </Card>

          {(employeeData.assigned_courses?.length ?? 0) > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#171717]">Company Assigned Courses</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {employeeData.assigned_courses?.map((c) => (
                  <Card key={c.id} className="overflow-hidden border-[#E2E8F0] py-0 shadow-sm">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#1E1B4B]">
                      <img
                        src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                        alt={c.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                          }
                        }}
                        className="size-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#6D28D9]/80 via-[#4C1D95]/75 to-[#1E1B4B]/90 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {c.category}
                          </span>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6D28D9] shadow-xs">
                              {c.status}
                            </span>
                            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white">
                              <PlayCircle className="size-5" />
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-white">
                            {c.title}
                          </h3>
                          <div className="h-1 w-10 rounded-full bg-[#38BDF8]" />
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            HRX LMS · ENTERPRISE LEARNING
                          </p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="space-y-2 p-4">
                      <p className="text-xs text-[#64748B]">
                        {c.instructor_name} · {c.duration_label} · Due {c.due_date}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${c.progress_pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-[#64748B]">{c.progress_pct}% complete</span>
                        <Link
                          to={`/learn/courses/${c.id}`}
                          className={buttonVariants({ size: "xs", className: "bg-[#6D28D9] text-white" })}
                        >
                          Learn
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mandatory Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.mandatory_training?.map((mt) => (
                  <div key={mt.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171717]">{mt.title}</span>
                        <Badge variant="destructive" className="text-[10px]">Mandatory</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Due {mt.due_date} · {mt.progress_pct}% complete</p>
                    </div>
                    <Badge variant={mt.status === "Completed" ? "success" : "secondary"}>{mt.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Learning Paths</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.learning_paths?.map((lp) => (
                  <div key={lp.id} className="space-y-1 rounded-lg border border-[#F1F5F9] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717]">{lp.title}</span>
                      <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${lp.progress_pct}%` }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
                <Bell className="size-4 text-[#6D28D9]" />
                <span>Recent Notifications</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Course milestones, grading feedback, and reminders.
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

      {employeeData?.is_employee && (
        <section aria-label="Enterprise Employee Learning" className="space-y-5">
          <Card className="border-[#DDD6FE] bg-[#F5F3FF]/60 shadow-sm">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-[#6D28D9] text-white">
                    {employeeData.organization?.name ?? "HRX Technologies"}
                  </Badge>
                  <Badge variant="secondary">Employee</Badge>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#171717]">
                  Enterprise Learning Workspace · {employeeData.assigned_courses?.length ?? 0} Assigned Courses ·{" "}
                  {employeeData.mandatory_training?.length ?? 0} Mandatory Trainings
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to="/learn/courses" className={buttonVariants({ size: "sm", variant: "outline" })}>
                  Browse Catalog
                </Link>
              </div>
            </CardContent>
          </Card>

          {(employeeData.assigned_courses?.length ?? 0) > 0 && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#171717]">Company Assigned Courses</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {employeeData.assigned_courses?.map((c) => (
                  <Card key={c.id} className="overflow-hidden border-[#E2E8F0] py-0 shadow-sm">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#6D28D9] via-[#4C1D95] to-[#1E1B4B]">
                      <img
                        src={getCourseThumbnailUrl(c.title, undefined, c.category)}
                        alt={c.title}
                        onError={(e) => {
                          if (e.currentTarget.src !== DEFAULT_COURSE_THUMBNAIL) {
                            e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                          }
                        }}
                        className="size-full object-cover opacity-50"
                      />
                      <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#6D28D9]/80 via-[#4C1D95]/75 to-[#1E1B4B]/90 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                            {c.category}
                          </span>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6D28D9] shadow-xs">
                              {c.status}
                            </span>
                            <span className="flex size-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white">
                              <PlayCircle className="size-5" />
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-white">
                            {c.title}
                          </h3>
                          <div className="h-1 w-10 rounded-full bg-[#38BDF8]" />
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/75">
                            HRX LMS · ENTERPRISE LEARNING
                          </p>
                        </div>
                      </div>
                    </div>
                    <CardContent className="space-y-2 p-4">
                      <p className="text-xs text-[#64748B]">
                        {c.instructor_name} · {c.duration_label} · Due {c.due_date}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div className="h-full rounded-full bg-[#6D28D9]" style={{ width: `${c.progress_pct}%` }} />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-[#64748B]">{c.progress_pct}% complete</span>
                        <Link
                          to={`/learn/courses/${c.id}`}
                          className={buttonVariants({ size: "xs", className: "bg-[#6D28D9] text-white" })}
                        >
                          Learn
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Mandatory Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.mandatory_training?.map((mt) => (
                  <div key={mt.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#F1F5F9] p-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#171717]">{mt.title}</span>
                        <Badge variant="destructive" className="text-[10px]">Mandatory</Badge>
                      </div>
                      <p className="text-[11px] text-[#64748B]">Due {mt.due_date} · {mt.progress_pct}% complete</p>
                    </div>
                    <Badge variant={mt.status === "Completed" ? "success" : "secondary"}>{mt.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-[#E2E8F0] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">My Learning Paths</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employeeData.learning_paths?.map((lp) => (
                  <div key={lp.id} className="space-y-1 rounded-lg border border-[#F1F5F9] p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#171717]">{lp.title}</span>
                      <span className="text-[#64748B]">{lp.courses_count} courses · {lp.progress_pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${lp.progress_pct}%` }} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
