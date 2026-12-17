import {
  SAMPLE_CATEGORIES,
  SAMPLE_COURSES,
  SAMPLE_MODULES,
} from "@/data/sampleData/catalog";
import { SAMPLE_ENROLLMENTS, SAMPLE_LEARNERS } from "@/data/sampleData/learners";
import {
  SAMPLE_ASSESSMENTS,
  SAMPLE_CERTIFICATES,
  SAMPLE_CERTIFICATE_TEMPLATES,
  SAMPLE_ORDERS,
  type SampleAssessmentRecord,
  type SampleAssessmentStatus,
  type SampleCertificateRecord,
  type SampleCertificateStatus,
  type SampleCertificateTemplate,
  type SampleOrderStatus,
} from "@/data/sampleData/operations";
import {
  SAMPLE_COURSE_PERFORMANCE,
  SAMPLE_DASHBOARD_OVERVIEW,
  SAMPLE_DASHBOARD_TRENDS,
  SAMPLE_RECENT_ENROLLMENTS,
  SAMPLE_RECENT_TRANSACTIONS,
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

export function getSampleDashboardOverview(): DashboardOverviewMetrics {
  return { ...SAMPLE_DASHBOARD_OVERVIEW };
}

export function getSampleDashboardTrends(
  range: AnalyticsRange
): DashboardTrendsResponse {
  return SAMPLE_DASHBOARD_TRENDS[range];
}

export function getSampleRecentEnrollments(): RecentEnrollmentRecord[] {
  return [...SAMPLE_RECENT_ENROLLMENTS];
}

export function getSampleRecentTransactions(): RecentTransactionRecord[] {
  return [...SAMPLE_RECENT_TRANSACTIONS];
}

export function querySampleCourses(
  query: CourseListQuery = {}
): PaginatedCoursesResponse {
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";

  const filtered = SAMPLE_COURSES.filter((course) => {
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
  return SAMPLE_COURSES.find((c) => c.id === courseId) ?? null;
}

export function querySampleCategories(
  query: CategoryListQuery = {}
): PaginatedCategoriesResponse {
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";

  const filtered = SAMPLE_CATEGORIES.filter((cat) => {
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
  return SAMPLE_CATEGORIES.find((c) => c.id === categoryId) ?? null;
}

export function querySampleModules(
  query: ModuleListQuery = {}
): PaginatedModulesResponse {
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseId = query.courseId ?? "all";
  const status = query.status ?? "all";

  const filtered = SAMPLE_MODULES.filter((mod) => {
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
  return SAMPLE_MODULES.find((m) => m.id === moduleId) ?? null;
}

export function querySampleLearners(
  query: LearnerListQuery = {}
): PaginatedLearnersResponse {
  const search = query.search?.trim().toLowerCase() ?? "";
  const status = query.status ?? "all";

  const filtered = SAMPLE_LEARNERS.filter((learner) => {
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
  return SAMPLE_LEARNERS.find((l) => l.id === learnerId) ?? null;
}

export function querySampleEnrollments(
  query: EnrollmentListQuery = {}
): PaginatedEnrollmentsResponse {
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseId = query.courseId ?? "all";
  const status = query.status ?? "all";

  const filtered = SAMPLE_ENROLLMENTS.filter((enr) => {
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
  return SAMPLE_ENROLLMENTS.find((e) => e.id === enrollmentId) ?? null;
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
  const search = query.search?.trim().toLowerCase() ?? "";
  const courseTitle = query.courseTitle ?? "all";
  const status = query.status ?? "all";

  const filtered = SAMPLE_CERTIFICATES.filter(
    (cert: SampleCertificateRecord) => {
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
      totalIssued: SAMPLE_CERTIFICATES.length,
      active: SAMPLE_CERTIFICATES.filter((c) => c.status === "issued").length,
      revoked: SAMPLE_CERTIFICATES.filter((c) => c.status === "revoked").length,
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
