import {
  getDemoCategoryById,
  getDemoCourseById,
  getDemoEnrollmentById,
  getDemoLearnerById,
  getDemoModuleById,
  getDemoPlatformSnapshot,
  type DemoUnifiedCertificate,
} from "@/data/demoPlatformStore";
import {
  SAMPLE_ASSESSMENTS,
  SAMPLE_CERTIFICATE_TEMPLATES,
  SAMPLE_ORDERS,
  type SampleAssessmentRecord,
  type SampleAssessmentStatus,
  type SampleCertificateStatus,
  type SampleCertificateTemplate,
  type SampleOrderRecord,
  type SampleOrderStatus,
} from "@/data/sampleData/operations";
import {
  SAMPLE_COURSE_PERFORMANCE,
  SAMPLE_DASHBOARD_OVERVIEW,
  SAMPLE_DASHBOARD_TRENDS,
  SAMPLE_REPORT_ROWS,
  SAMPLE_REPORT_SERIES,
  type ReportCategory,
  type ReportDateRange,
  type SampleCoursePerformanceRow,
  type SampleReportSeriesPoint,
  type SampleReportTableRow,
} from "@/data/sampleData/reports";
import {
  SAMPLE_PLATFORM_SETTINGS,
  type SamplePlatformSettings,
} from "@/data/sampleData/settings";
import type {
  AnalyticsRange,
  DashboardOverviewMetrics,
  DashboardTrendsResponse,
  RecentEnrollmentRecord,
  RecentTransactionRecord,
} from "@/lib/api";
import type {
  CategoryListQuery,
  CategoryRecord,
  PaginatedCategoriesResponse,
} from "@/lib/categories-api";
import type {
  CourseListQuery,
  CourseRecord,
  PaginatedCoursesResponse,
} from "@/lib/courses-api";
import type {
  EnrollmentListQuery,
  EnrollmentRecord,
  PaginatedEnrollmentsResponse,
} from "@/lib/enrollments-api";
import type {
  LearnerListQuery,
  LearnerRecord,
  PaginatedLearnersResponse,
} from "@/lib/learners-api";
import type {
  CourseModuleRecord,
  ModuleListQuery,
  PaginatedModulesResponse,
} from "@/lib/modules-api";

function paginateItems<T>(
  items: T[],
  page = 1,
  pageSize = 10
): {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
} {
  const safePage = Math.max(1, page);
  const safeSize = Math.max(1, pageSize);
  const start = (safePage - 1) * safeSize;
  const end = start + safeSize;
  const results = items.slice(start, end);

  return {
    count: items.length,
    next: end < items.length ? `sample://page=${safePage + 1}` : null,
    previous: safePage > 1 ? `sample://page=${safePage - 1}` : null,
    results,
  };
}

export interface DashboardCoursePerformanceItem {
  courseId: string;
  courseTitle: string;
  category: string;
  enrolled: number;
  completed: number;
  completionRate: number;
  avgProgress: number;
  revenue: number;
}

export interface DashboardLearnerActivityPoint {
  label: string;
  dateKey: string;
  hours: number;
  sessions: number;
}

export interface DashboardPlatformActivityItem {
  id: string;
  activity: string;
  user: string;
  action: string;
  resource: string;
  date: string;
  portal: "Super Admin" | "Learner";
}

export interface DashboardDateComparison {
  label: string;
  tone: "positive" | "negative" | "neutral";
}

export interface SampleDashboardAnalyticsResult {
  rangeLabel: string;
  isValidRange: boolean;
  kpis: {
    totalCourses: number;
    publishedCourses: number;
    draftCourses: number;
    totalLearners: number;
    activeLearners: number;
    inactiveOrSuspendedLearners: number;
    totalEnrollments: number;
    periodEnrollments: number;
    enrollmentsComparison?: DashboardDateComparison;
    totalRevenue: number;
    paidOrdersCount: number;
    revenueComparison?: DashboardDateComparison;
    completionRate: number;
    completedEnrollments: number;
    nonCancelledEnrollments: number;
  };
  trends: DashboardTrendsResponse;
  coursePerformance: DashboardCoursePerformanceItem[];
  learnerActivity: DashboardLearnerActivityPoint[];
  recentEnrollments: RecentEnrollmentRecord[];
  recentOrders: (RecentTransactionRecord & { payment_method?: string })[];
  topCourses: DashboardCoursePerformanceItem[];
  recentActivities: DashboardPlatformActivityItem[];
}

function startOfLocalDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0
  ).getTime();
}

function endOfLocalDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    23,
    59,
    59,
    999
  ).getTime();
}

function parseTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())
    ? `${raw.trim()}T12:00:00`
    : raw.trim().replace(" ", "T");
  const ts = Date.parse(normalized);
  return Number.isFinite(ts) ? ts : null;
}

function formatComparisonPct(
  current: number,
  previous: number,
  windowTag: string
): DashboardDateComparison | undefined {
  if (!Number.isFinite(previous) || previous <= 0) {
    return undefined;
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) {
    return { label: `0% vs prior ${windowTag}`, tone: "neutral" };
  }
  return {
    label: `${pct > 0 ? "+" : ""}${pct}% vs prior ${windowTag}`,
    tone: pct > 0 ? "positive" : "negative",
  };
}

function resolveDashboardWindow(
  range: AnalyticsRange,
  customStart?: string,
  customEnd?: string,
  now = new Date()
): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  rangeLabel: string;
  prevTag: string;
  isValid: boolean;
} {
  const todayStart = startOfLocalDay(now);
  const todayEnd = endOfLocalDay(now);
  const dayMs = 24 * 60 * 60 * 1000;

  if (range === "today") {
    return {
      startMs: todayStart,
      endMs: todayEnd,
      prevStartMs: todayStart - dayMs,
      prevEndMs: todayStart - 1,
      rangeLabel: "Today",
      prevTag: "day",
      isValid: true,
    };
  }
  if (range === "7d") {
    const startMs = todayStart - 6 * dayMs;
    const span = todayEnd - startMs;
    return {
      startMs,
      endMs: todayEnd,
      prevStartMs: startMs - span - 1,
      prevEndMs: startMs - 1,
      rangeLabel: "Last 7 Days",
      prevTag: "7d",
      isValid: true,
    };
  }
  if (range === "30d") {
    const startMs = todayStart - 29 * dayMs;
    const span = todayEnd - startMs;
    return {
      startMs,
      endMs: todayEnd,
      prevStartMs: startMs - span - 1,
      prevEndMs: startMs - 1,
      rangeLabel: "Last 30 Days",
      prevTag: "30d",
      isValid: true,
    };
  }
  if (range === "90d") {
    const startMs = todayStart - 89 * dayMs;
    const span = todayEnd - startMs;
    return {
      startMs,
      endMs: todayEnd,
      prevStartMs: startMs - span - 1,
      prevEndMs: startMs - 1,
      rangeLabel: "Last 90 Days",
      prevTag: "90d",
      isValid: true,
    };
  }
  if (range === "year") {
    const yearStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0).getTime();
    const span = todayEnd - yearStart;
    return {
      startMs: yearStart,
      endMs: todayEnd,
      prevStartMs: yearStart - span - 1,
      prevEndMs: yearStart - 1,
      rangeLabel: "This Year",
      prevTag: "year",
      isValid: true,
    };
  }

  const parsedStart = customStart ? Date.parse(`${customStart}T00:00:00`) : NaN;
  const parsedEnd = customEnd ? Date.parse(`${customEnd}T23:59:59.999`) : NaN;
  if (
    !Number.isFinite(parsedStart) ||
    !Number.isFinite(parsedEnd) ||
    parsedStart > parsedEnd
  ) {
    return {
      startMs: todayStart,
      endMs: todayEnd,
      prevStartMs: todayStart - dayMs,
      prevEndMs: todayStart - 1,
      rangeLabel: "Custom Range",
      prevTag: "period",
      isValid: false,
    };
  }
  const span = parsedEnd - parsedStart;
  return {
    startMs: parsedStart,
    endMs: parsedEnd,
    prevStartMs: parsedStart - span - 1,
    prevEndMs: parsedStart - 1,
    rangeLabel: `${customStart} to ${customEnd}`,
    prevTag: "period",
    isValid: true,
  };
}

interface TimeBucket {
  label: string;
  startMs: number;
  endMs: number;
}

function buildTimeBuckets(
  range: AnalyticsRange,
  startMs: number,
  endMs: number
): TimeBucket[] {
  const dayMs = 24 * 60 * 60 * 1000;
  const spanDays = Math.max(1, Math.round((endMs - startMs) / dayMs));

  if (range === "today" || spanDays <= 1) {
    const label = new Date(startMs).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    return [{ label, startMs, endMs }];
  }

  if (range === "7d" || spanDays <= 14) {
    const buckets: TimeBucket[] = [];
    for (let t = startMs; t <= endMs; t += dayMs) {
      const d = new Date(t);
      buckets.push({
        label: d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        startMs: t,
        endMs: Math.min(endMs, t + dayMs - 1),
      });
    }
    return buckets;
  }

  if (range === "30d" || spanDays <= 45) {
    const buckets: TimeBucket[] = [];
    const total = endMs - startMs + 1;
    const step = Math.ceil(total / 4);
    for (let i = 0; i < 4; i += 1) {
      const bStart = startMs + i * step;
      const bEnd = i === 3 ? endMs : Math.min(endMs, startMs + (i + 1) * step - 1);
      if (bStart <= endMs) {
        buckets.push({ label: `Wk ${i + 1}`, startMs: bStart, endMs: bEnd });
      }
    }
    return buckets;
  }

  // Monthly buckets
  const buckets: TimeBucket[] = [];
  const cursor = new Date(startMs);
  cursor.setDate(1);
  cursor.setHours(0, 0, 0, 0);
  while (cursor.getTime() <= endMs) {
    const monthStart = Math.max(startMs, cursor.getTime());
    const nextMonth = new Date(
      cursor.getFullYear(),
      cursor.getMonth() + 1,
      1,
      0,
      0,
      0,
      0
    );
    const monthEnd = Math.min(endMs, nextMonth.getTime() - 1);
    buckets.push({
      label: cursor.toLocaleDateString("en-US", { month: "short" }),
      startMs: monthStart,
      endMs: monthEnd,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return buckets;
}

export function getSampleDashboardData(
  range: AnalyticsRange,
  customStart?: string,
  customEnd?: string
): SampleDashboardAnalyticsResult {
  const snap = getDemoPlatformSnapshot();
  const win = resolveDashboardWindow(range, customStart, customEnd);

  const enrollmentsInWindow = win.isValid
    ? snap.enrollments.filter((enr) => {
        const ts = parseTimestampMs(enr.enrolled_at);
        return ts !== null && ts >= win.startMs && ts <= win.endMs;
      })
    : [];
  const prevEnrollmentsCount = win.isValid
    ? snap.enrollments.filter((enr) => {
        const ts = parseTimestampMs(enr.enrolled_at);
        return ts !== null && ts >= win.prevStartMs && ts <= win.prevEndMs;
      }).length
    : 0;

  const ordersInWindow: SampleOrderRecord[] = win.isValid
    ? SAMPLE_ORDERS.filter((ord) => {
        const ts = parseTimestampMs(ord.created_at);
        return ts !== null && ts >= win.startMs && ts <= win.endMs;
      })
    : [];
  const paidOrdersInWindow = ordersInWindow.filter((o) => o.status === "paid");
  const periodRevenue = paidOrdersInWindow.reduce(
    (sum, o) => sum + o.amount,
    0
  );
  const prevPaidRevenue = win.isValid
    ? SAMPLE_ORDERS.filter((ord) => {
        if (ord.status !== "paid") return false;
        const ts = parseTimestampMs(ord.created_at);
        return ts !== null && ts >= win.prevStartMs && ts <= win.prevEndMs;
      }).reduce((sum, o) => sum + o.amount, 0)
    : 0;

  const publishedCourses = snap.courses.filter(
    (c) => c.status === "published"
  ).length;
  const draftCourses = snap.courses.filter((c) => c.status === "draft").length;
  const activeLearners = snap.learners.filter(
    (l) => l.status === "active"
  ).length;
  const nonCancelled = snap.enrollments.filter(
    (e) => e.status !== "cancelled"
  );
  const completedEnrollments = nonCancelled.filter(
    (e) => e.status === "completed"
  ).length;
  const completionRate =
    nonCancelled.length > 0
      ? Math.round((completedEnrollments / nonCancelled.length) * 100)
      : 0;

  const buckets = win.isValid
    ? buildTimeBuckets(range, win.startMs, win.endMs)
    : [];

  const monthly_revenue =
    paidOrdersInWindow.length > 0
      ? buckets.map((bucket) => ({
          label: bucket.label,
          revenue: paidOrdersInWindow
            .filter((o) => {
              const ts = parseTimestampMs(o.created_at);
              return ts !== null && ts >= bucket.startMs && ts <= bucket.endMs;
            })
            .reduce((sum, o) => sum + o.amount, 0),
        }))
      : [];

  const enrollment_trends =
    enrollmentsInWindow.length > 0
      ? buckets.map((bucket) => ({
          label: bucket.label,
          enrollments: enrollmentsInWindow.filter((e) => {
            const ts = parseTimestampMs(e.enrolled_at);
            return ts !== null && ts >= bucket.startMs && ts <= bucket.endMs;
          }).length,
        }))
      : [];

  // Paid revenue & enrollment metrics grouped genuinely per course
  const paidRevenueByTitle = new Map<string, number>();
  for (const ord of SAMPLE_ORDERS) {
    if (ord.status === "paid") {
      const key = ord.course_title.trim().toLowerCase();
      paidRevenueByTitle.set(
        key,
        (paidRevenueByTitle.get(key) ?? 0) + ord.amount
      );
    }
  }

  const coursePerformanceMap = new Map<string, DashboardCoursePerformanceItem>();
  for (const course of snap.courses) {
    const courseEnrollments = snap.enrollments.filter(
      (e) => e.course_id === course.id && e.status !== "cancelled"
    );
    if (courseEnrollments.length === 0) continue;
    const completed = courseEnrollments.filter(
      (e) => e.status === "completed"
    ).length;
    const avgProgress = Math.round(
      courseEnrollments.reduce((s, e) => s + (e.progress_percent ?? 0), 0) /
        courseEnrollments.length
    );
    const completionPct = Math.round(
      (completed / courseEnrollments.length) * 100
    );
    const revenue =
      paidRevenueByTitle.get(course.title.trim().toLowerCase()) ?? 0;

    coursePerformanceMap.set(course.id, {
      courseId: course.id,
      courseTitle: course.title,
      category: course.category,
      enrolled: courseEnrollments.length,
      completed,
      completionRate: completionPct,
      avgProgress,
      revenue,
    });
  }

  const coursePerformance = Array.from(coursePerformanceMap.values())
    .sort(
      (a, b) =>
        b.enrolled - a.enrolled ||
        b.avgProgress - a.avgProgress ||
        b.revenue - a.revenue
    )
    .slice(0, 6);

  const topCourses = Array.from(coursePerformanceMap.values())
    .sort(
      (a, b) =>
        b.revenue - a.revenue ||
        b.enrolled - a.enrolled ||
        b.completionRate - a.completionRate
    )
    .slice(0, 5);

  const attendanceInWindow = win.isValid
    ? snap.attendanceLogs.filter((entry) => {
        const ts = parseTimestampMs(entry.date);
        return ts !== null && ts >= win.startMs && ts <= win.endMs;
      })
    : [];
  const activityByDate = new Map<string, DashboardLearnerActivityPoint>();
  for (const entry of [...attendanceInWindow].sort((a, b) =>
    a.date.localeCompare(b.date)
  )) {
    const label = new Date(`${entry.date}T12:00:00`).toLocaleDateString(
      "en-US",
      { month: "short", day: "numeric" }
    );
    const prev = activityByDate.get(entry.date);
    if (prev) {
      prev.hours = Number((prev.hours + entry.durationMinutes / 60).toFixed(1));
      prev.sessions += 1;
    } else {
      activityByDate.set(entry.date, {
        label,
        dateKey: entry.date,
        hours: Number((entry.durationMinutes / 60).toFixed(1)),
        sessions: 1,
      });
    }
  }
  const learnerActivity = Array.from(activityByDate.values());

  const recentEnrollments: RecentEnrollmentRecord[] = [...enrollmentsInWindow]
    .sort(
      (a, b) =>
        (parseTimestampMs(b.enrolled_at) ?? 0) -
        (parseTimestampMs(a.enrolled_at) ?? 0)
    )
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      learner_name: e.learner_name,
      learner_email: e.learner_email,
      course_title: e.course_title,
      status: e.status,
      enrolled_at: e.enrolled_at,
    }));

  const recentOrders = [...ordersInWindow]
    .sort(
      (a, b) =>
        (parseTimestampMs(b.created_at) ?? 0) -
        (parseTimestampMs(a.created_at) ?? 0)
    )
    .slice(0, 5)
    .map((ord) => ({
      id: ord.id,
      order_number: ord.order_number,
      learner_name: ord.learner_name,
      course_title: ord.course_title,
      amount: ord.amount,
      currency: ord.currency,
      status: ord.status,
      created_at: ord.created_at,
      payment_method: ord.payment_method,
    }));

  const recentActivities: DashboardPlatformActivityItem[] = win.isValid
    ? [...snap.auditLogs]
        .filter((log) => {
          const ts = parseTimestampMs(log.timestamp);
          return ts !== null && ts >= win.startMs && ts <= win.endMs;
        })
        .sort(
          (a, b) =>
            (parseTimestampMs(b.timestamp) ?? 0) -
            (parseTimestampMs(a.timestamp) ?? 0)
        )
        .slice(0, 5)
        .map((log) => ({
          id: log.id,
          activity: log.details,
          user: log.actor,
          action: log.action,
          resource: log.resource,
          date: log.timestamp,
          portal: log.portal,
        }))
    : [];

  return {
    rangeLabel: win.rangeLabel,
    isValidRange: win.isValid,
    kpis: {
      totalCourses: snap.courses.length,
      publishedCourses,
      draftCourses,
      totalLearners: snap.learners.length,
      activeLearners,
      inactiveOrSuspendedLearners: snap.learners.length - activeLearners,
      totalEnrollments: snap.enrollments.length,
      periodEnrollments: enrollmentsInWindow.length,
      enrollmentsComparison: formatComparisonPct(
        enrollmentsInWindow.length,
        prevEnrollmentsCount,
        win.prevTag
      ),
      totalRevenue: periodRevenue,
      paidOrdersCount: paidOrdersInWindow.length,
      revenueComparison: formatComparisonPct(
        periodRevenue,
        prevPaidRevenue,
        win.prevTag
      ),
      completionRate,
      completedEnrollments,
      nonCancelledEnrollments: nonCancelled.length,
    },
    trends: {
      range,
      currency: "INR",
      monthly_revenue,
      enrollment_trends,
    },
    coursePerformance,
    learnerActivity,
    recentEnrollments,
    recentOrders,
    topCourses,
    recentActivities,
  };
}

export function getSampleDashboardOverview(): DashboardOverviewMetrics {
  const data = getSampleDashboardData("30d");
  return {
    ...SAMPLE_DASHBOARD_OVERVIEW,
    total_courses: data.kpis.totalCourses,
    total_learners: data.kpis.totalLearners,
    total_enrollments: data.kpis.totalEnrollments,
    total_revenue: data.kpis.totalRevenue,
    active_learners: data.kpis.activeLearners,
    completion_rate: data.kpis.completionRate,
  };
}

export function getSampleDashboardTrends(
  range: AnalyticsRange
): DashboardTrendsResponse {
  if (range === "7d" || range === "30d" || range === "90d") {
    return getSampleDashboardData(range).trends ?? SAMPLE_DASHBOARD_TRENDS[range];
  }
  return getSampleDashboardData(range).trends;
}

export function getSampleRecentEnrollments(): RecentEnrollmentRecord[] {
  return getSampleDashboardData("90d").recentEnrollments;
}

export function getSampleRecentTransactions(): RecentTransactionRecord[] {
  return getSampleDashboardData("90d").recentOrders;
}

export function querySampleCourses(
  query: CourseListQuery = {}
): PaginatedCoursesResponse {
  const snap = getDemoPlatformSnapshot();
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";

  const filtered = snap.courses.filter((course) => {
    if (status !== "all" && course.status !== status) {
      return false;
    }
    if (search) {
      const hay = `${course.title} ${course.category} ${course.description}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  return paginateItems(filtered, query.page ?? 1, query.pageSize ?? 10);
}

export function getSampleCourseById(courseId: string): CourseRecord | null {
  return getDemoCourseById(courseId);
}

export function querySampleCategories(
  query: CategoryListQuery = {}
): PaginatedCategoriesResponse {
  const snap = getDemoPlatformSnapshot();
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";

  const filtered = snap.categories.filter((cat) => {
    if (status !== "all" && cat.status !== status) {
      return false;
    }
    if (search) {
      const hay = `${cat.name} ${cat.slug} ${cat.description}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  return paginateItems(filtered, query.page ?? 1, query.pageSize ?? 10);
}

export function getSampleCategoryById(
  categoryId: string
): CategoryRecord | null {
  return getDemoCategoryById(categoryId);
}

export function querySampleModules(
  query: ModuleListQuery = {}
): PaginatedModulesResponse {
  const snap = getDemoPlatformSnapshot();
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseId = query.courseId ?? "all";
  const status = query.status ?? "all";

  const filtered = snap.modules.filter((mod) => {
    if (courseId !== "all" && mod.course_id !== courseId) {
      return false;
    }
    if (status !== "all" && mod.status !== status) {
      return false;
    }
    if (search) {
      const mediaText = mod.media_items.map((m) => m.title).join(" ");
      const hay = `${mod.title} ${mod.description} ${mod.course_title} ${mediaText}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  return paginateItems(filtered, query.page ?? 1, query.pageSize ?? 10);
}

export function getSampleModuleById(
  moduleId: string
): CourseModuleRecord | null {
  return getDemoModuleById(moduleId);
}

export function querySampleLearners(
  query: LearnerListQuery = {}
): PaginatedLearnersResponse {
  const snap = getDemoPlatformSnapshot();
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";

  const filtered = snap.learners.filter((learner) => {
    if (status !== "all" && learner.status !== status) {
      return false;
    }
    if (search) {
      const hay = `${learner.full_name} ${learner.email} ${learner.organization ?? ""} ${learner.department ?? ""}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  return paginateItems(filtered, query.page ?? 1, query.pageSize ?? 10);
}

export function getSampleLearnerById(learnerId: string): LearnerRecord | null {
  return getDemoLearnerById(learnerId);
}

export function querySampleEnrollments(
  query: EnrollmentListQuery = {}
): PaginatedEnrollmentsResponse {
  const snap = getDemoPlatformSnapshot();
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseId = query.courseId ?? "all";
  const status = query.status ?? "all";

  const filtered = snap.enrollments.filter((enr) => {
    if (courseId !== "all" && enr.course_id !== courseId) {
      return false;
    }
    if (status !== "all" && enr.status !== status) {
      return false;
    }
    if (search) {
      const hay = `${enr.learner_name} ${enr.learner_email} ${enr.course_title}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  return paginateItems(filtered, query.page ?? 1, query.pageSize ?? 10);
}

export function getSampleEnrollmentById(
  enrollmentId: string
): EnrollmentRecord | null {
  return getDemoEnrollmentById(enrollmentId);
}

export function querySampleOrders(query: {
  search?: string;
  status?: "all" | SampleOrderStatus;
  range?: "7d" | "30d" | "90d" | "all";
  page?: number;
  pageSize?: number;
}) {
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";
  const range = query.range ?? "all";
  const referenceNow = new Date("2026-12-16T12:00:00Z").getTime();

  const filtered = SAMPLE_ORDERS.filter((order) => {
    if (status !== "all" && order.status !== status) {
      return false;
    }
    if (range !== "all") {
      const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
      const orderTs = new Date(order.created_at).getTime();
      if (referenceNow - orderTs > days * 24 * 60 * 60 * 1000) {
        return false;
      }
    }
    if (search) {
      const hay = `${order.order_number} ${order.learner_name} ${order.learner_email} ${order.course_title}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  const paidRevenue = SAMPLE_ORDERS.filter((o) => o.status === "paid").reduce(
    (sum, o) => sum + o.amount,
    0
  );

  return {
    ...paginateItems(filtered, query.page ?? 1, query.pageSize ?? 8),
    summary: {
      totalRevenue: paidRevenue,
      paidCount: SAMPLE_ORDERS.filter((o) => o.status === "paid").length,
      pendingCount: SAMPLE_ORDERS.filter((o) => o.status === "pending").length,
      refundedCount: SAMPLE_ORDERS.filter((o) => o.status === "refunded").length,
    },
  };
}

export function querySampleAssessments(query: {
  search?: string;
  courseId?: string;
  status?: "all" | SampleAssessmentStatus;
  page?: number;
  pageSize?: number;
}) {
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseId = query.courseId ?? "all";
  const status = query.status ?? "all";

  const filtered = SAMPLE_ASSESSMENTS.filter((item: SampleAssessmentRecord) => {
    if (courseId !== "all" && item.course_id !== courseId) {
      return false;
    }
    if (status !== "all" && item.status !== status) {
      return false;
    }
    if (search) {
      const hay = `${item.title} ${item.course_title} ${item.assessment_type}`.toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  const scored = SAMPLE_ASSESSMENTS.filter(
    (a) => typeof a.avg_score_percent === "number"
  );
  const avgPassRate =
    scored.length > 0
      ? Math.round(
          scored.reduce((s, a) => s + (a.avg_score_percent ?? 0), 0) /
            scored.length
        )
      : 0;

  return {
    ...paginateItems(filtered, query.page ?? 1, query.pageSize ?? 8),
    summary: {
      total: SAMPLE_ASSESSMENTS.length,
      published: SAMPLE_ASSESSMENTS.filter((a) => a.status === "published")
        .length,
      draft: SAMPLE_ASSESSMENTS.filter((a) => a.status === "draft").length,
      avgPassRate,
    },
  };
}

export function querySampleCertificates(query: {
  search?: string;
  courseTitle?: string;
  status?: "all" | SampleCertificateStatus;
  page?: number;
  pageSize?: number;
}) {
  const snap = getDemoPlatformSnapshot();
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseTitle = query.courseTitle ?? "all";
  const status = query.status ?? "all";

  const filtered = snap.certificates.filter(
    (cert: DemoUnifiedCertificate) => {
      if (courseTitle !== "all" && cert.course_title !== courseTitle) {
        return false;
      }
      if (status !== "all" && cert.status !== status) {
        return false;
      }
      if (search) {
        const hay = `${cert.certificate_code} ${cert.learner_name} ${cert.learner_email} ${cert.course_title}`.toLowerCase();
        if (!hay.includes(search)) {
          return false;
        }
      }
      return true;
    }
  );

  return {
    ...paginateItems(filtered, query.page ?? 1, query.pageSize ?? 8),
    summary: {
      totalIssued: snap.certificates.length,
      active: snap.certificates.filter((c) => c.status === "issued").length,
      revoked: snap.certificates.filter((c) => c.status === "revoked").length,
      templatesCount: SAMPLE_CERTIFICATE_TEMPLATES.filter(
        (t) => t.status === "active"
      ).length,
    },
  };
}

export function querySampleCertificateTemplates(query: {
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const search = query.search?.trim().toLowerCase() ?? "";
  const filtered = SAMPLE_CERTIFICATE_TEMPLATES.filter(
    (tpl: SampleCertificateTemplate) => {
      if (!search) {
        return true;
      }
      const hay = `${tpl.name} ${tpl.course_scope} ${tpl.signatory_name}`.toLowerCase();
      return hay.includes(search);
    }
  );
  return paginateItems(filtered, query.page ?? 1, query.pageSize ?? 8);
}

export function getSampleReportBundle(query: {
  category: ReportCategory;
  range: ReportDateRange;
  courseTitle?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): {
  series: SampleReportSeriesPoint[];
  coursePerformance: SampleCoursePerformanceRow[];
  rows: {
    count: number;
    next: string | null;
    previous: string | null;
    results: SampleReportTableRow[];
  };
} {
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseTitle = query.courseTitle ?? "all";
  const rawRows = SAMPLE_REPORT_ROWS[query.category];

  const filtered = rawRows.filter((row) => {
    if (courseTitle !== "all" && row.courseTitle !== courseTitle) {
      return false;
    }
    if (search) {
      const hay = row.cells.join(" ").toLowerCase();
      if (!hay.includes(search)) {
        return false;
      }
    }
    return true;
  });

  return {
    series: SAMPLE_REPORT_SERIES[query.category][query.range],
    coursePerformance: SAMPLE_COURSE_PERFORMANCE,
    rows: paginateItems(filtered, query.page ?? 1, query.pageSize ?? 8),
  };
}

export function getSampleSettingsDefaults(): SamplePlatformSettings {
  return { ...SAMPLE_PLATFORM_SETTINGS };
}

