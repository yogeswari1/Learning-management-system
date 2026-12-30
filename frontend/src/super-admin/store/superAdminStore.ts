import { useSyncExternalStore } from "react";

import {
  createDefaultFinancialSeed,
  createDefaultSettings,
  createInitialSuperAdminState,
  PERMISSION_CATEGORIES,
  SA_STORAGE_VERSION,
} from "@/super-admin/data/demoData";
import type {
  SaAcademicCategory,
  SaAcademicYear,
  SaAccessStatus,
  SaAdminAlertItem,
  SaAnnouncement,
  SaAssignmentStatus,
  SaAuditLogEntry,
  SaBackupRecord,
  SaBatch,
  SaCertificateRecord,
  SaCourseRecord,
  SaCourseStatus,
  SaCourseVisibility,
  SaDateRangeKey,
  SaDepartment,
  SaEnrollmentRecord,
  SaEnrollmentSource,
  SaFinancialTransaction,
  SaImportRecord,
  SaInstructorPayout,
  SaLearnerType,
  SaLearningProgram,
  SaMarketAvailability,
  SaMembershipStatus,
  SaNotificationRecord,
  SaOrganization,
  SaOrganizationCourseAssignment,
  SaOrganizationMembership,
  SaOrganizationStatus,
  SaOrganizationTeam,
  SaPermissionActionSet,
  SaPermissionCategory,
  SaRefundRequest,
  SaRoleDefinition,
  SaSection,
  SaStoreDataPayload,
  SaStoreState,
  SaSubject,
  SaSubscriptionPlan,
  SaSupportTicket,
  SaSystemSettings,
  SaTicketPriority,
  SaTicketStatus,
  SaToast,
  SaUser,
  SaUserRole,
  SaUserStatus,
} from "@/super-admin/types";
import {
  approveLiveOnboardingRequest,
  rejectLiveOnboardingRequest,
  tryFetchLiveOrganizationsAndRequests,
} from "@/super-admin/services/superAdminApi";
import { formatInr } from "@/super-admin/utils/currency";
import {
  addDaysIso,
  ALLOWED_TICKET_TRANSITIONS,
  computeSubscriptionStatus,
  makeChecksum,
} from "@/super-admin/utils/validation";

const STORAGE_KEY = "hrx_super_admin_console_v2";
let storageRecoveryNotice: string | null = null;

function nowStamp(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 16);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeAuditCode(count: number): string {
  return `AUD-${String(1001 + count).padStart(4, "0")}`;
}

function extractPayload(s: SaStoreState): SaStoreDataPayload {
  return {
    organizations: s.organizations,
    users: s.users,
    teams: s.teams,
    organizationMemberships: s.organizationMemberships,
    roles: s.roles,
    courses: s.courses,
    enrollments: s.enrollments,
    courseAssignments: s.courseAssignments,
    departments: s.departments,
    categories: s.categories,
    subjects: s.subjects,
    batches: s.batches,
    sections: s.sections,
    academicYears: s.academicYears,
    programs: s.programs,
    plans: s.plans,
    subscriptions: s.subscriptions,
    subscriptionHistory: s.subscriptionHistory,
    transactions: s.transactions,
    refundRequests: s.refundRequests,
    instructorPayouts: s.instructorPayouts,
    tickets: s.tickets,
    announcements: s.announcements,
    notifications: s.notifications,
    certificates: s.certificates,
    auditLogs: s.auditLogs,
    securityEvents: s.securityEvents,
    imports: s.imports,
    settings: s.settings,
    adminPreferences: s.adminPreferences,
  };
}

function countRecords(p: SaStoreDataPayload): number {
  return (
    p.organizations.length +
    p.users.length +
    (p.teams?.length ?? 0) +
    (p.organizationMemberships?.length ?? 0) +
    p.courses.length +
    (p.enrollments?.length ?? 0) +
    (p.courseAssignments?.length ?? 0) +
    p.departments.length +
    p.categories.length +
    p.plans.length +
    p.subscriptions.length +
    (p.transactions?.length ?? 0) +
    (p.refundRequests?.length ?? 0) +
    (p.instructorPayouts?.length ?? 0) +
    p.tickets.length +
    p.announcements.length +
    p.certificates.length +
    p.auditLogs.length
  );
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function isValidIsoDate(value?: string): boolean {
  if (!value) return false;
  const part = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return false;
  const d = new Date(`${part}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === part;
}

/**
 * Pure, non-mutating access status calculator.
 * - "revoked" always remains "revoked".
 * - Missing expiration date does not auto-expire.
 * - Uses consistent YYYY-MM-DD UTC date comparison.
 */
export function computeAccessStatus(
  enrollment: Pick<SaEnrollmentRecord, "accessStatus" | "accessExpiresAt">,
  asOfIso = todayIsoDate()
): SaAccessStatus {
  if (enrollment.accessStatus === "revoked") return "revoked";
  if (!enrollment.accessExpiresAt) return enrollment.accessStatus ?? "active";
  const expiry = enrollment.accessExpiresAt.slice(0, 10);
  const reference = asOfIso.slice(0, 10);
  if (!isValidIsoDate(expiry) || !isValidIsoDate(reference)) {
    return enrollment.accessStatus ?? "active";
  }
  return expiry < reference ? "expired" : "active";
}

export function isAccessExpiringSoon(
  enrollment: Pick<SaEnrollmentRecord, "accessStatus" | "accessExpiresAt">,
  withinDays = 30,
  asOfIso = todayIsoDate()
): boolean {
  if (!enrollment.accessExpiresAt) return false;
  if (computeAccessStatus(enrollment, asOfIso) !== "active") return false;
  const expiry = enrollment.accessExpiresAt.slice(0, 10);
  const reference = asOfIso.slice(0, 10);
  if (!isValidIsoDate(expiry) || !isValidIsoDate(reference)) return false;
  const diffMs = Date.parse(`${expiry}T00:00:00Z`) - Date.parse(`${reference}T00:00:00Z`);
  const diffDays = diffMs / 86_400_000;
  return diffDays >= 0 && diffDays <= withinDays;
}

/**
 * Non-destructive, idempotent dual-market normalization for persisted v2 records.
 * - Preserves all existing IDs and arrays without creating duplicate records.
 * - Never silently reclassifies existing organization courses or enrollments as marketplace data.
 * - Defaults absent membership / assignment arrays to empty arrays.
 */
export function normalizeDualMarketData(input: {
  users: SaUser[];
  courses: SaCourseRecord[];
  enrollments: SaEnrollmentRecord[];
  teams?: SaOrganizationTeam[];
  organizationMemberships?: SaOrganizationMembership[];
  courseAssignments?: SaOrganizationCourseAssignment[];
}): {
  users: SaUser[];
  courses: SaCourseRecord[];
  enrollments: SaEnrollmentRecord[];
  teams: SaOrganizationTeam[];
  organizationMemberships: SaOrganizationMembership[];
  courseAssignments: SaOrganizationCourseAssignment[];
} {
  const teams = Array.isArray(input.teams)
    ? input.teams.map((t) => ({
        ...t,
        status: t.status === "inactive" ? ("inactive" as const) : ("active" as const),
      }))
    : [];

  const organizationMemberships = Array.isArray(input.organizationMemberships)
    ? input.organizationMemberships.map((m) => ({
        ...m,
        status: m.status === "left" ? ("left" as SaMembershipStatus) : ("active" as SaMembershipStatus),
      }))
    : [];

  const courseAssignments = Array.isArray(input.courseAssignments)
    ? input.courseAssignments.map((a) => ({
        ...a,
        assignedToUserIds: Array.isArray(a.assignedToUserIds) ? a.assignedToUserIds : [],
        status: (a.status ?? "assigned") as SaAssignmentStatus,
      }))
    : [];

  const users = input.users.map((u) => {
    const cleanOrgId =
      typeof u.organizationId === "string" && u.organizationId.trim()
        ? u.organizationId.trim()
        : undefined;
    if (u.learnerType) {
      return cleanOrgId === u.organizationId ? u : { ...u, organizationId: cleanOrgId };
    }
    if (u.role === "student") {
      return {
        ...u,
        organizationId: cleanOrgId,
        organizationName: u.organizationName || (cleanOrgId ? "Organization" : "Individual Marketplace"),
        learnerType: (cleanOrgId ? "organization" : "individual") as SaLearnerType,
      };
    }
    return cleanOrgId === u.organizationId ? u : { ...u, organizationId: cleanOrgId };
  });

  const courses = input.courses.map((c) => {
    const cleanOrgId =
      typeof c.organizationId === "string" && c.organizationId.trim()
        ? c.organizationId.trim()
        : undefined;
    if (c.source === "live_api") {
      return cleanOrgId === c.organizationId ? c : { ...c, organizationId: cleanOrgId };
    }
    if (c.marketAvailability && c.visibility) {
      return cleanOrgId === c.organizationId ? c : { ...c, organizationId: cleanOrgId };
    }
    return {
      ...c,
      organizationId: cleanOrgId,
      marketAvailability: c.marketAvailability ?? (cleanOrgId ? "organization_only" : undefined),
      visibility: c.visibility ?? (cleanOrgId ? "restricted" : undefined),
    };
  });

  const enrollments = input.enrollments.map((e) => {
    const cleanOrgId =
      typeof e.organizationId === "string" && e.organizationId.trim()
        ? e.organizationId.trim()
        : undefined;
    const source: SaEnrollmentSource =
      e.source === "individual_marketplace" || e.source === "organization_assigned"
        ? e.source
        : cleanOrgId
          ? "organization_assigned"
          : "individual_marketplace";
    const accessStatus: SaAccessStatus =
      e.accessStatus === "active" || e.accessStatus === "expired" || e.accessStatus === "revoked"
        ? e.accessStatus
        : "active";
    return {
      ...e,
      organizationId: cleanOrgId,
      source,
      accessStatus,
    };
  });

  return { users, courses, enrollments, teams, organizationMemberships, courseAssignments };
}

/**
 * Non-destructive backfill for legacy localStorage academic records that only
 * stored display names instead of stable parent IDs. Never drops or overwrites
 * existing records.
 */
export function normalizeAcademicLinks(input: {
  departments: SaDepartment[];
  categories: SaAcademicCategory[];
  programs: SaLearningProgram[];
  subjects: SaSubject[];
  academicYears: SaAcademicYear[];
  batches: SaBatch[];
  sections: SaSection[];
  users: SaUser[];
}) {
  const deptByName = new Map(input.departments.map((d) => [d.name.trim().toLowerCase(), d]));
  const categories = input.categories.map((c) => {
    if (c.departmentId) return c;
    const match = deptByName.get(c.departmentName.trim().toLowerCase());
    return match ? { ...c, departmentId: match.id } : c;
  });
  const programs = input.programs.map((p) => {
    if (p.departmentId) return p;
    const match = deptByName.get(p.departmentName.trim().toLowerCase());
    return match ? { ...p, departmentId: match.id } : p;
  });
  const progByName = new Map(programs.map((p) => [p.name.trim().toLowerCase(), p]));
  const subjects = input.subjects.map((s) => {
    if (s.departmentId) return s;
    const match = deptByName.get(s.departmentName.trim().toLowerCase());
    return match ? { ...s, departmentId: match.id } : s;
  });
  const yearByLabel = new Map(input.academicYears.map((y) => [y.label.trim().toLowerCase(), y]));
  const batches = input.batches.map((b) => {
    const prog = b.programId ? undefined : progByName.get(b.programName.trim().toLowerCase());
    const yr = b.academicYearId ? undefined : yearByLabel.get(b.academicYear.trim().toLowerCase());
    if (!prog && !yr) return b;
    return {
      ...b,
      programId: b.programId ?? prog?.id,
      academicYearId: b.academicYearId ?? yr?.id,
    };
  });
  const batchByName = new Map(batches.map((b) => [b.name.trim().toLowerCase(), b]));
  const userByName = new Map(input.users.map((u) => [u.fullName.trim().toLowerCase(), u]));
  const sections = input.sections.map((sec) => {
    const bat = sec.batchId ? undefined : batchByName.get(sec.batchName.trim().toLowerCase());
    const inst = sec.instructorId ? undefined : userByName.get(sec.instructorName.trim().toLowerCase());
    if (!bat && !inst) return sec;
    return {
      ...sec,
      batchId: sec.batchId ?? bat?.id,
      instructorId: sec.instructorId ?? inst?.id,
    };
  });
  return { categories, programs, subjects, batches, sections };
}

function normalizeFinancialData(input: {
  transactions?: unknown;
  refundRequests?: unknown;
  instructorPayouts?: unknown;
}): {
  transactions: SaFinancialTransaction[];
  refundRequests: SaRefundRequest[];
  instructorPayouts: SaInstructorPayout[];
} {
  const seed = createDefaultFinancialSeed();
  const rawTxns = Array.isArray(input.transactions)
    ? (input.transactions as SaFinancialTransaction[]).filter(
        (t) => t && typeof t === "object" && typeof t.id === "string" && Number.isFinite(Number(t.grossAmountUsd))
      )
    : null;
  // Upgrade legacy Phase 1 USD demo ledger transparently to INR without wiping any other user data
  const isLegacyUsdDemo =
    rawTxns !== null &&
    rawTxns.length > 0 &&
    rawTxns.every((t) => t.source === "demo" && t.currency === "USD");

  if (isLegacyUsdDemo || rawTxns === null) {
    return seed;
  }

  const rawPayouts = Array.isArray(input.instructorPayouts)
    ? (input.instructorPayouts as SaInstructorPayout[]).filter(
        (p) => p && typeof p === "object" && typeof p.id === "string" && Number.isFinite(Number(p.netPayoutUsd))
      )
    : null;
  // Upgrade legacy demo payouts that lacked transactionIds or included refunded pay-5
  const isLegacyDemoPayouts =
    rawPayouts !== null &&
    rawPayouts.length > 0 &&
    rawPayouts.every((p) => p.source === "demo") &&
    rawPayouts.some((p) => !Array.isArray(p.transactionIds) || p.id === "pay-5");

  const refundRequests = Array.isArray(input.refundRequests)
    ? (input.refundRequests as SaRefundRequest[]).filter(
        (r) => r && typeof r === "object" && typeof r.id === "string" && Number.isFinite(Number(r.amountUsd))
      )
    : seed.refundRequests;
  const instructorPayouts =
    rawPayouts === null || isLegacyDemoPayouts ? seed.instructorPayouts : rawPayouts;
  return { transactions: rawTxns, refundRequests, instructorPayouts };
}

function getDateRangeBounds(range: SaDateRangeKey, asOfIso = todayIsoDate()): { startIso: string | null; endIso: string } {
  const endIso = asOfIso.slice(0, 10);
  if (range === "all") return { startIso: null, endIso };
  const endMs = Date.parse(`${endIso}T00:00:00Z`);
  if (Number.isNaN(endMs)) return { startIso: null, endIso };
  const days =
    range === "7d" ? 6 : range === "30d" ? 29 : range === "90d" ? 89 : 364;
  const startIso = new Date(endMs - days * 86_400_000).toISOString().slice(0, 10);
  return { startIso, endIso };
}

function isWithinDateRange(dateStr: string | undefined, startIso: string | null, endIso: string): boolean {
  if (!startIso) return true;
  if (!dateStr) return false;
  const day = dateStr.slice(0, 10);
  if (!isValidIsoDate(day)) return false;
  return day >= startIso && day <= endIso;
}

function formatMonthLabel(ym: string): string {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
  const [y, m] = ym.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Number(m) - 1;
  return `${names[idx] ?? m} '${y.slice(2)}`;
}

function getRecentMonths(count: number, asOfIso = todayIsoDate()): string[] {
  const d = new Date(`${asOfIso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return [];
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    months.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return months;
}

function formatShortDayLabel(iso: string): string {
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${Number(d)} ${names[Number(m) - 1] ?? m}`;
}

function addDaysUtcIso(iso: string, offsetDays: number): string {
  const ms = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(ms)) return iso.slice(0, 10);
  return new Date(ms + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function getDateRangeBuckets(
  range: SaDateRangeKey,
  startIso: string | null,
  endIso: string
): Array<{ label: string; startIso: string; endIso: string }> {
  if (range === "7d" && startIso) {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDaysUtcIso(startIso, i);
      return { label: formatShortDayLabel(day), startIso: day, endIso: day };
    });
  }
  if (range === "30d" && startIso) {
    // 6 clean 5-day intervals covering the exact 30-day window (0..29)
    return Array.from({ length: 6 }, (_, i) => {
      const bStart = addDaysUtcIso(startIso, i * 5);
      const bEnd = i === 5 ? endIso : addDaysUtcIso(startIso, i * 5 + 4);
      const sDay = bStart.slice(8, 10);
      const eLabel = formatShortDayLabel(bEnd);
      const label = bStart.slice(0, 7) === bEnd.slice(0, 7)
        ? `${Number(sDay)}–${eLabel}`
        : `${formatShortDayLabel(bStart)}–${eLabel}`;
      return { label, startIso: bStart, endIso: bEnd };
    });
  }
  const monthCount = range === "12m" ? 12 : range === "90d" ? 3 : 6;
  return getRecentMonths(monthCount, endIso).map((ym) => {
    const [y, m] = ym.split("-").map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      label: formatMonthLabel(ym),
      startIso: `${ym}-01`,
      endIso: `${ym}-${String(lastDay).padStart(2, "0")}`,
    };
  });
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

function loadState(): SaStoreState {
  const fallback = createInitialSuperAdminState();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaStoreState>;
    if (!parsed || typeof parsed !== "object" || parsed.version !== SA_STORAGE_VERSION) {
      // Safe version migration fallback preserving recognizable arrays if present
      return { ...fallback, version: SA_STORAGE_VERSION };
    }
    const baseUsers = Array.isArray(parsed.users) ? parsed.users : fallback.users;
    const baseCourses = Array.isArray(parsed.courses) ? parsed.courses : fallback.courses;
    const baseEnrollments = Array.isArray(parsed.enrollments) ? parsed.enrollments : fallback.enrollments;
    const baseTeams = Array.isArray(parsed.teams) ? parsed.teams : [];
    const baseMemberships = Array.isArray(parsed.organizationMemberships)
      ? parsed.organizationMemberships
      : [];
    const baseAssignments = Array.isArray(parsed.courseAssignments)
      ? parsed.courseAssignments
      : [];
    const dualMarket = normalizeDualMarketData({
      users: baseUsers,
      courses: baseCourses,
      enrollments: baseEnrollments,
      teams: baseTeams,
      organizationMemberships: baseMemberships,
      courseAssignments: baseAssignments,
    });
    const baseDepts = Array.isArray(parsed.departments) ? parsed.departments : fallback.departments;
    const baseYears = Array.isArray(parsed.academicYears) ? parsed.academicYears : fallback.academicYears;
    const normalized = normalizeAcademicLinks({
      departments: baseDepts,
      categories: Array.isArray(parsed.categories) ? parsed.categories : fallback.categories,
      programs: Array.isArray(parsed.programs) ? parsed.programs : fallback.programs,
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : fallback.subjects,
      academicYears: baseYears,
      batches: Array.isArray(parsed.batches) ? parsed.batches : fallback.batches,
      sections: Array.isArray(parsed.sections) ? parsed.sections : fallback.sections,
      users: dualMarket.users,
    });
    const basePlans = Array.isArray(parsed.plans) ? parsed.plans : fallback.plans;
    const baseSubs = Array.isArray(parsed.subscriptions) ? parsed.subscriptions : fallback.subscriptions;
    const baseSubHistory = Array.isArray(parsed.subscriptionHistory) ? parsed.subscriptionHistory : fallback.subscriptionHistory;
    // Seamlessly upgrade legacy Phase 1 USD demo plan/course pricing to realistic INR values
    const legacyEntPlan = basePlans.find((p) => p.id === "plan-enterprise" && p.monthlyPriceUsd === 1299);
    const inrPlanMap = new Map(fallback.plans.map((p) => [p.id, p.monthlyPriceUsd]));
    const inrCourseMap = new Map(fallback.courses.map((c) => [c.id, { price: c.price, currency: c.currency }]));
    const upgradedPlans = legacyEntPlan
      ? basePlans.map((p) => (inrPlanMap.has(p.id) ? { ...p, monthlyPriceUsd: inrPlanMap.get(p.id)! } : p))
      : basePlans;
    const upgradedSubs = legacyEntPlan
      ? baseSubs.map((sub) => ({
          ...sub,
          monthlyFeeUsd: sub.status === "trial" ? 0 : (inrPlanMap.get(sub.planId) ?? sub.monthlyFeeUsd),
        }))
      : baseSubs;
    const upgradedSubHistory = legacyEntPlan
      ? baseSubHistory.map((h) => {
          const matchPlan = fallback.plans.find((p) => p.name === h.toPlan);
          return matchPlan && h.amountUsd > 0 ? { ...h, amountUsd: matchPlan.monthlyPriceUsd } : h;
        })
      : baseSubHistory;
    const upgradedCourses = dualMarket.courses.map((c) => {
      if (c.source === "demo" && c.currency === "USD" && inrCourseMap.has(c.id)) {
        const next = inrCourseMap.get(c.id)!;
        return { ...c, price: next.price, currency: next.currency };
      }
      return c;
    });
    return {
      ...fallback,
      ...parsed,
      organizations: Array.isArray(parsed.organizations) ? parsed.organizations : fallback.organizations,
      users: dualMarket.users,
      teams: dualMarket.teams,
      organizationMemberships: dualMarket.organizationMemberships,
      roles: Array.isArray(parsed.roles) ? parsed.roles : fallback.roles,
      courses: upgradedCourses,
      enrollments: dualMarket.enrollments,
      courseAssignments: dualMarket.courseAssignments,
      departments: baseDepts,
      categories: normalized.categories,
      subjects: normalized.subjects,
      batches: normalized.batches,
      sections: normalized.sections,
      academicYears: baseYears,
      programs: normalized.programs,
      plans: upgradedPlans,
      subscriptions: upgradedSubs,
      subscriptionHistory: upgradedSubHistory,
      ...normalizeFinancialData({
        transactions: parsed.transactions,
        refundRequests: parsed.refundRequests,
        instructorPayouts: parsed.instructorPayouts,
      }),
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : fallback.tickets,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : fallback.announcements,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : fallback.certificates,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : fallback.auditLogs,
      securityEvents: Array.isArray(parsed.securityEvents) ? parsed.securityEvents : fallback.securityEvents,
      backups: Array.isArray(parsed.backups) ? parsed.backups : fallback.backups,
      imports: Array.isArray(parsed.imports) ? parsed.imports : fallback.imports,
      settings: parsed.settings ? { ...fallback.settings, ...parsed.settings } : fallback.settings,
      adminPreferences: parsed.adminPreferences ? { ...fallback.adminPreferences, ...parsed.adminPreferences } : fallback.adminPreferences,
      version: SA_STORAGE_VERSION,
    };
  } catch {
    storageRecoveryNotice =
      "Corrupted local Super Admin storage was detected and safely reset to initial demonstration data.";
    return fallback;
  }
}

let state: SaStoreState = loadState();
let toasts: SaToast[] = [];
const listeners = new Set<() => void>();
const toastListeners = new Set<() => void>();

export function consumeStorageRecoveryNotice(): string | null {
  const n = storageRecoveryNotice;
  storageRecoveryNotice = null;
  return n;
}

function emit() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    pushSaToast({
      type: "warning",
      title: "Browser storage limit reached",
      message: "Changes are kept in memory. Consider removing older snapshots in Data Management.",
    });
  }
  listeners.forEach((l) => l());
}

function emitToasts() {
  toastListeners.forEach((l) => l());
}

export function pushSaToast(toast: Omit<SaToast, "id">) {
  const id = makeId("toast");
  toasts = [{ ...toast, id }, ...toasts].slice(0, 4);
  emitToasts();
  if (typeof window !== "undefined") {
    window.setTimeout(() => dismissSaToast(id), 4200);
  }
}

export function dismissSaToast(id: string) {
  toasts = toasts.filter((t) => t.id !== id);
  emitToasts();
}

export function useSaToasts(): SaToast[] {
  return useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toasts,
    () => []
  );
}

export function useSaStore(): SaStoreState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state
  );
}

/** Derived selectors so Dashboard, Organizations, Analytics, and Plans never drift out of sync. */
export const saSelectors = {
  getOrganizationStats(s: SaStoreState, orgId: string) {
    const usersWithMembershipHistory = new Set(
      s.organizationMemberships.map((m) => m.userId)
    );
    const activeMemberIds = new Set(
      s.organizationMemberships
        .filter((m) => m.organizationId === orgId && m.status === "active")
        .map((m) => m.userId)
    );
    const users = s.users.filter((u) =>
      usersWithMembershipHistory.has(u.id)
        ? activeMemberIds.has(u.id)
        : u.organizationId === orgId
    );
    const instructors = users.filter((u) => u.role === "instructor").length;
    const students = users.filter((u) => u.role === "student").length;
    const admins = users.filter((u) => u.role === "org_admin" || u.role === "super_admin").length;
    const courses = s.courses.filter((c) => c.organizationId === orgId).length;
    const activeCourses = s.courses.filter((c) => c.organizationId === orgId && c.status === "published").length;
    const openTickets = s.tickets.filter(
      (t) => (t.organizationId === orgId || t.organizationName === s.organizations.find((o) => o.id === orgId)?.name) &&
        (t.status === "open" || t.status === "in_progress" || t.status === "escalated" || t.status === "waiting_for_response")
    ).length;
    return { totalUsers: users.length, instructors, students, admins, courses, activeCourses, openTickets };
  },

  getActiveMembershipsForUser(s: SaStoreState, userId: string): SaOrganizationMembership[] {
    return s.organizationMemberships.filter((m) => m.userId === userId && m.status === "active");
  },

  hasActiveMembership(s: SaStoreState, userId: string, organizationId: string): boolean {
    return s.organizationMemberships.some(
      (m) => m.userId === userId && m.organizationId === organizationId && m.status === "active"
    );
  },

  getEffectiveEnrollmentAccessStatus(
    enrollment: Pick<SaEnrollmentRecord, "accessStatus" | "accessExpiresAt">,
    asOfIso?: string
  ): SaAccessStatus {
    return computeAccessStatus(enrollment, asOfIso);
  },

  getExpiringAccessEnrollments(
    s: SaStoreState,
    withinDays = 30,
    asOfIso?: string
  ): SaEnrollmentRecord[] {
    return s.enrollments.filter((e) => isAccessExpiringSoon(e, withinDays, asOfIso));
  },

  getIndividualEnrollments(s: SaStoreState): SaEnrollmentRecord[] {
    return s.enrollments.filter((e) => e.source === "individual_marketplace");
  },

  getOrganizationAssignedEnrollments(s: SaStoreState): SaEnrollmentRecord[] {
    return s.enrollments.filter((e) => e.source === "organization_assigned");
  },

  getDualMarketMetrics(s: SaStoreState, asOfIso = todayIsoDate(), expiringWithinDays = 30) {
    const students = s.users.filter((u) => u.role === "student");
    const individualLearners = students.filter((u) => u.learnerType === "individual").length;
    const organizationLearners = students.filter((u) => u.learnerType === "organization").length;
    const dualMarketLearners = students.filter((u) => u.learnerType === "both").length;
    const individualEnrollments = s.enrollments.filter((e) => e.source === "individual_marketplace");
    const orgEnrollments = s.enrollments.filter((e) => e.source === "organization_assigned");
    const computedAccess = s.enrollments.map((e) => computeAccessStatus(e, asOfIso));
    const marketplaceComputedAccess = individualEnrollments.map((e) => computeAccessStatus(e, asOfIso));
    const individualAvgProgressPct =
      individualEnrollments.length > 0
        ? Math.round(
            individualEnrollments.reduce((sum, e) => sum + e.progressPct, 0) /
              individualEnrollments.length
          )
        : null;
    const organizationAvgProgressPct =
      orgEnrollments.length > 0
        ? Math.round(
            orgEnrollments.reduce((sum, e) => sum + e.progressPct, 0) / orgEnrollments.length
          )
        : null;

    return {
      totalDistinctLearners: students.length,
      individualLearners,
      organizationLearners,
      dualMarketLearners,
      activeMemberships: s.organizationMemberships.filter((m) => m.status === "active").length,
      formerMemberships: s.organizationMemberships.filter((m) => m.status === "left").length,
      activeTeams: s.teams.filter((t) => t.status === "active").length,
      inactiveTeams: s.teams.filter((t) => t.status === "inactive").length,
      marketplaceOnlyCourses: s.courses.filter((c) => c.marketAvailability === "marketplace_only").length,
      organizationOnlyCourses: s.courses.filter((c) => c.marketAvailability === "organization_only").length,
      sharedCourses: s.courses.filter((c) => c.marketAvailability === "both").length,
      unspecifiedMarketCourses: s.courses.filter((c) => !c.marketAvailability).length,
      individualEnrollments: individualEnrollments.length,
      organizationAssignedEnrollments: orgEnrollments.length,
      individualCompletedEnrollments: individualEnrollments.filter((e) => e.status === "completed").length,
      organizationCompletedEnrollments: orgEnrollments.filter((e) => e.status === "completed").length,
      individualAvgProgressPct,
      organizationAvgProgressPct,
      activeAccessEnrollments: computedAccess.filter((st) => st === "active").length,
      expiredAccessEnrollments: computedAccess.filter((st) => st === "expired").length,
      revokedAccessEnrollments: computedAccess.filter((st) => st === "revoked").length,
      expiringAccessEnrollments: s.enrollments.filter((e) =>
        isAccessExpiringSoon(e, expiringWithinDays, asOfIso)
      ).length,
      marketplaceActiveAccess: marketplaceComputedAccess.filter((st) => st === "active").length,
      marketplaceExpiredAccess: marketplaceComputedAccess.filter((st) => st === "expired").length,
      marketplaceRevokedAccess: marketplaceComputedAccess.filter((st) => st === "revoked").length,
      marketplaceExpiringAccess: individualEnrollments.filter((e) =>
        isAccessExpiringSoon(e, expiringWithinDays, asOfIso)
      ).length,
      courseAssignments: s.courseAssignments.length,
      activeCourseAssignments: s.courseAssignments.filter(
        (a) => a.status === "assigned" || a.status === "in_progress"
      ).length,
      assignedCourseAssignments: s.courseAssignments.filter((a) => a.status === "assigned").length,
      inProgressCourseAssignments: s.courseAssignments.filter((a) => a.status === "in_progress").length,
      completedCourseAssignments: s.courseAssignments.filter((a) => a.status === "completed").length,
      cancelledCourseAssignments: s.courseAssignments.filter((a) => a.status === "cancelled").length,
    };
  },

  getDashboardMetrics(s: SaStoreState) {
    const noticeDays = s.settings.notifications.subscriptionExpiryNoticeDays || 30;
    const computedSubs = s.subscriptions.map((sub) =>
      computeSubscriptionStatus(sub.renewalDate, sub.status, noticeDays)
    );
    const pendingCourseReviews = s.courses.filter(
      (c) => c.status === "pending_approval" || c.status === "under_review"
    ).length;
    const pendingOrganizations = s.organizations.filter((o) => o.status === "pending").length;
    const pendingRefundsList = (s.refundRequests ?? []).filter((r) => r.status === "pending");
    const pendingPayoutsList = (s.instructorPayouts ?? []).filter(
      (p) => p.status === "pending" || p.status === "processing" || p.status === "on_hold"
    );
    const allTransactions = s.transactions ?? [];
    const failedPaymentsList = allTransactions.filter((t) => t.status === "failed");
    const pendingPaymentsList = allTransactions.filter((t) => t.status === "pending");
    const pendingInstructors = s.users.filter(
      (u) => u.role === "instructor" && u.verificationStatus === "pending"
    ).length;
    return {
      totalOrganizations: s.organizations.length,
      activeOrganizations: s.organizations.filter((o) => o.status === "active").length,
      inactiveOrganizations: s.organizations.filter((o) => o.status === "inactive").length,
      pendingOrganizations,
      pendingCourseReviews,
      pendingInstructors,
      totalInstructors: s.users.filter((u) => u.role === "instructor").length,
      totalStudents: s.users.filter((u) => u.role === "student").length,
      activeLearners: s.users.filter((u) => u.role === "student" && u.status === "active").length,
      totalUsers: s.users.length,
      activeUsers: s.users.filter((u) => u.status === "active").length,
      inactiveUsers: s.users.filter((u) => u.status === "inactive").length,
      suspendedUsers: s.users.filter((u) => u.status === "suspended").length,
      totalCourses: s.courses.length,
      activeCourses: s.courses.filter((c) => c.status === "published").length,
      pendingApprovals: pendingOrganizations + pendingCourseReviews,
      activeSubscriptions: computedSubs.filter((st) => st === "active" || st === "trial").length,
      expiringSubscriptions: computedSubs.filter((st) => st === "expiring").length,
      expiredSubscriptions: computedSubs.filter((st) => st === "expired").length,
      pendingRefunds: pendingRefundsList.length,
      pendingRefundsAmount: roundMoney(pendingRefundsList.reduce((acc, r) => acc + r.amountUsd, 0)),
      pendingPayouts: pendingPayoutsList.length,
      outstandingPayoutsAmount: roundMoney(pendingPayoutsList.reduce((acc, p) => acc + p.netPayoutUsd, 0)),
      failedPayments: failedPaymentsList.length,
      failedPaymentsAmount: roundMoney(failedPaymentsList.reduce((acc, t) => acc + t.grossAmountUsd, 0)),
      pendingPayments: pendingPaymentsList.length,
      pendingPaymentsAmount: roundMoney(pendingPaymentsList.reduce((acc, t) => acc + t.grossAmountUsd, 0)),
      openTickets: s.tickets.filter((t) =>
        ["open", "in_progress", "waiting_for_response", "escalated"].includes(t.status)
      ).length,
      certificatesIssued: s.certificates.filter((c) => c.status === "issued").length,
      certificatesRevoked: s.certificates.filter((c) => c.status === "revoked").length,
      unreadNotifications: s.notifications.filter((n) => !n.read).length,
      pendingSecurityReviews: s.securityEvents.filter((e) => e.reviewStatus === "pending_review").length,
    };
  },

  /**
   * Pure payout reconciliation audit helper.
   * Ensures every payout references real, completed, non-refunded course-sale
   * transactions belonging to the matching instructor with exact gross math.
   */
  reconcilePayouts(s: SaStoreState) {
    const txnById = new Map((s.transactions ?? []).map((t) => [t.id, t]));
    const pendingRefundByTxn = new Set(
      (s.refundRequests ?? [])
        .filter((r) => r.status === "pending")
        .map((r) => r.transactionId)
    );
    const payouts = s.instructorPayouts ?? [];
    const results = payouts.map((p) => {
      const issues: string[] = [];
      const refIds = p.transactionIds ?? [];
      if (refIds.length === 0) {
        issues.push("Missing source transactionIds reference.");
      }
      let computedGross = 0;
      let hasPendingRefundExposure = false;
      for (const txId of refIds) {
        const tx = txnById.get(txId);
        if (!tx) {
          issues.push(`Referenced transaction ${txId} not found.`);
          continue;
        }
        if (tx.status === "refunded") {
          issues.push(`Transaction ${tx.referenceCode} is refunded and cannot be paid out.`);
          continue;
        }
        if (tx.status !== "completed") {
          issues.push(`Transaction ${tx.referenceCode} has status '${tx.status}' (must be completed).`);
          continue;
        }
        if (tx.instructorId !== p.instructorId) {
          issues.push(`Transaction ${tx.referenceCode} belongs to a different instructor.`);
          continue;
        }
        if (pendingRefundByTxn.has(tx.id)) {
          hasPendingRefundExposure = true;
        }
        computedGross += tx.grossAmountUsd;
      }
      computedGross = roundMoney(computedGross);
      if (refIds.length > 0 && Math.abs(computedGross - p.grossSalesUsd) > 0.01) {
        issues.push(`Gross mismatch: payout ₹${p.grossSalesUsd} vs valid transactions ₹${computedGross}.`);
      }
      return {
        payoutId: p.id,
        payoutCode: p.payoutCode,
        valid: issues.length === 0,
        issues,
        computedGross,
        hasPendingRefundExposure,
      };
    });
    return {
      allValid: results.every((r) => r.valid),
      invalidCount: results.filter((r) => !r.valid).length,
      pendingRefundExposureCount: results.filter((r) => r.hasPendingRefundExposure).length,
      results,
    };
  },

  /**
   * Single source of truth for actionable administrative alerts across both
   * SuperAdminLayout header bell and SuperAdminDashboardPage Action Center.
   * Instructor verification (verificationStatus === "pending") and account
   * suspension (status === "suspended") are strictly independent counts.
   */
  getAdminAlerts(s: SaStoreState): SaAdminAlertItem[] {
    const metrics = saSelectors.getDashboardMetrics(s);
    const expiringOrExpiredSubs = metrics.expiringSubscriptions + metrics.expiredSubscriptions;
    const items: SaAdminAlertItem[] = [
      {
        id: "course-reviews",
        label: "Pending Course Approvals",
        detail: "Submitted or under-review courses awaiting governance decision",
        count: metrics.pendingCourseReviews,
        to: "/super-admin/courses",
        tone: "violet",
        category: "courses",
      },
      {
        id: "instructor-verification",
        label: "Instructor Verification Review",
        detail: "Instructors with pending verification status (independent of suspension)",
        count: metrics.pendingInstructors,
        to: "/super-admin/users?role=instructor",
        tone: "warning",
        category: "users",
      },
      {
        id: "org-approvals",
        label: "Organizations Awaiting Verification",
        detail: "Tenant registrations awaiting activation or rejection",
        count: metrics.pendingOrganizations,
        to: "/super-admin/organizations",
        tone: "warning",
        category: "organizations",
      },
      {
        id: "failed-payments",
        label: "Failed Payments",
        detail: `${formatInr(metrics.failedPaymentsAmount)} failed payment(s) requiring follow-up`,
        count: metrics.failedPayments,
        to: "/super-admin/team-payments",
        tone: "danger",
        category: "financial",
        queueType: "failed_payments",
      },
      {
        id: "pending-payments",
        label: "Pending Manual Transfers",
        detail: `${formatInr(metrics.pendingPaymentsAmount)} awaiting manual bank verification`,
        count: metrics.pendingPayments,
        to: "/super-admin/team-payments",
        tone: "warning",
        category: "financial",
        queueType: "pending_payments",
      },
      {
        id: "pending-refunds",
        label: "Pending Refund Requests",
        detail: `${formatInr(metrics.pendingRefundsAmount)} simulated refunds (Phase 2 workflow pending)`,
        count: metrics.pendingRefunds,
        to: "/super-admin/subscriptions",
        tone: "warning",
        category: "financial",
        queueType: "refunds",
      },
      {
        id: "pending-payouts",
        label: "Pending Instructor Payouts",
        detail: `${formatInr(metrics.outstandingPayoutsAmount)} scheduled/held payouts (Phase 2 workflow pending)`,
        count: metrics.pendingPayouts,
        to: "/super-admin/users?role=instructor",
        tone: "info",
        category: "financial",
        queueType: "payouts",
      },
      {
        id: "suspended-accounts",
        label: "Suspended / Restricted Accounts",
        detail: "Accounts currently restricted pending compliance or review",
        count: metrics.suspendedUsers,
        to: "/super-admin/users",
        tone: "danger",
        category: "users",
      },
      {
        id: "security-reviews",
        label: "Unreviewed Security Events",
        detail: "Flagged access or permission events pending sign-off",
        count: metrics.pendingSecurityReviews,
        to: "/super-admin/security",
        tone: "danger",
        category: "security",
      },
      {
        id: "support-tickets",
        label: "Open or Escalated Complaints",
        detail: "Unresolved support tickets needing admin follow-up",
        count: metrics.openTickets,
        to: "/super-admin/support",
        tone: "danger",
        category: "support",
      },
      {
        id: "expiring-subs",
        label: "Expiring / Expired Subscriptions",
        detail: "Simulated plan renewals requiring attention",
        count: expiringOrExpiredSubs,
        to: "/super-admin/subscriptions",
        tone: "warning",
        category: "subscriptions",
      },
      {
        id: "unread-notifications",
        label: "Platform Notifications (Sim)",
        detail: "Simulated announcement deliveries not yet acknowledged",
        count: metrics.unreadNotifications,
        to: "/super-admin/announcements",
        tone: "info",
        category: "announcements",
      },
    ];
    return items.filter((item) => item.count > 0);
  },

  /**
   * Centralized Executive Dashboard calculation engine.
   * Derives every KPI, financial figure, chart series, and recent activity list
   * directly from the prototype store with consistent date-range & market filtering.
   */
  getExecutiveDashboardData(
    s: SaStoreState,
    options?: {
      range?: SaDateRangeKey;
      market?: "all" | "individual" | "organization";
      asOfIso?: string;
    }
  ) {
    const range: SaDateRangeKey = options?.range ?? "all";
    const market = options?.market ?? "all";
    const asOfIso = (options?.asOfIso ?? todayIsoDate()).slice(0, 10);
    const currentMonthYm = asOfIso.slice(0, 7);
    const { startIso, endIso } = getDateRangeBounds(range, asOfIso);

    const metrics = saSelectors.getDashboardMetrics(s);
    const dualMetrics = saSelectors.getDualMarketMetrics(s, asOfIso);
    const allTransactions = s.transactions ?? [];
    const allRefunds = s.refundRequests ?? [];
    const allPayouts = s.instructorPayouts ?? [];

    const matchesMarket = (channel: SaFinancialTransaction["channel"]) => {
      if (market === "all") return true;
      if (market === "individual") return channel !== "org_subscription";
      return channel === "org_subscription";
    };

    const filteredTransactions = allTransactions.filter(
      (t) => matchesMarket(t.channel) && isWithinDateRange(t.occurredAt, startIso, endIso)
    );
    const completedTxns = filteredTransactions.filter((t) => t.status === "completed");
    const pendingTxns = filteredTransactions.filter((t) => t.status === "pending");
    const failedTxns = filteredTransactions.filter((t) => t.status === "failed");
    const refundedTxns = filteredTransactions.filter((t) => t.status === "refunded");

    const allMarketCompleted = allTransactions.filter(
      (t) => matchesMarket(t.channel) && t.status === "completed"
    );
    const currentMonthCompleted = allMarketCompleted.filter(
      (t) => (t.occurredAt || "").slice(0, 7) === currentMonthYm
    );

    const sumGross = (list: SaFinancialTransaction[]) =>
      roundMoney(list.reduce((acc, t) => acc + t.grossAmountUsd, 0));
    const sumCommission = (list: SaFinancialTransaction[]) =>
      roundMoney(list.reduce((acc, t) => acc + t.platformCommissionUsd, 0));
    const sumInstructor = (list: SaFinancialTransaction[]) =>
      roundMoney(list.reduce((acc, t) => acc + t.instructorEarningUsd, 0));

    const totalRevenue = sumGross(completedTxns);
    const allTimeRevenue = sumGross(allMarketCompleted);
    const monthlyRevenue = sumGross(currentMonthCompleted);
    const individualCourseRevenue = sumGross(
      completedTxns.filter((t) => t.channel === "individual_course")
    );
    const individualSubscriptionRevenue = sumGross(
      completedTxns.filter((t) => t.channel === "individual_subscription")
    );
    const orgSubscriptionRevenue = sumGross(
      completedTxns.filter((t) => t.channel === "org_subscription")
    );
    const subscriptionRevenue = roundMoney(
      individualSubscriptionRevenue + orgSubscriptionRevenue
    );
    const platformCommission = sumCommission(completedTxns);
    const instructorEarnings = sumInstructor(completedTxns);

    const filteredRefunds = allRefunds.filter(
      (r) => matchesMarket(r.channel) && isWithinDateRange(r.requestedAt, startIso, endIso)
    );
    const refundRequestsProcessedAmount = roundMoney(
      filteredRefunds
        .filter((r) => r.status === "processed" || r.status === "approved")
        .reduce((acc, r) => acc + r.amountUsd, 0)
    );
    const refundedTransactionsAmount = sumGross(refundedTxns);
    // Explicit reconciliation: NEVER mask divergence with Math.max(...)
    const refundReconciliationDelta = roundMoney(
      refundRequestsProcessedAmount - refundedTransactionsAmount
    );
    const hasRefundReconciliationMismatch = Math.abs(refundReconciliationDelta) > 0.01;

    const allPendingRefundItems = allRefunds.filter((r) => r.status === "pending");
    const pendingRefundItems = filteredRefunds.filter((r) => r.status === "pending");
    const pendingRefundsAmount = roundMoney(
      pendingRefundItems.reduce((acc, r) => acc + r.amountUsd, 0)
    );
    const completedTxnIds = new Set(allMarketCompleted.map((t) => t.id));
    const atRiskPendingRefundAmount = roundMoney(
      pendingRefundItems
        .filter((r) => completedTxnIds.has(r.transactionId))
        .reduce((acc, r) => acc + r.amountUsd, 0)
    );

    const txnById = new Map(allTransactions.map((t) => [t.id, t]));
    const payoutMatchesMarket = (p: SaInstructorPayout) => {
      if (market === "all") return true;
      if (market === "organization") return false; // payouts are strictly from marketplace course sales
      const refs = p.transactionIds ?? [];
      if (refs.length === 0) return true;
      return refs.some((txId) => {
        const tx = txnById.get(txId);
        return tx ? matchesMarket(tx.channel) : false;
      });
    };

    const allPendingPayoutItems = allPayouts.filter(
      (p) => p.status === "pending" || p.status === "processing" || p.status === "on_hold"
    );
    const pendingPayoutItems = allPendingPayoutItems.filter(
      (p) => payoutMatchesMarket(p) && isWithinDateRange(p.scheduledDate, startIso, endIso)
    );
    const outstandingPayouts = roundMoney(
      pendingPayoutItems.reduce((acc, p) => acc + p.netPayoutUsd, 0)
    );
    const paidPayouts = roundMoney(
      allPayouts
        .filter(
          (p) =>
            p.status === "paid" &&
            payoutMatchesMarket(p) &&
            isWithinDateRange(p.paidAt ?? p.scheduledDate, startIso, endIso)
        )
        .reduce((acc, p) => acc + p.netPayoutUsd, 0)
    );

    // Date-range accurate chart buckets (daily for 7d, 5-day intervals for 30d, monthly for 90d/12m/all)
    const buckets = getDateRangeBuckets(range, startIso, endIso);
    const revenueTrend = buckets.map((b) => {
      const bTxns = completedTxns.filter((t) =>
        isWithinDateRange(t.occurredAt, b.startIso, b.endIso)
      );
      const individualCourse = sumGross(bTxns.filter((t) => t.channel === "individual_course"));
      const individualSub = sumGross(bTxns.filter((t) => t.channel === "individual_subscription"));
      const orgSub = sumGross(bTxns.filter((t) => t.channel === "org_subscription"));
      return {
        ym: b.startIso.slice(0, 7),
        label: b.label,
        individualCourse,
        individualSub,
        orgSub,
        total: roundMoney(individualCourse + individualSub + orgSub),
      };
    });

    const monthsAxis = getRecentMonths(range === "12m" ? 12 : range === "90d" ? 3 : 6, asOfIso);

    const userRegistrationTrend = monthsAxis.map((ym) => {
      const monthUsers = s.users.filter((u) => (u.registrationDate || "").slice(0, 7) === ym);
      return {
        label: formatMonthLabel(ym),
        value: monthUsers.filter((u) => u.role === "student").length,
        secondary: monthUsers.filter((u) => u.role === "instructor").length,
      };
    });

    // Cumulative active users trend fallback if monthly delta is sparse
    const cumulativeUsersByMonth = monthsAxis.map((ym) => {
      const upToMonth = s.users.filter((u) => (u.registrationDate || "0000-00").slice(0, 7) <= ym);
      return {
        label: formatMonthLabel(ym),
        value: upToMonth.filter((u) => u.role === "student").length,
        secondary: upToMonth.filter((u) => u.role === "instructor").length,
      };
    });

    const coursePublishingTrend = monthsAxis.map((ym) => {
      const createdInMonth = s.courses.filter((c) => (c.createdAt || "").slice(0, 7) === ym);
      const published = createdInMonth.filter((c) => c.status === "published").length;
      const pending = createdInMonth.filter(
        (c) => c.status === "pending_approval" || c.status === "under_review" || c.status === "draft"
      ).length;
      return {
        label: formatMonthLabel(ym),
        value: published,
        secondary: pending,
      };
    });

    const subscriptionTrend = monthsAxis.map((ym) => {
      const activeOrgsUpTo = s.subscriptions.filter(
        (sub) => (sub.startDate || "0000-00").slice(0, 7) <= ym && sub.status !== "expired"
      ).length;
      const indSubTxnsInMonth = allTransactions.filter(
        (t) =>
          t.channel === "individual_subscription" &&
          t.status === "completed" &&
          (t.occurredAt || "").slice(0, 7) === ym
      ).length;
      return {
        label: formatMonthLabel(ym),
        value: activeOrgsUpTo,
        secondary: indSubTxnsInMonth,
      };
    });

    const revenueSourceDistribution = [
      { label: "Individual Courses", value: individualCourseRevenue, color: "#4F46E5" },
      { label: "Individual Subscriptions", value: individualSubscriptionRevenue, color: "#0D9488" },
      { label: "Org Subscriptions", value: orgSubscriptionRevenue, color: "#7C3AED" },
    ];

    // Market-scoped entity lists for KPIs & Operational Status consistency
    const scopedUsers = s.users.filter((u) => {
      if (market === "all") return true;
      if (market === "individual") {
        if (u.role === "student") return u.learnerType === "individual" || u.learnerType === "both";
        if (u.role === "instructor") {
          return s.courses.some(
            (c) => c.instructorId === u.id && (c.marketAvailability === "marketplace_only" || c.marketAvailability === "both")
          );
        }
        return false;
      }
      if (u.role === "student") return u.learnerType === "organization" || u.learnerType === "both";
      return u.role === "org_admin" || u.role === "instructor" || u.role === "super_admin";
    });

    const scopedCourses = s.courses.filter((c) => {
      if (market === "all") return true;
      if (market === "individual") {
        return c.marketAvailability === "marketplace_only" || c.marketAvailability === "both";
      }
      return c.marketAvailability === "organization_only" || c.marketAvailability === "both";
    });

    const scopedOrgs = market === "individual" ? [] : s.organizations;
    const scopedSubscriptions = market === "individual" ? [] : s.subscriptions;

    const newUsersInRange = scopedUsers.filter((u) =>
      isWithinDateRange(u.registrationDate, startIso, endIso)
    );
    const filteredEnrollments = s.enrollments.filter((e) => {
      const marketMatch =
        market === "all" ||
        (market === "individual" ? e.source === "individual_marketplace" : e.source === "organization_assigned");
      return marketMatch && isWithinDateRange(e.enrolledAt, startIso, endIso);
    });

    const failedPaymentItems = allTransactions.filter(
      (t) => t.status === "failed" && matchesMarket(t.channel)
    );
    const pendingPaymentItems = allTransactions.filter(
      (t) => t.status === "pending" && matchesMarket(t.channel)
    );

    const activity = {
      recentTransactions: [...filteredTransactions]
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .slice(0, 8),
      recentTransactionsTotal: filteredTransactions.length,
      recentUsers: scopedUsers
        .filter((u) => isWithinDateRange(u.registrationDate, startIso, endIso))
        .sort((a, b) => b.registrationDate.localeCompare(a.registrationDate))
        .slice(0, 8),
      recentPublishedCourses: scopedCourses
        .filter((c) => c.status === "published" && isWithinDateRange(c.updatedAt, startIso, endIso))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 8),
      pendingCourseApprovals: scopedCourses
        .filter(
          (c) =>
            (c.status === "pending_approval" || c.status === "under_review") &&
            isWithinDateRange(c.updatedAt, startIso, endIso)
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      recentOrganizations: scopedOrgs
        .filter((o) => isWithinDateRange(o.registrationDate, startIso, endIso))
        .sort((a, b) => b.registrationDate.localeCompare(a.registrationDate))
        .slice(0, 6),
      recentSubscriptions: (market === "individual" ? [] : s.subscriptionHistory)
        .filter((sh) => isWithinDateRange(sh.timestamp, startIso, endIso))
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 8),
      recentAuditLogs: s.auditLogs
        .filter((a) => isWithinDateRange(a.timestamp, startIso, endIso))
        .slice(0, 8),
      pendingRefunds: pendingRefundItems,
      allPendingRefundsCount: allPendingRefundItems.length,
      pendingPayouts: pendingPayoutItems,
      allPendingPayoutsCount: allPendingPayoutItems.length,
      failedPayments: failedPaymentItems,
      pendingPayments: pendingPaymentItems,
    };

    const payoutAudit = saSelectors.reconcilePayouts(s);
    const totalCompletedShare = Math.max(1, platformCommission + instructorEarnings);
    const commissionSharePct = Math.round((platformCommission / totalCompletedShare) * 100);
    const instructorSharePct = 100 - commissionSharePct;
    const noticeDays = s.settings.notifications.subscriptionExpiryNoticeDays || 30;
    const scopedSubStatuses = scopedSubscriptions.map((sub) =>
      computeSubscriptionStatus(sub.renewalDate, sub.status, noticeDays)
    );

    return {
      range,
      market,
      asOfIso,
      startIso,
      endIso,
      currentMonthYm,
      metrics,
      dualMetrics,
      payoutAudit,
      scoped: {
        users: scopedUsers,
        courses: scopedCourses,
        organizations: scopedOrgs,
        subscriptionsCount: scopedSubscriptions.length,
        activeSubscriptions: scopedSubStatuses.filter((st) => st === "active" || st === "trial").length,
        expiringSubscriptions: scopedSubStatuses.filter((st) => st === "expiring").length,
        expiredSubscriptions: scopedSubStatuses.filter((st) => st === "expired").length,
      },
      kpis: {
        totalRegisteredUsers: scopedUsers.length,
        activeLearners: scopedUsers.filter((u) => u.role === "student" && u.status === "active").length,
        totalStudentsScoped: scopedUsers.filter((u) => u.role === "student").length,
        newUsersInRange: newUsersInRange.length,
        totalInstructors: scopedUsers.filter((u) => u.role === "instructor").length,
        totalOrganizations: scopedOrgs.length,
        activeOrganizations: scopedOrgs.filter((o) => o.status === "active").length,
        pendingOrganizations: scopedOrgs.filter((o) => o.status === "pending").length,
        publishedCourses: scopedCourses.filter((c) => c.status === "published").length,
        totalCoursesScoped: scopedCourses.length,
        pendingCourseReviews: scopedCourses.filter(
          (c) => c.status === "pending_approval" || c.status === "under_review"
        ).length,
        totalPlatformRevenue: totalRevenue,
        allTimePlatformRevenue: allTimeRevenue,
        monthlyRevenue,
        subscriptionRevenue,
        individualCourseSales: individualCourseRevenue,
        individualCourseSalesCount: completedTxns.filter((t) => t.channel === "individual_course").length,
        pendingRefundsCount: pendingRefundItems.length,
        pendingRefundsAmount,
        pendingPayoutsCount: pendingPayoutItems.length,
        outstandingPayouts,
        enrollmentsInRange: filteredEnrollments.length,
      },
      financial: {
        totalRevenue,
        allTimeRevenue,
        monthlyRevenue,
        individualCourseRevenue,
        individualSubscriptionRevenue,
        orgSubscriptionRevenue,
        subscriptionRevenue,
        instructorEarnings,
        platformCommission,
        netRetainedRevenue: platformCommission,
        commissionSharePct,
        instructorSharePct,
        refundAmount: refundedTransactionsAmount,
        processedRefundAmount: refundRequestsProcessedAmount,
        refundedTransactionsAmount,
        refundReconciliationDelta,
        hasRefundReconciliationMismatch,
        atRiskPendingRefundAmount,
        pendingRefundsAmount,
        pendingRefundsCount: pendingRefundItems.length,
        outstandingPayouts,
        paidPayouts,
        completedCount: completedTxns.length,
        pendingCount: pendingTxns.length,
        pendingAmount: sumGross(pendingTxns),
        failedCount: failedTxns.length,
        failedAmount: sumGross(failedTxns),
        refundedCount: refundedTxns.length,
        refundedAmount: refundedTransactionsAmount,
        totalTransactionsInRange: filteredTransactions.length,
      },
      trends: {
        revenueTrend,
        userRegistrationTrend,
        cumulativeUsersByMonth,
        coursePublishingTrend,
        subscriptionTrend,
        revenueSourceDistribution,
      },
      activity,
      alerts: saSelectors.getAdminAlerts(s),
    };
  },

  can(s: SaStoreState, category: SaPermissionCategory, action: keyof SaPermissionActionSet): boolean {
    const role = s.roles.find((r) => r.id === s.activePrototypeRoleId) ?? s.roles[0];
    if (!role) return true;
    return Boolean(role.permissions[category]?.[action]);
  },

  getActiveRole(s: SaStoreState): SaRoleDefinition | undefined {
    return s.roles.find((r) => r.id === s.activePrototypeRoleId) ?? s.roles[0];
  },

  getRoleAssignedCount(s: SaStoreState, roleSlug: string): number {
    return s.users.filter((u) => u.role === roleSlug).length;
  },

  getPlanAssignedOrgsCount(s: SaStoreState, planId: string): number {
    return s.subscriptions.filter((sub) => sub.planId === planId).length;
  },

  buildBackupDocument(s: SaStoreState) {
    const payload = extractPayload(s);
    const json = JSON.stringify(payload);
    return {
      app: "HRX SOFTWARE SOLUTION — Super Admin Prototype",
      version: SA_STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      recordsCount: countRecords(payload),
      checksum: makeChecksum(json),
      data: payload,
    };
  },

  previewAnnouncementRecipients(
    s: SaStoreState,
    audience: SaAnnouncement["audience"],
    targetOrgId?: string
  ): SaUser[] {
    return resolveRecipients(s, audience, targetOrgId);
  },

  /**
   * Organization-only learning overview strictly derived from memberships,
   * assignments, and organization_assigned enrollments (excludes individual_marketplace).
   */
  getOrganizationLearningOverview(s: SaStoreState, orgId: string) {
    const orgMemberships = s.organizationMemberships.filter((m) => m.organizationId === orgId);
    const activeMemberships = orgMemberships.filter((m) => m.status === "active");
    const formerMemberships = orgMemberships.filter((m) => m.status === "left");
    const learnerIds = new Set(
      activeMemberships.filter((m) => m.role === "student").map((m) => m.userId)
    );
    const assignments = s.courseAssignments.filter((a) => a.organizationId === orgId);
    const orgEnrollments = s.enrollments.filter(
      (e) => e.source === "organization_assigned" && e.organizationId === orgId
    );
    const averageProgressPct =
      orgEnrollments.length > 0
        ? Math.round(
            orgEnrollments.reduce((acc, e) => acc + e.progressPct, 0) / orgEnrollments.length
          )
        : null;
    const teams = s.teams.filter((t) => t.organizationId === orgId);
    const teamSummaries = teams.map((t) => {
      const teamActiveMembers = activeMemberships.filter((m) => m.teamId === t.id);
      const teamAssignments = assignments.filter((a) => a.teamId === t.id);
      return {
        team: t,
        memberCount: teamActiveMembers.length,
        assignmentsCount: teamAssignments.length,
        activeAssignmentsCount: teamAssignments.filter(
          (a) => a.status === "assigned" || a.status === "in_progress"
        ).length,
        completedAssignmentsCount: teamAssignments.filter((a) => a.status === "completed").length,
      };
    });
    return {
      totalOrgLearners: learnerIds.size,
      activeMemberships: activeMemberships.length,
      formerMemberships: formerMemberships.length,
      totalAssignments: assignments.length,
      assignedAssignments: assignments.filter((a) => a.status === "assigned").length,
      inProgressAssignments: assignments.filter((a) => a.status === "in_progress").length,
      completedAssignments: assignments.filter((a) => a.status === "completed").length,
      cancelledAssignments: assignments.filter((a) => a.status === "cancelled").length,
      orgEnrollments,
      averageProgressPct,
      teamSummaries,
    };
  },
};

export function useSaPermission(category: SaPermissionCategory, action: keyof SaPermissionActionSet): boolean {
  const s = useSaStore();
  return saSelectors.can(s, category, action);
}

function appendAudit(
  prev: SaStoreState,
  entry: Omit<SaAuditLogEntry, "id" | "auditCode" | "timestamp" | "source">
): SaAuditLogEntry {
  return {
    ...entry,
    id: makeId("aud"),
    auditCode: makeAuditCode(prev.auditLogs.length),
    timestamp: nowStamp(),
    source: "recorded_session",
  };
}

function updateState(updater: (prev: SaStoreState) => SaStoreState) {
  state = updater(state);
  emit();
}

const VALID_MARKET_AVAILABILITIES: readonly SaMarketAvailability[] = [
  "marketplace_only",
  "organization_only",
  "both",
];

const VALID_COURSE_VISIBILITIES: readonly SaCourseVisibility[] = [
  "public",
  "restricted",
  "hidden",
];

export function resolveRecipients(
  s: SaStoreState,
  audience: SaAnnouncement["audience"],
  targetOrgId?: string
): SaUser[] {
  const cleanOrgId = targetOrgId?.trim() || undefined;
  const activeMemberIdsByOrg = new Set(
    s.organizationMemberships
      .filter((m) => m.status === "active" && (!cleanOrgId || m.organizationId === cleanOrgId))
      .map((m) => m.userId)
  );
  const individualEnrolledUserIds = new Set(
    s.enrollments
      .filter((e) => e.source === "individual_marketplace")
      .map((e) => e.studentId)
  );

  // Guard: never leak an org-scoped announcement to unrelated individual marketplace learners
  if (audience === "individual_learners" && cleanOrgId) {
    return [];
  }

  const seen = new Set<string>();
  const matched: SaUser[] = [];
  for (const u of s.users) {
    if (seen.has(u.id)) continue;
    if (u.status === "suspended") continue;

    let include = false;
    if (audience === "individual_learners") {
      include =
        u.role === "student" &&
        (u.learnerType === "individual" ||
          u.learnerType === "both" ||
          individualEnrolledUserIds.has(u.id));
    } else if (audience === "organization_learners") {
      include = u.role === "student" && activeMemberIdsByOrg.has(u.id);
    } else if (audience === "all") {
      include = !cleanOrgId || activeMemberIdsByOrg.has(u.id);
    } else if (audience === "organizations") {
      include = !cleanOrgId || activeMemberIdsByOrg.has(u.id);
    } else if (audience === "org_admins") {
      include =
        (u.role === "org_admin" || u.role === "super_admin") &&
        (!cleanOrgId || activeMemberIdsByOrg.has(u.id));
    } else if (audience === "instructors") {
      include = u.role === "instructor" && (!cleanOrgId || activeMemberIdsByOrg.has(u.id));
    } else if (audience === "students") {
      include = u.role === "student" && (!cleanOrgId || activeMemberIdsByOrg.has(u.id));
    }

    if (include) {
      seen.add(u.id);
      matched.push(u);
    }
  }
  return matched;
}

function buildDeliveryRecords(
  s: SaStoreState,
  ann: SaAnnouncement
): SaNotificationRecord[] {
  const existingKeys = new Set(
    s.notifications
      .filter((n) => n.announcementId === ann.id)
      .map((n) => n.recipientUserId)
  );
  const recipients = resolveRecipients(s, ann.audience, ann.targetOrganizationId);
  const deliveredAt = nowStamp();
  return recipients
    .filter((u) => !existingKeys.has(u.id))
    .map((u) => ({
      id: makeId("ntf"),
      announcementId: ann.id,
      announcementTitle: ann.title,
      recipientUserId: u.id,
      recipientName: u.fullName,
      recipientEmail: u.email,
      recipientRole: u.role,
      organizationName: u.organizationName,
      deliveredAt,
      read: false,
      isSimulated: true,
    }));
}

export const saActions = {
  // Active Prototype Role Preview
  setActivePrototypeRole(roleId: string) {
    const role = state.roles.find((r) => r.id === roleId);
    if (!role) return;
    updateState((prev) => ({ ...prev, activePrototypeRoleId: roleId }));
    pushSaToast({
      type: "info",
      title: `Previewing role: ${role.name}`,
      message: "Prototype UI permissions now follow this role's matrix (client-side simulation).",
    });
  },

  // Organizations
  createOrganization(
    payload: Omit<SaOrganization, "id" | "code" | "registrationDate" | "logoInitials" | "source">,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    if (state.organizations.some((o) => o.name.trim().toLowerCase() === payload.name.trim().toLowerCase())) {
      return { ok: false, error: "An organization with this name already exists." };
    }
    if (state.organizations.some((o) => o.contactEmail.trim().toLowerCase() === payload.contactEmail.trim().toLowerCase())) {
      return { ok: false, error: "An organization with this contact email already exists." };
    }
    const id = makeId("org");
    const num = String(state.organizations.length + 1).padStart(3, "0");
    const initials = payload.name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "OR";
    const record: SaOrganization = {
      ...payload,
      id,
      code: `ORG-${initials}-${num}`,
      logoInitials: initials,
      registrationDate: new Date().toISOString().slice(0, 10),
      source: "recorded_session",
    };
    const plan = state.plans.find((p) => p.id === payload.planId) ?? state.plans[0];
    const subId = makeId("subscr");
    const renewalDate = addDaysIso(record.registrationDate, plan?.durationDays ?? 365);

    updateState((prev) => ({
      ...prev,
      organizations: [record, ...prev.organizations],
      subscriptions: [
        {
          id: subId,
          subscriptionCode: `SUB-${initials}-${num}`,
          organizationId: record.id,
          organizationName: record.name,
          planId: plan.id,
          planName: plan.name,
          tier: plan.tier,
          status: record.subscriptionStatus,
          startDate: record.registrationDate,
          renewalDate,
          monthlyFeeUsd: plan.monthlyPriceUsd,
          autoRenew: false,
          seatsUsed: 0,
          seatsLimit: plan.maxUsers,
          isSimulated: true,
        },
        ...prev.subscriptions,
      ],
      subscriptionHistory: [
        {
          id: makeId("sh"),
          subscriptionId: subId,
          organizationName: record.name,
          action: "assigned",
          toPlan: plan.name,
          amountUsd: plan.monthlyPriceUsd,
          performedBy: actor,
          timestamp: nowStamp(),
          notes: "Initial simulated plan assigned on organization creation.",
        },
        ...prev.subscriptionHistory,
      ],
      auditLogs: [
        appendAudit(prev, {
          action: "organization.created",
          module: "Organizations",
          performedBy: actor,
          entityType: "Organization",
          entityId: record.id,
          affectedEntity: `${record.name} (${record.code})`,
          organizationName: record.name,
          status: "success",
          details: `Created organization with plan '${plan.name}'.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Organization created", message: `${record.name} (${record.code})` });
    return { ok: true };
  },

  updateOrganization(id: string, patch: Partial<SaOrganization>, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.organizations.find((o) => o.id === id);
    if (!existing) return { ok: false, error: "Organization not found." };
    const nextName = patch.name !== undefined ? patch.name.trim() : undefined;
    if (nextName !== undefined && !nextName) {
      return { ok: false, error: "Organization name cannot be empty." };
    }
    if (nextName && state.organizations.some((o) => o.id !== id && o.name.trim().toLowerCase() === nextName.toLowerCase())) {
      return { ok: false, error: "Another organization already uses this name." };
    }
    const effectivePatch = nextName !== undefined ? { ...patch, name: nextName } : patch;
    updateState((prev) => ({
      ...prev,
      organizations: prev.organizations.map((o) => (o.id === id ? { ...o, ...effectivePatch } : o)),
      users: nextName
        ? prev.users.map((u) => (u.organizationId === id ? { ...u, organizationName: nextName } : u))
        : prev.users,
      courses: nextName
        ? prev.courses.map((c) => (c.organizationId === id ? { ...c, organizationName: nextName } : c))
        : prev.courses,
      subscriptions: nextName
        ? prev.subscriptions.map((s) => (s.organizationId === id ? { ...s, organizationName: nextName } : s))
        : prev.subscriptions,
      departments: nextName
        ? prev.departments.map((d) => (d.organizationId === id ? { ...d, organizationName: nextName } : d))
        : prev.departments,
      tickets: nextName
        ? prev.tickets.map((t) => (t.organizationId === id ? { ...t, organizationName: nextName } : t))
        : prev.tickets,
      certificates: nextName
        ? prev.certificates.map((c) => (c.organizationId === id ? { ...c, organizationName: nextName } : c))
        : prev.certificates,
      announcements: nextName
        ? prev.announcements.map((a) => (a.targetOrganizationId === id ? { ...a, targetOrganization: nextName } : a))
        : prev.announcements,
      auditLogs: [
        appendAudit(prev, {
          action: "organization.updated",
          module: "Organizations",
          performedBy: actor,
          entityType: "Organization",
          entityId: id,
          affectedEntity: `${nextName ?? existing.name} (${existing.code})`,
          organizationName: nextName ?? existing.name,
          status: "success",
          details: "Updated organization details and synced related references.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Organization updated", message: nextName ?? existing.name });
    return { ok: true };
  },

  async syncLiveOrganizations() {
    const liveOrgs = await tryFetchLiveOrganizationsAndRequests();
    if (liveOrgs.length === 0) return;
    updateState((prev) => {
      const nonLive = prev.organizations.filter(
        (o) => !o.id.startsWith("live-onb-") && !o.id.startsWith("live-org-")
      );
      return {
        ...prev,
        organizations: [...liveOrgs, ...nonLive],
      };
    });
  },

  setOrganizationStatus(id: string, status: SaOrganizationStatus, actor = "Super Admin") {
    const existing = state.organizations.find((o) => o.id === id);
    if (!existing) return;

    if (id.startsWith("live-onb-") && (status === "active" || status === "rejected")) {
      const action =
        status === "active"
          ? approveLiveOnboardingRequest(id)
          : rejectLiveOnboardingRequest(id);
      void action.then(async (res) => {
        if (!res.ok) {
          pushSaToast({
            type: "error",
            title: "Approval update failed",
            message: res.error ?? existing.name,
          });
          return;
        }
        updateState((prev) => ({
          ...prev,
          organizations: prev.organizations.map((o) =>
            o.id === id ? { ...o, status } : o
          ),
          auditLogs: [
            appendAudit(prev, {
              action: `organization.${status}`,
              module: "Organizations",
              performedBy: actor,
              entityType: "Organization",
              entityId: id,
              affectedEntity: `${existing.name} (${existing.code})`,
              organizationName: existing.name,
              status: status === "rejected" ? "warning" : "success",
              details: `Business onboarding request status changed from '${existing.status}' to '${status}' in PostgreSQL.`,
            }),
            ...prev.auditLogs,
          ],
        }));
        pushSaToast({
          type: status === "rejected" ? "warning" : "success",
          title: `Organization ${status}`,
          message: existing.name,
        });
        await saActions.syncLiveOrganizations();
      });
      return;
    }

    updateState((prev) => ({
      ...prev,
      organizations: prev.organizations.map((o) => (o.id === id ? { ...o, status } : o)),
      auditLogs: [
        appendAudit(prev, {
          action: `organization.${status}`,
          module: "Organizations",
          performedBy: actor,
          entityType: "Organization",
          entityId: id,
          affectedEntity: `${existing.name} (${existing.code})`,
          organizationName: existing.name,
          status: status === "rejected" || status === "inactive" ? "warning" : "success",
          details: `Organization status changed from '${existing.status}' to '${status}'. Related users and courses were preserved.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: status === "rejected" ? "warning" : "success",
      title: `Organization ${status}`,
      message: existing.name,
    });
  },

  // Users
  createUser(
    payload: Omit<
      SaUser,
      "id" | "userCode" | "registrationDate" | "lastActive" | "issuesCount" | "source" | "learnerType"
    > & { learnerType?: SaLearnerType },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const emailNorm = payload.email.trim().toLowerCase();
    if (state.users.some((u) => u.email.trim().toLowerCase() === emailNorm)) {
      return { ok: false, error: "A user with this email already exists in the directory." };
    }
    const cleanOrgId =
      typeof payload.organizationId === "string" && payload.organizationId.trim()
        ? payload.organizationId.trim()
        : undefined;
    if (payload.role === "student" && payload.learnerType === "individual" && cleanOrgId) {
      return {
        ok: false,
        error: "An individual marketplace learner cannot be assigned an organizationId directly.",
      };
    }
    const isIndependentStudent =
      payload.role === "student" && (payload.learnerType === "individual" || !cleanOrgId);
    const org = cleanOrgId ? state.organizations.find((o) => o.id === cleanOrgId) : undefined;
    if (!isIndependentStudent && !org) {
      return { ok: false, error: "Selected organization does not exist." };
    }
    if (cleanOrgId && !org) {
      return { ok: false, error: "Selected organization does not exist." };
    }
    const prefix = payload.role === "super_admin" ? "SA" : payload.role === "org_admin" ? "OA" : payload.role === "instructor" ? "INS" : "STU";
    const resolvedLearnerType: SaLearnerType | undefined =
      payload.role === "student"
        ? payload.learnerType ?? (org ? "organization" : "individual")
        : payload.learnerType;
    const today = todayIsoDate();
    const record: SaUser = {
      ...payload,
      id: makeId("usr"),
      email: emailNorm,
      organizationId: org?.id,
      organizationName: org ? org.name : "Individual Marketplace",
      learnerType: resolvedLearnerType,
      userCode: `${prefix}-${Math.floor(1000 + Math.random() * 8999)}`,
      registrationDate: today,
      lastActive: "Never (just created)",
      issuesCount: 0,
      source: "recorded_session",
    };
    const membership: SaOrganizationMembership | undefined = org
      ? {
          id: makeId("mem"),
          userId: record.id,
          organizationId: org.id,
          role: record.role,
          status: "active",
          joinedAt: today,
        }
      : undefined;
    updateState((prev) => ({
      ...prev,
      users: [record, ...prev.users],
      organizationMemberships: membership
        ? [membership, ...prev.organizationMemberships]
        : prev.organizationMemberships,
      subscriptions: org
        ? prev.subscriptions.map((s) =>
            s.organizationId === org.id ? { ...s, seatsUsed: s.seatsUsed + 1 } : s
          )
        : prev.subscriptions,
      auditLogs: [
        appendAudit(prev, {
          action: "user.created",
          module: "Users",
          performedBy: actor,
          entityType: "User",
          entityId: record.id,
          affectedEntity: `${record.fullName} (${record.email})`,
          organizationName: record.organizationName,
          status: "success",
          details: `Added prototype account with role '${record.roleLabel}'${resolvedLearnerType ? ` (${resolvedLearnerType})` : ""}.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "User added", message: `${record.fullName} (${record.userCode})` });
    return { ok: true };
  },

  updateUser(id: string, patch: Partial<SaUser>, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.users.find((u) => u.id === id);
    if (!existing) return { ok: false, error: "User not found." };

    const hasOrgPatch = Object.prototype.hasOwnProperty.call(patch, "organizationId");
    const nextOrgId = hasOrgPatch
      ? typeof patch.organizationId === "string" && patch.organizationId.trim()
        ? patch.organizationId.trim()
        : undefined
      : existing.organizationId;
    const orgChanged = hasOrgPatch && nextOrgId !== existing.organizationId;

    const nextOrg = nextOrgId
      ? state.organizations.find((o) => o.id === nextOrgId)
      : undefined;
    if (hasOrgPatch && nextOrgId && !nextOrg) {
      return { ok: false, error: "Selected organization does not exist." };
    }

    if (orgChanged) {
      const activeMemberships = state.organizationMemberships.filter(
        (m) => m.userId === id && m.status === "active"
      );
      if (activeMemberships.length > 0 && (!nextOrgId || !activeMemberships.some((m) => m.organizationId === nextOrgId))) {
        return {
          ok: false,
          error:
            "Organization cannot be changed directly while active membership records exist. Manage organization affiliation via Organizations → Memberships.",
        };
      }
      if (nextOrgId && !activeMemberships.some((m) => m.organizationId === nextOrgId)) {
        return {
          ok: false,
          error:
            "Cannot assign an organization without an active membership record. Add the user via Organizations → Memberships.",
        };
      }
    }

    const resolvedOrgName = hasOrgPatch
      ? nextOrg
        ? nextOrg.name
        : "Individual Marketplace"
      : existing.organizationName;

    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === id
          ? {
              ...u,
              ...patch,
              organizationId: hasOrgPatch ? nextOrgId : u.organizationId,
              organizationName: hasOrgPatch ? resolvedOrgName : u.organizationName,
            }
          : u
      ),
      auditLogs: [
        appendAudit(prev, {
          action: "user.updated",
          module: "Users",
          performedBy: actor,
          entityType: "User",
          entityId: id,
          affectedEntity: `${patch.fullName ?? existing.fullName} (${existing.userCode})`,
          organizationName: resolvedOrgName,
          status: "success",
          details: "Updated permitted user profile information.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "User updated", message: patch.fullName ?? existing.fullName });
    return { ok: true };
  },

  setUserStatus(id: string, status: SaUserStatus, actor = "Super Admin") {
    const existing = state.users.find((u) => u.id === id);
    if (!existing) return;
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, status } : u)),
      securityEvents:
        status === "suspended"
          ? [
              {
                id: makeId("sec"),
                eventType: "account_suspended",
                userId: id,
                actor,
                role: "Super Admin",
                location: "Admin Console",
                deviceSummary: "Web Session",
                severity: "warning",
                status: "resolved",
                reviewStatus: "pending_review",
                timestamp: nowStamp(),
                details: `Suspended account ${existing.email} (${existing.userCode}).`,
                source: "recorded_session",
              },
              ...prev.securityEvents,
            ]
          : prev.securityEvents,
      auditLogs: [
        appendAudit(prev, {
          action: `user.${status}`,
          module: "Users",
          performedBy: actor,
          entityType: "User",
          entityId: id,
          affectedEntity: `${existing.fullName} (${existing.userCode})`,
          organizationName: existing.organizationName,
          status: status === "suspended" ? "warning" : "success",
          details: `Account status changed from '${existing.status}' to '${status}'.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: status === "suspended" ? "warning" : "success",
      title: `Account ${status}`,
      message: existing.fullName,
    });
  },

  // Roles & Permissions
  createRole(name: string, description: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, error: "Role name is required." };
    if (state.roles.some((r) => r.name.toLowerCase() === trimmed.toLowerCase())) {
      return { ok: false, error: "A role with this name already exists." };
    }
    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    const empty: SaPermissionActionSet = { view: false, create: false, edit: false, approve: false, export: false };
    const role: SaRoleDefinition = {
      id: makeId("role"),
      name: trimmed,
      slug: slug || makeId("custom"),
      description: description.trim() || "Custom administrative role.",
      isSystem: false,
      assignedUsersCount: 0,
      permissions: {
        dashboard: { ...empty, view: true },
        organizations: { ...empty },
        users: { ...empty },
        roles: { ...empty },
        courses: { ...empty },
        academic: { ...empty },
        subscriptions: { ...empty },
        analytics: { ...empty },
        support: { ...empty },
        announcements: { ...empty },
        certificates: { ...empty },
        auditLogs: { ...empty },
        security: { ...empty },
        data: { ...empty },
        settings: { ...empty },
      },
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    updateState((prev) => ({
      ...prev,
      roles: [...prev.roles, role],
      auditLogs: [
        appendAudit(prev, {
          action: "role.created",
          module: "Roles & Permissions",
          performedBy: actor,
          entityType: "Role",
          entityId: role.id,
          affectedEntity: role.name,
          organizationName: "Platform Wide",
          status: "success",
          details: "Created custom administrative role definition.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Role created", message: role.name });
    return { ok: true };
  },

  deleteRole(roleId: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const role = state.roles.find((r) => r.id === roleId);
    if (!role) return { ok: false, error: "Role not found." };
    if (role.isSystem || role.isProtected) {
      return { ok: false, error: "System and protected baseline roles cannot be deleted." };
    }
    const assignedCount = state.users.filter((u) => u.role === role.slug).length;
    if (assignedCount > 0) {
      pushSaToast({
        type: "warning",
        title: "Role cannot be deleted",
        message: `${assignedCount} user(s) are currently assigned to '${role.name}'. Reassign them first.`,
      });
      return {
        ok: false,
        error: `Cannot delete role '${role.name}' while ${assignedCount} user(s) are assigned to it.`,
      };
    }
    updateState((prev) => ({
      ...prev,
      activePrototypeRoleId: prev.activePrototypeRoleId === roleId ? "role-super-admin" : prev.activePrototypeRoleId,
      roles: prev.roles.filter((r) => r.id !== roleId),
      auditLogs: [
        appendAudit(prev, {
          action: "role.deleted",
          module: "Roles & Permissions",
          performedBy: actor,
          entityType: "Role",
          entityId: roleId,
          affectedEntity: role.name,
          organizationName: "Platform Wide",
          status: "warning",
          details: "Removed custom administrative role.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Custom role removed", message: role.name });
    return { ok: true };
  },

  updateRolePermissions(
    roleId: string,
    permissions: Record<SaPermissionCategory, SaPermissionActionSet>,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const role = state.roles.find((r) => r.id === roleId);
    if (!role) return { ok: false, error: "Role not found." };
    if (role.isProtected) {
      return { ok: false, error: "Protected baseline roles cannot be modified." };
    }
    const validCategories = new Set(PERMISSION_CATEGORIES.map((c) => c.key));
    const validActions: Array<keyof SaPermissionActionSet> = ["view", "create", "edit", "approve", "export"];
    for (const [catKey, actionSet] of Object.entries(permissions)) {
      if (!validCategories.has(catKey as SaPermissionCategory)) {
        return { ok: false, error: `Invalid permission category "${catKey}".` };
      }
      if (!actionSet || typeof actionSet !== "object") {
        return { ok: false, error: `Invalid permission set for category "${catKey}".` };
      }
      for (const act of validActions) {
        if (typeof actionSet[act] !== "boolean") {
          return { ok: false, error: `Permission "${catKey}.${act}" must be a boolean.` };
        }
      }
    }
    updateState((prev) => ({
      ...prev,
      roles: prev.roles.map((r) =>
        r.id === roleId ? { ...r, permissions, updatedAt: new Date().toISOString().slice(0, 10) } : r
      ),
      securityEvents: [
        {
          id: makeId("sec"),
          eventType: "permission_updated",
          actor,
          role: "Super Admin",
          location: "Admin Console",
          deviceSummary: "Web Session",
          severity: "info",
          status: "resolved",
          reviewStatus: "pending_review",
          timestamp: nowStamp(),
          details: `Updated permission matrix for role '${role.name}'.`,
          source: "recorded_session",
        },
        ...prev.securityEvents,
      ],
      auditLogs: [
        appendAudit(prev, {
          action: "role.permissions.updated",
          module: "Roles & Permissions",
          performedBy: actor,
          entityType: "Role",
          entityId: roleId,
          affectedEntity: role.name,
          organizationName: "Platform Wide",
          status: "success",
          details: "Saved updated permission matrix for administrative role.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Permissions saved", message: role.name });
    return { ok: true };
  },

  // Courses Governance
  reviewCourse(id: string, status: SaCourseStatus, reviewNotes: string, actor = "Super Admin") {
    const existing = state.courses.find((c) => c.id === id);
    if (!existing) return;
    const pubStatus =
      status === "published"
        ? "published"
        : status === "rejected" || status === "draft" || status === "archived"
          ? "unpublished"
          : "pending";
    const reviewEntry = {
      id: makeId("crh"),
      reviewer: actor,
      decision: status,
      notes: reviewNotes.trim() || `Status set to ${status.replace(/_/g, " ")}.`,
      timestamp: nowStamp(),
    };
    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              publicationStatus: pubStatus,
              reviewNotes: reviewNotes.trim(),
              rejectionReason: status === "rejected" ? reviewNotes.trim() : undefined,
              updatedAt: new Date().toISOString().slice(0, 10),
              reviewHistory: [reviewEntry, ...(c.reviewHistory ?? [])],
            }
          : c
      ),
      auditLogs: [
        appendAudit(prev, {
          action: `course.${status}`,
          module: "Courses",
          performedBy: actor,
          entityType: "Course",
          entityId: id,
          affectedEntity: `${existing.title} (${existing.courseCode})`,
          organizationName: existing.organizationName,
          status: status === "rejected" ? "warning" : "success",
          details: reviewEntry.notes,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: status === "rejected" ? "warning" : "success",
      title: `Course ${status.replace(/_/g, " ")}`,
      message: existing.title,
    });
  },

  updateCourseMarket(
    courseId: string,
    marketAvailability: SaMarketAvailability,
    visibility: SaCourseVisibility,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.courses.find((c) => c.id === courseId);
    if (!existing) {
      return { ok: false, error: "Course not found in prototype catalog." };
    }
    if (existing.source === "live_api") {
      return { ok: false, error: "Live backend courses cannot be edited locally." };
    }
    if (!VALID_MARKET_AVAILABILITIES.includes(marketAvailability)) {
      return { ok: false, error: "Invalid market availability value." };
    }
    if (!VALID_COURSE_VISIBILITIES.includes(visibility)) {
      return { ok: false, error: "Invalid visibility value." };
    }
    updateState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) =>
        c.id === courseId
          ? {
              ...c,
              marketAvailability,
              visibility,
              updatedAt: todayIsoDate(),
            }
          : c
      ),
      auditLogs: [
        appendAudit(prev, {
          action: "course.market.updated",
          module: "Courses",
          performedBy: actor,
          entityType: "Course",
          entityId: courseId,
          affectedEntity: `${existing.title} (${existing.courseCode})`,
          organizationName: existing.organizationName,
          status: "success",
          details: `Updated market availability from '${existing.marketAvailability ?? "unspecified"}' to '${marketAvailability}' and visibility from '${existing.visibility ?? "unspecified"}' to '${visibility}'. Existing enrollments and assignments preserved.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "success",
      title: "Course market settings saved",
      message: `${existing.courseCode} → ${marketAvailability.replace(/_/g, " ")} (${visibility})`,
    });
    return { ok: true };
  },

  // Academic Management (CRUD + duplicate guard + safe delete)
  createDepartment(payload: Omit<SaDepartment, "id" | "courseCount" | "studentCount">, actor = "Super Admin"): { ok: boolean; error?: string } {
    if (state.departments.some((d) => d.name.trim().toLowerCase() === payload.name.trim().toLowerCase() && d.organizationName === payload.organizationName)) {
      return { ok: false, error: "Department already exists in this organization." };
    }
    const record: SaDepartment = { ...payload, id: makeId("dept"), courseCount: 0, studentCount: 0 };
    updateState((prev) => ({
      ...prev,
      departments: [record, ...prev.departments],
      auditLogs: [
        appendAudit(prev, { action: "academic.department.created", module: "Academic Management", performedBy: actor, entityType: "Department", entityId: record.id, affectedEntity: `${record.name} (${record.code})`, organizationName: record.organizationName, status: "success", details: "Created academic department." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Department created", message: record.name });
    return { ok: true };
  },
  updateDepartment(id: string, patch: Partial<SaDepartment>, actor = "Super Admin") {
    const existing = state.departments.find((d) => d.id === id);
    if (!existing) return;
    const nextName = patch.name ?? existing.name;
    updateState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      categories: patch.name
        ? prev.categories.map((c) => (c.departmentId === id || c.departmentName === existing.name ? { ...c, departmentId: id, departmentName: nextName } : c))
        : prev.categories,
      programs: patch.name
        ? prev.programs.map((p) => (p.departmentId === id || p.departmentName === existing.name ? { ...p, departmentId: id, departmentName: nextName } : p))
        : prev.programs,
      subjects: patch.name
        ? prev.subjects.map((s) => (s.departmentId === id || s.departmentName === existing.name ? { ...s, departmentId: id, departmentName: nextName } : s))
        : prev.subjects,
      auditLogs: [
        appendAudit(prev, { action: "academic.department.updated", module: "Academic Management", performedBy: actor, entityType: "Department", entityId: id, affectedEntity: nextName, organizationName: existing.organizationName, status: "success", details: "Updated academic department and synced child references." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Department updated" });
  },
  deleteDepartment(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.departments.find((d) => d.id === id);
    if (!existing) return { ok: false, error: "Department not found." };
    const catRef = state.categories.some((c) => c.departmentId === id || c.departmentName === existing.name);
    const progRef = state.programs.some((p) => p.departmentId === id || p.departmentName === existing.name);
    const subRef = state.subjects.some((s) => s.departmentId === id || s.departmentName === existing.name);
    if (catRef || progRef || subRef) {
      return {
        ok: false,
        error: "Cannot delete department while categories, programs, or subjects reference it.",
      };
    }
    updateState((prev) => ({
      ...prev,
      departments: prev.departments.filter((d) => d.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.department.deleted", module: "Academic Management", performedBy: actor, entityType: "Department", entityId: id, affectedEntity: existing.name, organizationName: existing.organizationName, status: "warning", details: "Deleted unreferenced academic department." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Department deleted" });
    return { ok: true };
  },

  createCategory(payload: Omit<SaAcademicCategory, "id" | "slug" | "courseCount">, actor = "Super Admin"): { ok: boolean; error?: string } {
    if (state.categories.some((c) => c.name.trim().toLowerCase() === payload.name.trim().toLowerCase())) {
      return { ok: false, error: "A category with this name already exists." };
    }
    const slug = payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const record: SaAcademicCategory = { ...payload, id: makeId("cat"), slug, courseCount: 0 };
    updateState((prev) => ({
      ...prev,
      categories: [record, ...prev.categories],
      auditLogs: [
        appendAudit(prev, { action: "academic.category.created", module: "Academic Management", performedBy: actor, entityType: "Category", entityId: record.id, affectedEntity: record.name, organizationName: "Platform Wide", status: "success", details: "Added academic course category." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Category added", message: record.name });
    return { ok: true };
  },
  updateCategory(id: string, patch: Partial<SaAcademicCategory>, actor = "Super Admin") {
    const existing = state.categories.find((c) => c.id === id);
    if (!existing) return;
    updateState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      auditLogs: [
        appendAudit(prev, { action: "academic.category.updated", module: "Academic Management", performedBy: actor, entityType: "Category", entityId: id, affectedEntity: patch.name ?? existing.name, organizationName: "Platform Wide", status: "success", details: "Updated academic category." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Category updated" });
  },
  deleteCategory(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.categories.find((c) => c.id === id);
    if (!existing) return { ok: false, error: "Category not found." };
    if (state.courses.some((c) => c.category.toLowerCase() === existing.name.toLowerCase())) {
      return { ok: false, error: "Cannot delete category referenced by active courses." };
    }
    updateState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.category.deleted", module: "Academic Management", performedBy: actor, entityType: "Category", entityId: id, affectedEntity: existing.name, organizationName: "Platform Wide", status: "warning", details: "Deleted unreferenced category." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Category deleted" });
    return { ok: true };
  },

  // Subjects CRUD
  createSubject(
    payload: { name: string; code: string; departmentId: string; programId?: string; credits: number },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const dept = state.departments.find((d) => d.id === payload.departmentId);
    if (!dept) return { ok: false, error: "Select a valid department." };
    if (payload.programId && !state.programs.some((p) => p.id === payload.programId)) {
      return { ok: false, error: "Selected program does not exist." };
    }
    const name = payload.name.trim();
    const code = payload.code.trim().toUpperCase();
    if (!name || !code) return { ok: false, error: "Subject name and code are required." };
    if (payload.credits < 1 || payload.credits > 12) return { ok: false, error: "Credits must be between 1 and 12." };
    if (state.subjects.some((s) => s.code.toLowerCase() === code.toLowerCase())) {
      return { ok: false, error: `Subject code "${code}" already exists.` };
    }
    if (state.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase() && (s.departmentId === dept.id || s.departmentName === dept.name))) {
      return { ok: false, error: "A subject with this name already exists in this department." };
    }
    const record: SaSubject = {
      id: makeId("sub"),
      name,
      code,
      departmentId: dept.id,
      departmentName: dept.name,
      programId: payload.programId || undefined,
      credits: payload.credits,
      coursesLinked: 0,
      status: "active",
    };
    updateState((prev) => ({
      ...prev,
      subjects: [record, ...prev.subjects],
      auditLogs: [
        appendAudit(prev, { action: "academic.subject.created", module: "Academic Management", performedBy: actor, entityType: "Subject", entityId: record.id, affectedEntity: `${record.name} (${record.code})`, organizationName: dept.organizationName, status: "success", details: `Created subject under ${dept.name}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Subject created", message: record.name });
    return { ok: true };
  },
  updateSubject(
    id: string,
    patch: { name: string; code: string; departmentId: string; programId?: string; credits: number },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.subjects.find((s) => s.id === id);
    if (!existing) return { ok: false, error: "Subject not found." };
    const dept = state.departments.find((d) => d.id === patch.departmentId);
    if (!dept) return { ok: false, error: "Select a valid department." };
    const name = patch.name.trim();
    const code = patch.code.trim().toUpperCase();
    if (!name || !code) return { ok: false, error: "Subject name and code are required." };
    if (patch.credits < 1 || patch.credits > 12) return { ok: false, error: "Credits must be between 1 and 12." };
    if (state.subjects.some((s) => s.id !== id && s.code.toLowerCase() === code.toLowerCase())) {
      return { ok: false, error: `Subject code "${code}" is already in use.` };
    }
    updateState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id === id ? { ...s, name, code, departmentId: dept.id, departmentName: dept.name, programId: patch.programId || undefined, credits: patch.credits } : s
      ),
      auditLogs: [
        appendAudit(prev, { action: "academic.subject.updated", module: "Academic Management", performedBy: actor, entityType: "Subject", entityId: id, affectedEntity: `${name} (${code})`, organizationName: dept.organizationName, status: "success", details: "Updated subject details." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Subject updated", message: name });
    return { ok: true };
  },
  deleteSubject(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.subjects.find((s) => s.id === id);
    if (!existing) return { ok: false, error: "Subject not found." };
    if (existing.coursesLinked > 0) {
      return { ok: false, error: `Cannot delete subject with ${existing.coursesLinked} linked course reference(s).` };
    }
    updateState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.subject.deleted", module: "Academic Management", performedBy: actor, entityType: "Subject", entityId: id, affectedEntity: existing.name, organizationName: "Platform Wide", status: "warning", details: "Deleted unreferenced subject." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Subject deleted" });
    return { ok: true };
  },

  // Learning Programs CRUD
  createProgram(
    payload: { name: string; code: string; departmentId: string; durationMonths: number; status: SaLearningProgram["status"] },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const dept = state.departments.find((d) => d.id === payload.departmentId);
    if (!dept) return { ok: false, error: "Select a valid department." };
    const name = payload.name.trim();
    const code = payload.code.trim().toUpperCase();
    if (!name || !code) return { ok: false, error: "Program name and code are required." };
    if (payload.durationMonths < 1 || payload.durationMonths > 60) return { ok: false, error: "Duration must be between 1 and 60 months." };
    if (state.programs.some((p) => p.code.toLowerCase() === code.toLowerCase() || p.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, error: "A program with this name or code already exists." };
    }
    const record: SaLearningProgram = {
      id: makeId("prg"),
      name,
      code,
      departmentId: dept.id,
      departmentName: dept.name,
      durationMonths: payload.durationMonths,
      coursesCount: 0,
      enrolledStudents: 0,
      status: payload.status,
    };
    updateState((prev) => ({
      ...prev,
      programs: [record, ...prev.programs],
      auditLogs: [
        appendAudit(prev, { action: "academic.program.created", module: "Academic Management", performedBy: actor, entityType: "Program", entityId: record.id, affectedEntity: `${record.name} (${record.code})`, organizationName: dept.organizationName, status: "success", details: `Created learning program under ${dept.name}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Program created", message: record.name });
    return { ok: true };
  },
  updateProgram(
    id: string,
    patch: { name: string; code: string; departmentId: string; durationMonths: number; status: SaLearningProgram["status"] },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.programs.find((p) => p.id === id);
    if (!existing) return { ok: false, error: "Program not found." };
    const dept = state.departments.find((d) => d.id === patch.departmentId);
    if (!dept) return { ok: false, error: "Select a valid department." };
    const name = patch.name.trim();
    const code = patch.code.trim().toUpperCase();
    if (!name || !code) return { ok: false, error: "Program name and code are required." };
    if (patch.durationMonths < 1 || patch.durationMonths > 60) return { ok: false, error: "Duration must be between 1 and 60 months." };
    if (state.programs.some((p) => p.id !== id && (p.code.toLowerCase() === code.toLowerCase() || p.name.toLowerCase() === name.toLowerCase()))) {
      return { ok: false, error: "Another program already uses this name or code." };
    }
    updateState((prev) => ({
      ...prev,
      programs: prev.programs.map((p) =>
        p.id === id ? { ...p, name, code, departmentId: dept.id, departmentName: dept.name, durationMonths: patch.durationMonths, status: patch.status } : p
      ),
      batches: prev.batches.map((b) =>
        b.programId === id || b.programName === existing.name ? { ...b, programId: id, programName: name } : b
      ),
      auditLogs: [
        appendAudit(prev, { action: "academic.program.updated", module: "Academic Management", performedBy: actor, entityType: "Program", entityId: id, affectedEntity: `${name} (${code})`, organizationName: dept.organizationName, status: "success", details: "Updated learning program and synced batch labels." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Program updated", message: name });
    return { ok: true };
  },
  deleteProgram(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.programs.find((p) => p.id === id);
    if (!existing) return { ok: false, error: "Program not found." };
    const hasBatch = state.batches.some((b) => b.programId === id || b.programName === existing.name);
    const hasSubject = state.subjects.some((s) => s.programId === id);
    if (hasBatch || hasSubject) {
      return { ok: false, error: "Cannot delete program while batches or subjects reference it." };
    }
    updateState((prev) => ({
      ...prev,
      programs: prev.programs.filter((p) => p.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.program.deleted", module: "Academic Management", performedBy: actor, entityType: "Program", entityId: id, affectedEntity: existing.name, organizationName: "Platform Wide", status: "warning", details: "Deleted unreferenced learning program." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Program deleted" });
    return { ok: true };
  },

  // Batches CRUD
  createBatch(
    payload: { name: string; programId: string; academicYearId: string; status: SaBatch["status"] },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const prog = state.programs.find((p) => p.id === payload.programId);
    const year = state.academicYears.find((y) => y.id === payload.academicYearId);
    if (!prog) return { ok: false, error: "Select a valid learning program." };
    if (!year) return { ok: false, error: "Select a valid academic year." };
    const name = payload.name.trim();
    if (!name) return { ok: false, error: "Batch name is required." };
    if (state.batches.some((b) => b.name.toLowerCase() === name.toLowerCase() && (b.academicYearId === year.id || b.academicYear === year.label))) {
      return { ok: false, error: "A batch with this name already exists for this academic year." };
    }
    const record: SaBatch = {
      id: makeId("bat"),
      name,
      programId: prog.id,
      programName: prog.name,
      academicYearId: year.id,
      academicYear: year.label,
      sectionsCount: 0,
      studentsCount: 0,
      status: payload.status,
    };
    updateState((prev) => ({
      ...prev,
      batches: [record, ...prev.batches],
      auditLogs: [
        appendAudit(prev, { action: "academic.batch.created", module: "Academic Management", performedBy: actor, entityType: "Batch", entityId: record.id, affectedEntity: `${record.name} (${year.label})`, organizationName: "Platform Wide", status: "success", details: `Created batch under ${prog.name}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Batch created", message: record.name });
    return { ok: true };
  },
  updateBatch(
    id: string,
    patch: { name: string; programId: string; academicYearId: string; status: SaBatch["status"] },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.batches.find((b) => b.id === id);
    if (!existing) return { ok: false, error: "Batch not found." };
    const prog = state.programs.find((p) => p.id === patch.programId);
    const year = state.academicYears.find((y) => y.id === patch.academicYearId);
    if (!prog) return { ok: false, error: "Select a valid learning program." };
    if (!year) return { ok: false, error: "Select a valid academic year." };
    const name = patch.name.trim();
    if (!name) return { ok: false, error: "Batch name is required." };
    if (state.batches.some((b) => b.id !== id && b.name.toLowerCase() === name.toLowerCase() && (b.academicYearId === year.id || b.academicYear === year.label))) {
      return { ok: false, error: "Another batch already uses this name in the selected year." };
    }
    updateState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) =>
        b.id === id ? { ...b, name, programId: prog.id, programName: prog.name, academicYearId: year.id, academicYear: year.label, status: patch.status } : b
      ),
      sections: prev.sections.map((s) =>
        s.batchId === id || s.batchName === existing.name ? { ...s, batchId: id, batchName: name } : s
      ),
      auditLogs: [
        appendAudit(prev, { action: "academic.batch.updated", module: "Academic Management", performedBy: actor, entityType: "Batch", entityId: id, affectedEntity: name, organizationName: "Platform Wide", status: "success", details: "Updated batch details and synced section labels." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Batch updated", message: name });
    return { ok: true };
  },
  deleteBatch(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.batches.find((b) => b.id === id);
    if (!existing) return { ok: false, error: "Batch not found." };
    if (state.sections.some((s) => s.batchId === id || s.batchName === existing.name)) {
      return { ok: false, error: "Cannot delete batch while sections reference it." };
    }
    updateState((prev) => ({
      ...prev,
      batches: prev.batches.filter((b) => b.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.batch.deleted", module: "Academic Management", performedBy: actor, entityType: "Batch", entityId: id, affectedEntity: existing.name, organizationName: "Platform Wide", status: "warning", details: "Deleted unreferenced batch." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Batch deleted" });
    return { ok: true };
  },

  // Sections CRUD
  createSection(
    payload: { name: string; batchId: string; instructorId?: string; instructorName: string; enrolled: number; capacity: number },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const batch = state.batches.find((b) => b.id === payload.batchId);
    if (!batch) return { ok: false, error: "Select a valid batch." };
    const name = payload.name.trim();
    if (!name) return { ok: false, error: "Section name is required." };
    if (payload.capacity < 1) return { ok: false, error: "Capacity must be at least 1." };
    if (payload.enrolled < 0 || payload.enrolled > payload.capacity) {
      return { ok: false, error: "Enrolled count must be between 0 and capacity." };
    }
    if (state.sections.some((s) => s.name.toLowerCase() === name.toLowerCase() && (s.batchId === batch.id || s.batchName === batch.name))) {
      return { ok: false, error: "A section with this name already exists in this batch." };
    }
    const inst = payload.instructorId ? state.users.find((u) => u.id === payload.instructorId) : undefined;
    const record: SaSection = {
      id: makeId("sec"),
      name,
      batchId: batch.id,
      batchName: batch.name,
      instructorId: inst?.id,
      instructorName: inst?.fullName ?? (payload.instructorName.trim() || "TBA"),
      enrolled: payload.enrolled,
      capacity: payload.capacity,
      status: "active",
    };
    updateState((prev) => ({
      ...prev,
      sections: [record, ...prev.sections],
      auditLogs: [
        appendAudit(prev, { action: "academic.section.created", module: "Academic Management", performedBy: actor, entityType: "Section", entityId: record.id, affectedEntity: `${record.name} (${batch.name})`, organizationName: "Platform Wide", status: "success", details: "Created batch section." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Section created", message: record.name });
    return { ok: true };
  },
  updateSection(
    id: string,
    patch: { name: string; batchId: string; instructorId?: string; instructorName: string; enrolled: number; capacity: number },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.sections.find((s) => s.id === id);
    if (!existing) return { ok: false, error: "Section not found." };
    const batch = state.batches.find((b) => b.id === patch.batchId);
    if (!batch) return { ok: false, error: "Select a valid batch." };
    const name = patch.name.trim();
    if (!name) return { ok: false, error: "Section name is required." };
    if (patch.capacity < 1 || patch.enrolled < 0 || patch.enrolled > patch.capacity) {
      return { ok: false, error: "Enrolled count must be between 0 and capacity (>= 1)." };
    }
    if (state.sections.some((s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase() && (s.batchId === batch.id || s.batchName === batch.name))) {
      return { ok: false, error: "Another section in this batch already uses that name." };
    }
    const inst = patch.instructorId ? state.users.find((u) => u.id === patch.instructorId) : undefined;
    updateState((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === id
          ? {
              ...s,
              name,
              batchId: batch.id,
              batchName: batch.name,
              instructorId: inst?.id,
              instructorName: inst?.fullName ?? (patch.instructorName.trim() || "TBA"),
              enrolled: patch.enrolled,
              capacity: patch.capacity,
            }
          : s
      ),
      auditLogs: [
        appendAudit(prev, { action: "academic.section.updated", module: "Academic Management", performedBy: actor, entityType: "Section", entityId: id, affectedEntity: name, organizationName: "Platform Wide", status: "success", details: "Updated section details." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Section updated", message: name });
    return { ok: true };
  },
  deleteSection(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.sections.find((s) => s.id === id);
    if (!existing) return { ok: false, error: "Section not found." };
    if (existing.enrolled > 0) {
      return { ok: false, error: `Cannot delete section with ${existing.enrolled} enrolled student(s). Reassign or set enrolled to 0 first.` };
    }
    updateState((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.section.deleted", module: "Academic Management", performedBy: actor, entityType: "Section", entityId: id, affectedEntity: existing.name, organizationName: "Platform Wide", status: "warning", details: "Deleted empty section." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Section deleted" });
    return { ok: true };
  },

  // Academic Years CRUD
  createAcademicYear(
    payload: { label: string; startDate: string; endDate: string; status: SaAcademicYear["status"] },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const label = payload.label.trim();
    if (!label || !payload.startDate || !payload.endDate) {
      return { ok: false, error: "Label, start date, and end date are required." };
    }
    if (payload.startDate >= payload.endDate) {
      return { ok: false, error: "Start date must be before end date." };
    }
    if (state.academicYears.some((y) => y.label.toLowerCase() === label.toLowerCase())) {
      return { ok: false, error: `Academic year "${label}" already exists.` };
    }
    const record: SaAcademicYear = {
      id: makeId("ay"),
      label,
      startDate: payload.startDate,
      endDate: payload.endDate,
      isCurrent: false,
      programsCount: 0,
      status: payload.status,
    };
    updateState((prev) => ({
      ...prev,
      academicYears: [record, ...prev.academicYears],
      auditLogs: [
        appendAudit(prev, { action: "academic.year.created", module: "Academic Management", performedBy: actor, entityType: "AcademicYear", entityId: record.id, affectedEntity: label, organizationName: "Platform Wide", status: "success", details: `Added academic year ${payload.startDate} to ${payload.endDate}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Academic year created", message: label });
    return { ok: true };
  },
  updateAcademicYear(
    id: string,
    patch: { label: string; startDate: string; endDate: string; status: SaAcademicYear["status"] },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.academicYears.find((y) => y.id === id);
    if (!existing) return { ok: false, error: "Academic year not found." };
    const label = patch.label.trim();
    if (!label || !patch.startDate || !patch.endDate) {
      return { ok: false, error: "Label, start date, and end date are required." };
    }
    if (patch.startDate >= patch.endDate) {
      return { ok: false, error: "Start date must be before end date." };
    }
    if (state.academicYears.some((y) => y.id !== id && y.label.toLowerCase() === label.toLowerCase())) {
      return { ok: false, error: `Academic year "${label}" already exists.` };
    }
    updateState((prev) => ({
      ...prev,
      academicYears: prev.academicYears.map((y) => (y.id === id ? { ...y, label, startDate: patch.startDate, endDate: patch.endDate, status: patch.status } : y)),
      batches: prev.batches.map((b) =>
        b.academicYearId === id || b.academicYear === existing.label ? { ...b, academicYearId: id, academicYear: label } : b
      ),
      auditLogs: [
        appendAudit(prev, { action: "academic.year.updated", module: "Academic Management", performedBy: actor, entityType: "AcademicYear", entityId: id, affectedEntity: label, organizationName: "Platform Wide", status: "success", details: "Updated academic year and synced batch labels." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Academic year updated", message: label });
    return { ok: true };
  },
  deleteAcademicYear(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.academicYears.find((y) => y.id === id);
    if (!existing) return { ok: false, error: "Academic year not found." };
    if (existing.isCurrent) {
      return { ok: false, error: "Cannot delete the current active academic year." };
    }
    if (state.batches.some((b) => b.academicYearId === id || b.academicYear === existing.label)) {
      return { ok: false, error: "Cannot delete academic year while batches reference it." };
    }
    updateState((prev) => ({
      ...prev,
      academicYears: prev.academicYears.filter((y) => y.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "academic.year.deleted", module: "Academic Management", performedBy: actor, entityType: "AcademicYear", entityId: id, affectedEntity: existing.label, organizationName: "Platform Wide", status: "warning", details: "Deleted unreferenced academic year." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Academic year deleted" });
    return { ok: true };
  },

  toggleAcademicStatus(kind: "subject" | "batch" | "section" | "program" | "year", id: string, actor = "Super Admin") {
    updateState((prev) => {
      const next = { ...prev };
      if (kind === "subject") next.subjects = prev.subjects.map((x: SaSubject) => x.id === id ? { ...x, status: x.status === "active" ? "inactive" : "active" } : x);
      if (kind === "batch") next.batches = prev.batches.map((x: SaBatch) => x.id === id ? { ...x, status: x.status === "active" ? "inactive" : "active" } : x);
      if (kind === "section") next.sections = prev.sections.map((x: SaSection) => x.id === id ? { ...x, status: x.status === "active" ? "inactive" : "active" } : x);
      if (kind === "program") next.programs = prev.programs.map((x: SaLearningProgram) => x.id === id ? { ...x, status: x.status === "active" ? "inactive" : "active" } : x);
      if (kind === "year") next.academicYears = prev.academicYears.map((x: SaAcademicYear) => ({ ...x, isCurrent: x.id === id, status: x.id === id ? "active" : x.status === "active" ? "archived" : x.status }));
      next.auditLogs = [
        appendAudit(prev, { action: `academic.${kind}.updated`, module: "Academic Management", performedBy: actor, entityType: kind, entityId: id, affectedEntity: `${kind} ${id}`, organizationName: "Platform Wide", status: "success", details: `Updated ${kind} status.` }),
        ...prev.auditLogs,
      ];
      return next;
    });
    pushSaToast({ type: "success", title: `Updated ${kind}` });
  },

  // Plans & Subscriptions (SIMULATED)
  savePlan(plan: Omit<SaSubscriptionPlan, "id" | "code" | "assignedOrgsCount">, existingId?: string, actor = "Super Admin") {
    if (existingId) {
      updateState((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === existingId ? { ...p, ...plan } : p)),
        auditLogs: [
          appendAudit(prev, { action: "subscription.plan.updated", module: "Plans & Subscriptions", performedBy: actor, entityType: "Plan", entityId: existingId, affectedEntity: `${plan.name} (Simulated)`, organizationName: "Platform Wide", status: "success", details: "Updated simulated subscription plan." }),
          ...prev.auditLogs,
        ],
      }));
      pushSaToast({ type: "success", title: "Plan updated (Simulated)", message: plan.name });
      return;
    }
    const created: SaSubscriptionPlan = {
      ...plan,
      id: makeId("plan"),
      code: `PLN-${plan.tier.slice(0, 4).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`,
      assignedOrgsCount: 0,
    };
    updateState((prev) => ({
      ...prev,
      plans: [...prev.plans, created],
      auditLogs: [
        appendAudit(prev, { action: "subscription.plan.created", module: "Plans & Subscriptions", performedBy: actor, entityType: "Plan", entityId: created.id, affectedEntity: `${created.name} (Simulated)`, organizationName: "Platform Wide", status: "success", details: "Created simulated subscription plan." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Plan created (Simulated)", message: created.name });
  },

  assignOrganizationPlan(orgId: string, planId: string, actor = "Super Admin") {
    const org = state.organizations.find((o) => o.id === orgId);
    const plan = state.plans.find((p) => p.id === planId);
    const existingSub = state.subscriptions.find((s) => s.organizationId === orgId);
    if (!org || !plan || plan.status === "inactive") {
      pushSaToast({ type: "error", title: "Invalid assignment", message: "Cannot assign an inactive or missing plan." });
      return;
    }
    const startDate = new Date().toISOString().slice(0, 10);
    const renewalDate = addDaysIso(startDate, plan.durationDays || 365);
    updateState((prev) => ({
      ...prev,
      organizations: prev.organizations.map((o) =>
        o.id === orgId ? { ...o, planId: plan.id, planName: plan.tier, subscriptionStatus: "active", renewalDate } : o
      ),
      subscriptions: prev.subscriptions.map((s) =>
        s.organizationId === orgId
          ? { ...s, planId: plan.id, planName: plan.name, tier: plan.tier, status: "active", startDate, renewalDate, monthlyFeeUsd: plan.monthlyPriceUsd, seatsLimit: plan.maxUsers }
          : s
      ),
      subscriptionHistory: [
        { id: makeId("sh"), subscriptionId: existingSub?.id ?? orgId, organizationName: org.name, action: "changed", fromPlan: existingSub?.planName, toPlan: plan.name, amountUsd: plan.monthlyPriceUsd, performedBy: actor, timestamp: nowStamp(), notes: "Simulated plan reassignment." },
        ...prev.subscriptionHistory,
      ],
      auditLogs: [
        appendAudit(prev, { action: "subscription.assigned", module: "Plans & Subscriptions", performedBy: actor, entityType: "Subscription", entityId: existingSub?.id ?? orgId, affectedEntity: `${org.name} → ${plan.name}`, organizationName: org.name, status: "success", details: "Simulated plan change recorded (no real billing occurred)." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Plan assigned (Simulated)", message: `${org.name} → ${plan.name}` });
  },

  renewSubscription(subId: string, actor = "Super Admin") {
    const sub = state.subscriptions.find((s) => s.id === subId);
    if (!sub) return;
    const plan = state.plans.find((p) => p.id === sub.planId);
    const baseDate = new Date(sub.renewalDate) > new Date() ? sub.renewalDate : new Date().toISOString().slice(0, 10);
    const nextRenewal = addDaysIso(baseDate, plan?.durationDays ?? 365);
    updateState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) => s.id === subId ? { ...s, status: "active", renewalDate: nextRenewal } : s),
      organizations: prev.organizations.map((o) => o.id === sub.organizationId ? { ...o, subscriptionStatus: "active", renewalDate: nextRenewal } : o),
      subscriptionHistory: [
        { id: makeId("sh"), subscriptionId: subId, organizationName: sub.organizationName, action: "renewed", fromPlan: sub.planName, toPlan: sub.planName, amountUsd: sub.monthlyFeeUsd, performedBy: actor, timestamp: nowStamp(), notes: `Simulated renewal extended expiry to ${nextRenewal}.` },
        ...prev.subscriptionHistory,
      ],
      auditLogs: [
        appendAudit(prev, { action: "subscription.renewed", module: "Plans & Subscriptions", performedBy: actor, entityType: "Subscription", entityId: subId, affectedEntity: `${sub.organizationName} (${sub.planName})`, organizationName: sub.organizationName, status: "success", details: `Simulated renewal through ${nextRenewal}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Subscription renewed (Simulated)", message: `Extended through ${nextRenewal}` });
  },

  toggleAutoRenew(subId: string) {
    updateState((prev) => ({
      ...prev,
      subscriptions: prev.subscriptions.map((s) => s.id === subId ? { ...s, autoRenew: !s.autoRenew } : s),
    }));
  },

  // Support Tickets
  createTicket(
    payload: {
      subject: string;
      description: string;
      category: SaSupportTicket["category"];
      priority: SaTicketPriority;
      requesterName: string;
      requesterEmail: string;
      requesterRole: SaSupportTicket["requesterRole"];
      organizationId?: string;
      assignedTo: string;
    },
    actor = "Super Admin"
  ) {
    const cleanOrgId = payload.organizationId?.trim() || undefined;
    const org = cleanOrgId ? state.organizations.find((o) => o.id === cleanOrgId) : undefined;
    const ticket: SaSupportTicket = {
      id: makeId("tkt"),
      ticketCode: `SUP-2026-${Math.floor(405 + state.tickets.length + Math.random() * 50)}`,
      subject: payload.subject.trim(),
      description: payload.description.trim(),
      category: payload.category,
      priority: payload.priority,
      status: "open",
      requesterName: payload.requesterName.trim(),
      requesterEmail: payload.requesterEmail.trim(),
      requesterRole: payload.requesterRole,
      organizationId: org?.id,
      organizationName: org ? org.name : "Individual Marketplace",
      assignedTo: payload.assignedTo,
      createdAt: nowStamp(),
      updatedAt: nowStamp(),
      history: [{ id: makeId("th"), author: actor, type: "status_change", message: "Ticket created with status Open.", createdAt: nowStamp() }],
      source: "recorded_session",
    };
    updateState((prev) => ({
      ...prev,
      tickets: [ticket, ...prev.tickets],
      auditLogs: [
        appendAudit(prev, { action: "support.ticket.created", module: "Support", performedBy: actor, entityType: "Ticket", entityId: ticket.id, affectedEntity: `${ticket.ticketCode} — ${ticket.subject}`, organizationName: ticket.organizationName, status: "success", details: "Created demonstration support ticket." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Ticket created", message: ticket.ticketCode });
  },

  updateTicket(
    id: string,
    patch: Partial<Pick<SaSupportTicket, "status" | "assignedTo" | "priority">>,
    note?: { type: "internal_note" | "response" | "status_change" | "assignment"; message: string },
    actor = "Super Admin"
  ) {
    const existing = state.tickets.find((t) => t.id === id);
    if (!existing) return;
    if (patch.status && !ALLOWED_TICKET_TRANSITIONS[existing.status].includes(patch.status)) {
      pushSaToast({ type: "error", title: "Invalid transition", message: `Cannot move ticket from ${existing.status} to ${patch.status}.` });
      return;
    }
    const nextHistory = [...existing.history];
    if (patch.assignedTo && patch.assignedTo !== existing.assignedTo) {
      nextHistory.push({ id: makeId("th"), author: actor, type: "assignment", message: `Reassigned from ${existing.assignedTo} to ${patch.assignedTo}.`, createdAt: nowStamp() });
    }
    if (patch.status && patch.status !== existing.status) {
      nextHistory.push({ id: makeId("th"), author: actor, type: "status_change", message: `Status changed from ${existing.status.replace(/_/g, " ")} to ${patch.status.replace(/_/g, " ")}.`, createdAt: nowStamp() });
    }
    if (note?.message.trim()) {
      nextHistory.push({ id: makeId("th"), author: actor, type: note.type, message: note.message.trim(), createdAt: nowStamp() });
    }
    const resolvedAt =
      patch.status === "resolved" || patch.status === "closed"
        ? existing.resolvedAt ?? nowStamp()
        : patch.status === "open" || patch.status === "in_progress"
          ? undefined
          : existing.resolvedAt;

    updateState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === id ? { ...t, ...patch, updatedAt: nowStamp(), resolvedAt, history: nextHistory } : t
      ),
      auditLogs: [
        appendAudit(prev, { action: `support.ticket.${(patch.status ?? "updated") as SaTicketStatus}`, module: "Support", performedBy: actor, entityType: "Ticket", entityId: id, affectedEntity: existing.ticketCode, organizationName: existing.organizationName, status: "success", details: note?.message?.trim() || "Updated support ticket workflow." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Ticket updated", message: existing.ticketCode });
  },

  // Announcements & Simulated Delivery Records
  createAnnouncement(
    payload: Omit<SaAnnouncement, "id" | "createdAt" | "deliveryCount" | "source">,
    actor = "Super Admin"
  ) {
    const id = makeId("ann");
    const draftAnn: SaAnnouncement = {
      ...payload,
      id,
      createdAt: nowStamp(),
      publishedAt: payload.status === "published" ? nowStamp() : undefined,
      deliveryCount: 0,
      source: "recorded_session",
    };
    const deliveries = payload.status === "published" ? buildDeliveryRecords(state, draftAnn) : [];
    const finalAnn: SaAnnouncement = { ...draftAnn, deliveryCount: deliveries.length };

    updateState((prev) => ({
      ...prev,
      announcements: [finalAnn, ...prev.announcements],
      notifications: [...deliveries, ...prev.notifications],
      auditLogs: [
        appendAudit(prev, { action: `announcement.${finalAnn.status}`, module: "Announcements", performedBy: actor, entityType: "Announcement", entityId: id, affectedEntity: finalAnn.title, organizationName: finalAnn.targetOrganization || "All Organizations", status: "success", details: `Saved as '${finalAnn.status}' (${deliveries.length} simulated delivery record(s)).` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "success",
      title: `Announcement ${finalAnn.status}`,
      message: deliveries.length > 0 ? `Delivered to ${deliveries.length} prototype user(s) (simulated).` : finalAnn.title,
    });
  },

  updateAnnouncementDraft(id: string, patch: Partial<SaAnnouncement>, actor = "Super Admin") {
    const existing = state.announcements.find((a) => a.id === id);
    if (!existing) return;
    updateState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      auditLogs: [
        appendAudit(prev, { action: "announcement.edited", module: "Announcements", performedBy: actor, entityType: "Announcement", entityId: id, affectedEntity: patch.title ?? existing.title, organizationName: patch.targetOrganization ?? existing.targetOrganization ?? "All Organizations", status: "success", details: "Edited announcement draft." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Announcement updated" });
  },

  setAnnouncementStatus(id: string, status: SaAnnouncement["status"], actor = "Super Admin") {
    const existing = state.announcements.find((a) => a.id === id);
    if (!existing) return;
    const deliveries = status === "published" ? buildDeliveryRecords(state, existing) : [];
    updateState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.id === id
          ? {
              ...a,
              status,
              publishedAt: status === "published" ? nowStamp() : a.publishedAt,
              deliveryCount: a.deliveryCount + deliveries.length,
            }
          : a
      ),
      notifications: [...deliveries, ...prev.notifications],
      auditLogs: [
        appendAudit(prev, { action: `announcement.${status}`, module: "Announcements", performedBy: actor, entityType: "Announcement", entityId: id, affectedEntity: existing.title, organizationName: existing.targetOrganization || "All Organizations", status: "success", details: `Status changed to '${status}'${deliveries.length > 0 ? ` with ${deliveries.length} new simulated delivery record(s)` : ""}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "success",
      title: `Announcement ${status}`,
      message: deliveries.length > 0 ? `${deliveries.length} simulated notifications queued.` : existing.title,
    });
  },

  markNotificationRead(id: string) {
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  },

  markAllNotificationsRead(actor = "Super Admin") {
    const unread = state.notifications.filter((n) => !n.read).length;
    if (unread === 0) return;
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      auditLogs: [
        appendAudit(prev, { action: "notifications.mark_all_read", module: "Announcements", performedBy: actor, entityType: "Notification", entityId: "bulk", affectedEntity: `${unread} notification(s)`, organizationName: "Platform Wide", status: "success", details: "Marked all simulated notification deliveries as read." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: `Marked ${unread} notification(s) read` });
  },

  deleteAnnouncementDraft(id: string, actor = "Super Admin") {
    const existing = state.announcements.find((a) => a.id === id);
    if (!existing || existing.status !== "draft") return;
    updateState((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
      auditLogs: [
        appendAudit(prev, { action: "announcement.draft_deleted", module: "Announcements", performedBy: actor, entityType: "Announcement", entityId: id, affectedEntity: existing.title, organizationName: existing.targetOrganization || "All Organizations", status: "warning", details: "Deleted draft announcement." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Draft deleted", message: existing.title });
  },

  // Organization Teams Management
  createOrganizationTeam(
    payload: {
      organizationId: string;
      name: string;
      description?: string;
      leadUserId?: string;
      status?: "active" | "inactive";
    },
    actor = "Super Admin"
  ): { ok: boolean; error?: string; team?: SaOrganizationTeam } {
    const org = state.organizations.find((o) => o.id === payload.organizationId);
    if (!org) return { ok: false, error: "Referenced organization does not exist." };
    const name = payload.name.trim();
    if (!name) return { ok: false, error: "Team name is required." };
    if (
      state.teams.some(
        (t) => t.organizationId === org.id && t.name.trim().toLowerCase() === name.toLowerCase()
      )
    ) {
      return { ok: false, error: `A team named "${name}" already exists in this organization.` };
    }
    const leadUserId = payload.leadUserId?.trim() || undefined;
    if (leadUserId && !state.users.some((u) => u.id === leadUserId)) {
      return { ok: false, error: "Selected team lead does not exist." };
    }
    const team: SaOrganizationTeam = {
      id: makeId("team"),
      organizationId: org.id,
      name,
      description: payload.description?.trim() || undefined,
      leadUserId,
      status: payload.status ?? "active",
      createdAt: todayIsoDate(),
    };
    updateState((prev) => ({
      ...prev,
      teams: [team, ...prev.teams],
      auditLogs: [
        appendAudit(prev, {
          action: "team.created",
          module: "Organizations",
          performedBy: actor,
          entityType: "OrganizationTeam",
          entityId: team.id,
          affectedEntity: `${team.name} @ ${org.name}`,
          organizationName: org.name,
          status: "success",
          details: `Created organization team '${team.name}'.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Team created", message: `${team.name} (${org.name})` });
    return { ok: true, team };
  },

  updateOrganizationTeam(
    teamId: string,
    patch: {
      name?: string;
      description?: string;
      leadUserId?: string;
      status?: "active" | "inactive";
    },
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.teams.find((t) => t.id === teamId);
    if (!existing) return { ok: false, error: "Team not found." };
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!nextName) return { ok: false, error: "Team name is required." };
    if (
      state.teams.some(
        (t) =>
          t.id !== teamId &&
          t.organizationId === existing.organizationId &&
          t.name.trim().toLowerCase() === nextName.toLowerCase()
      )
    ) {
      return { ok: false, error: `Another team named "${nextName}" already exists in this organization.` };
    }
    const leadUserId =
      patch.leadUserId !== undefined ? patch.leadUserId.trim() || undefined : existing.leadUserId;
    if (leadUserId && !state.users.some((u) => u.id === leadUserId)) {
      return { ok: false, error: "Selected team lead does not exist." };
    }
    const org = state.organizations.find((o) => o.id === existing.organizationId);
    updateState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === teamId
          ? {
              ...t,
              name: nextName,
              description:
                patch.description !== undefined
                  ? patch.description.trim() || undefined
                  : t.description,
              leadUserId,
              status: patch.status ?? t.status,
              updatedAt: todayIsoDate(),
            }
          : t
      ),
      organizationMemberships:
        nextName !== existing.name
          ? prev.organizationMemberships.map((m) =>
              m.teamId === teamId ? { ...m, teamName: nextName } : m
            )
          : prev.organizationMemberships,
      auditLogs: [
        appendAudit(prev, {
          action: "team.updated",
          module: "Organizations",
          performedBy: actor,
          entityType: "OrganizationTeam",
          entityId: teamId,
          affectedEntity: `${nextName} @ ${org?.name ?? existing.organizationId}`,
          organizationName: org?.name ?? "Unknown",
          status: "success",
          details: `Updated team '${nextName}'${nextName !== existing.name ? ` (renamed from '${existing.name}')` : ""}.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Team updated", message: nextName });
    return { ok: true };
  },

  assignMemberToTeam(
    membershipId: string,
    teamId: string | null,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const membership = state.organizationMemberships.find((m) => m.id === membershipId);
    if (!membership) return { ok: false, error: "Membership record not found." };
    if (membership.status !== "active") {
      return {
        ok: false,
        error: "Only active organization members can be assigned to a team.",
      };
    }
    const nextTeamId = teamId?.trim() || undefined;
    const team = nextTeamId ? state.teams.find((t) => t.id === nextTeamId) : undefined;
    if (nextTeamId && !team) {
      return { ok: false, error: "Referenced team does not exist." };
    }
    if (team && team.organizationId !== membership.organizationId) {
      return {
        ok: false,
        error: "Cannot assign a member to a team belonging to a different organization.",
      };
    }
    if (nextTeamId && membership.teamId === nextTeamId) {
      return { ok: false, error: "Member is already assigned to this team." };
    }
    const org = state.organizations.find((o) => o.id === membership.organizationId);
    const user = state.users.find((u) => u.id === membership.userId);
    updateState((prev) => ({
      ...prev,
      organizationMemberships: prev.organizationMemberships.map((m) =>
        m.id === membershipId
          ? {
              ...m,
              teamId: team?.id,
              teamName: team?.name,
            }
          : m
      ),
      auditLogs: [
        appendAudit(prev, {
          action: team ? "team.member.assigned" : "team.member.removed",
          module: "Organizations",
          performedBy: actor,
          entityType: "OrganizationMembership",
          entityId: membershipId,
          affectedEntity: `${user?.fullName ?? membership.userId} → ${team ? team.name : "No team"}`,
          organizationName: org?.name ?? "Unknown",
          status: "success",
          details: team
            ? `Assigned active member to team '${team.name}' (organization and learning history preserved).`
            : `Removed member from team '${membership.teamName ?? membership.teamId ?? "none"}' (membership preserved).`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "success",
      title: team ? "Member assigned to team" : "Member removed from team",
      message: `${user?.fullName ?? membership.userId}${team ? ` → ${team.name}` : ""}`,
    });
    return { ok: true };
  },

  // Organization Memberships & Dual-Market Course Assignments
  createOrganizationMembership(
    payload: {
      userId: string;
      organizationId: string;
      role?: SaUserRole;
      teamId?: string;
      teamName?: string;
      joinedAt?: string;
    },
    actor = "Super Admin"
  ): { ok: boolean; error?: string; membership?: SaOrganizationMembership } {
    const user = state.users.find((u) => u.id === payload.userId);
    if (!user) return { ok: false, error: "Referenced user does not exist." };
    const org = state.organizations.find((o) => o.id === payload.organizationId);
    if (!org) return { ok: false, error: "Referenced organization does not exist." };
    const duplicate = state.organizationMemberships.some(
      (m) => m.userId === user.id && m.organizationId === org.id && m.status === "active"
    );
    if (duplicate) {
      return { ok: false, error: "User already has an active membership in this organization." };
    }
    const cleanTeamId = payload.teamId?.trim() || undefined;
    const team = cleanTeamId ? state.teams.find((t) => t.id === cleanTeamId) : undefined;
    if (cleanTeamId && (!team || team.organizationId !== org.id)) {
      return { ok: false, error: "Selected team does not belong to this organization." };
    }
    const joinedAt = payload.joinedAt ?? todayIsoDate();
    if (!isValidIsoDate(joinedAt)) {
      return { ok: false, error: "Membership join date must be a valid YYYY-MM-DD date." };
    }
    const membership: SaOrganizationMembership = {
      id: makeId("mem"),
      userId: user.id,
      organizationId: org.id,
      role: payload.role ?? user.role,
      teamId: team?.id,
      teamName: team?.name ?? (payload.teamName?.trim() || undefined),
      status: "active",
      joinedAt,
    };
    const hasPersonalEnrollment = state.enrollments.some(
      (e) => e.studentId === user.id && e.source === "individual_marketplace"
    );
    const nextLearnerType: SaLearnerType | undefined =
      user.role === "student"
        ? hasPersonalEnrollment || user.learnerType === "individual" || user.learnerType === "both"
          ? "both"
          : "organization"
        : user.learnerType;

    updateState((prev) => ({
      ...prev,
      organizationMemberships: [membership, ...prev.organizationMemberships],
      users: prev.users.map((u) =>
        u.id === user.id ? { ...u, learnerType: nextLearnerType } : u
      ),
      auditLogs: [
        appendAudit(prev, {
          action: "membership.created",
          module: "Organizations",
          performedBy: actor,
          entityType: "OrganizationMembership",
          entityId: membership.id,
          affectedEntity: `${user.fullName} → ${org.name}`,
          organizationName: org.name,
          status: "success",
          details: `Added active organization membership${membership.teamName ? ` (team: ${membership.teamName})` : ""}.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Membership added", message: `${user.fullName} → ${org.name}` });
    return { ok: true, membership };
  },

  updateOrganizationMembershipStatus(
    membershipId: string,
    status: SaMembershipStatus,
    actor = "Super Admin",
    options?: { leftAt?: string; revokeOrgDependentAccess?: boolean }
  ): { ok: boolean; error?: string } {
    if (status === "left") {
      return saActions.leaveOrganization(membershipId, actor, options);
    }
    const existing = state.organizationMemberships.find((m) => m.id === membershipId);
    if (!existing) return { ok: false, error: "Membership record not found." };
    const duplicateActive = state.organizationMemberships.some(
      (m) =>
        m.id !== membershipId &&
        m.userId === existing.userId &&
        m.organizationId === existing.organizationId &&
        m.status === "active"
    );
    if (duplicateActive) {
      return { ok: false, error: "An active membership already exists for this user and organization." };
    }
    const org = state.organizations.find((o) => o.id === existing.organizationId);
    updateState((prev) => ({
      ...prev,
      organizationMemberships: prev.organizationMemberships.map((m) =>
        m.id === membershipId ? { ...m, status: "active", leftAt: undefined } : m
      ),
      auditLogs: [
        appendAudit(prev, {
          action: "membership.reactivated",
          module: "Organizations",
          performedBy: actor,
          entityType: "OrganizationMembership",
          entityId: membershipId,
          affectedEntity: `${existing.userId} @ ${org?.name ?? existing.organizationId}`,
          organizationName: org?.name ?? "Unknown",
          status: "success",
          details: "Reactivated organization membership.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Membership reactivated" });
    return { ok: true };
  },

  /**
   * Membership exit workflow:
   * - Marks membership as "left" and records leftAt.
   * - Preserves the user account and ALL individual_marketplace enrollments.
   * - Keeps organization assignment history intact.
   * - Only reconciles organization_assigned access when revokeOrgDependentAccess is explicitly true.
   */
  leaveOrganization(
    membershipId: string,
    actor = "Super Admin",
    options?: { leftAt?: string; revokeOrgDependentAccess?: boolean }
  ): { ok: boolean; error?: string } {
    const existing = state.organizationMemberships.find((m) => m.id === membershipId);
    if (!existing) return { ok: false, error: "Membership record not found." };
    if (existing.status === "left") {
      return { ok: false, error: "Membership is already marked as left." };
    }
    const leftAt = options?.leftAt ?? todayIsoDate();
    if (!isValidIsoDate(leftAt)) {
      return { ok: false, error: "Exit date must be a valid YYYY-MM-DD date." };
    }
    if (isValidIsoDate(existing.joinedAt) && leftAt < existing.joinedAt.slice(0, 10)) {
      return { ok: false, error: "Exit date cannot be earlier than membership join date." };
    }
    const revokeOrgAccess = Boolean(options?.revokeOrgDependentAccess);
    const org = state.organizations.find((o) => o.id === existing.organizationId);
    const user = state.users.find((u) => u.id === existing.userId);
    const affectedOrgEnrollmentCount = revokeOrgAccess
      ? state.enrollments.filter(
          (e) =>
            e.source === "organization_assigned" &&
            (e.membershipId === membershipId ||
              (e.studentId === existing.userId && e.organizationId === existing.organizationId)) &&
            e.accessStatus !== "revoked"
        ).length
      : 0;

    updateState((prev) => ({
      ...prev,
      organizationMemberships: prev.organizationMemberships.map((m) =>
        m.id === membershipId ? { ...m, status: "left", leftAt } : m
      ),
      enrollments: revokeOrgAccess
        ? prev.enrollments.map((e) => {
            if (e.source !== "organization_assigned") return e;
            const matchesMembership =
              e.membershipId === membershipId ||
              (e.studentId === existing.userId && e.organizationId === existing.organizationId);
            if (!matchesMembership || e.accessStatus === "revoked") return e;
            return { ...e, accessStatus: "revoked" };
          })
        : prev.enrollments,
      auditLogs: [
        appendAudit(prev, {
          action: "membership.left",
          module: "Organizations",
          performedBy: actor,
          entityType: "OrganizationMembership",
          entityId: membershipId,
          affectedEntity: `${user?.fullName ?? existing.userId} ← ${org?.name ?? existing.organizationId}`,
          organizationName: org?.name ?? "Unknown",
          status: "warning",
          details: revokeOrgAccess
            ? `Membership ended on ${leftAt}. Personal enrollments and account preserved; ${affectedOrgEnrollmentCount} organization-assigned enrollment(s) marked revoked.`
            : `Membership ended on ${leftAt}. User account, assignment history, and personal/assigned enrollments preserved.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "info",
      title: "Organization membership ended",
      message: "User account and personal marketplace enrollments preserved.",
    });
    return { ok: true };
  },

  createOrganizationCourseAssignment(
    payload: {
      organizationId: string;
      courseId: string;
      assignedToUserIds: string[];
      teamId?: string;
      batchId?: string;
      assignedBy: string;
      dueDate?: string;
      status?: SaAssignmentStatus;
    },
    actor = "Super Admin"
  ): { ok: boolean; error?: string; assignment?: SaOrganizationCourseAssignment } {
    const org = state.organizations.find((o) => o.id === payload.organizationId);
    if (!org) return { ok: false, error: "Referenced organization does not exist." };
    const course = state.courses.find((c) => c.id === payload.courseId);
    if (!course) return { ok: false, error: "Referenced course does not exist." };
    if (course.marketAvailability === "marketplace_only") {
      return {
        ok: false,
        error: "Marketplace-only courses cannot be assigned to organizations until availability allows organization learning.",
      };
    }
    const cleanTeamId = payload.teamId?.trim() || undefined;
    if (cleanTeamId) {
      const team = state.teams.find((t) => t.id === cleanTeamId);
      if (!team || team.organizationId !== org.id) {
        return { ok: false, error: "Selected team does not belong to this organization." };
      }
    }
    const uniqueRecipients = Array.from(new Set(payload.assignedToUserIds.map((id) => id.trim()).filter(Boolean)));
    if (uniqueRecipients.length === 0) {
      return { ok: false, error: "At least one recipient user must be selected." };
    }
    const missingUser = uniqueRecipients.find((uid) => !state.users.some((u) => u.id === uid));
    if (missingUser) {
      return { ok: false, error: `Assigned user "${missingUser}" does not exist.` };
    }
    if (payload.batchId && !state.batches.some((b) => b.id === payload.batchId)) {
      return { ok: false, error: "Selected batch does not exist." };
    }
    if (payload.dueDate && !isValidIsoDate(payload.dueDate)) {
      return { ok: false, error: "Due date must be a valid YYYY-MM-DD date." };
    }
    const duplicate = state.courseAssignments.some(
      (a) =>
        a.organizationId === org.id &&
        a.courseId === course.id &&
        (a.batchId ?? "") === (payload.batchId ?? "") &&
        (a.teamId ?? "") === (cleanTeamId ?? "") &&
        a.status !== "cancelled" &&
        a.status !== "completed" &&
        a.assignedToUserIds.some((uid) => uniqueRecipients.includes(uid))
    );
    if (duplicate) {
      return {
        ok: false,
        error: "An active organization assignment already exists for this course and one or more selected recipients.",
      };
    }
    const assignment: SaOrganizationCourseAssignment = {
      id: makeId("asg"),
      organizationId: org.id,
      courseId: course.id,
      assignedToUserIds: uniqueRecipients,
      teamId: cleanTeamId,
      batchId: payload.batchId || undefined,
      assignedBy: payload.assignedBy.trim() || actor,
      dueDate: payload.dueDate || undefined,
      status: payload.status ?? "assigned",
      createdAt: todayIsoDate(),
    };
    updateState((prev) => ({
      ...prev,
      courseAssignments: [assignment, ...prev.courseAssignments],
      auditLogs: [
        appendAudit(prev, {
          action: "course.assignment.created",
          module: "Courses",
          performedBy: actor,
          entityType: "OrganizationCourseAssignment",
          entityId: assignment.id,
          affectedEntity: `${course.title} → ${org.name} (${uniqueRecipients.length} learner(s))`,
          organizationName: org.name,
          status: "success",
          details: `Created organization course assignment${assignment.batchId ? ` for batch ${assignment.batchId}` : ""}. Kept separate from individual marketplace enrollments.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Course assigned", message: `${org.name} (${uniqueRecipients.length} user(s))` });
    return { ok: true, assignment };
  },

  updateCourseAssignmentStatus(
    assignmentId: string,
    status: SaAssignmentStatus,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const allowed: SaAssignmentStatus[] = ["assigned", "in_progress", "completed", "cancelled"];
    if (!allowed.includes(status)) {
      return { ok: false, error: "Invalid assignment status." };
    }
    const existing = state.courseAssignments.find((a) => a.id === assignmentId);
    if (!existing) return { ok: false, error: "Course assignment not found." };
    if (existing.status === status) {
      return { ok: false, error: `Assignment is already '${status.replace(/_/g, " ")}'.` };
    }
    const org = state.organizations.find((o) => o.id === existing.organizationId);
    updateState((prev) => ({
      ...prev,
      courseAssignments: prev.courseAssignments.map((a) =>
        a.id === assignmentId ? { ...a, status, updatedAt: todayIsoDate() } : a
      ),
      auditLogs: [
        appendAudit(prev, {
          action: `course.assignment.${status}`,
          module: "Courses",
          performedBy: actor,
          entityType: "OrganizationCourseAssignment",
          entityId: assignmentId,
          affectedEntity: `${existing.courseId} @ ${org?.name ?? existing.organizationId}`,
          organizationName: org?.name ?? "Unknown",
          status: status === "cancelled" ? "warning" : "success",
          details: `Updated course assignment status from '${existing.status}' to '${status}'.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: `Assignment ${status.replace(/_/g, " ")}` });
    return { ok: true };
  },

  updateEnrollmentExpiry(
    enrollmentId: string,
    accessExpiresAt: string | null,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.enrollments.find((e) => e.id === enrollmentId);
    if (!existing) {
      return { ok: false, error: "Enrollment record not found." };
    }
    if (existing.source !== "individual_marketplace") {
      return {
        ok: false,
        error: "Expiry updates are permitted only for individual marketplace enrollments.",
      };
    }
    const normalized = accessExpiresAt === null ? undefined : accessExpiresAt.trim() || undefined;
    if (normalized && !isValidIsoDate(normalized)) {
      return { ok: false, error: "Expiry date must be a valid YYYY-MM-DD date." };
    }
    const nextAccessStatus: SaAccessStatus =
      existing.accessStatus === "revoked"
        ? "revoked"
        : computeAccessStatus({ accessStatus: "active", accessExpiresAt: normalized });

    updateState((prev) => ({
      ...prev,
      enrollments: prev.enrollments.map((e) =>
        e.id === enrollmentId
          ? {
              ...e,
              accessExpiresAt: normalized,
              accessStatus: nextAccessStatus,
            }
          : e
      ),
      auditLogs: [
        appendAudit(prev, {
          action: "enrollment.expiry.updated",
          module: "Users",
          performedBy: actor,
          entityType: "Enrollment",
          entityId: enrollmentId,
          affectedEntity: `${existing.studentName} — ${existing.courseTitle}`,
          organizationName: "Individual Marketplace",
          status: "success",
          details: normalized
            ? `Updated individual marketplace access expiry from '${existing.accessExpiresAt ?? "none"}' to '${normalized}'. Effective access: ${nextAccessStatus}. Learning progress (${existing.progressPct}%) preserved.`
            : `Removed access expiry date (was '${existing.accessExpiresAt ?? "none"}'). Effective access: ${nextAccessStatus}. Learning progress (${existing.progressPct}%) preserved.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "success",
      title: normalized ? "Access expiry updated" : "Access expiry removed",
      message: `${existing.studentName} · ${nextAccessStatus}`,
    });
    return { ok: true };
  },

  revokeEnrollmentAccess(
    enrollmentId: string,
    reason: string,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const existing = state.enrollments.find((e) => e.id === enrollmentId);
    if (!existing) {
      return { ok: false, error: "Enrollment record not found." };
    }
    if (existing.source !== "individual_marketplace") {
      return {
        ok: false,
        error: "Access revocation here is permitted only for individual marketplace enrollments.",
      };
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      return { ok: false, error: "A revocation reason is required." };
    }
    if (existing.accessStatus === "revoked") {
      return { ok: false, error: "Access for this enrollment is already revoked." };
    }

    updateState((prev) => ({
      ...prev,
      enrollments: prev.enrollments.map((e) =>
        e.id === enrollmentId
          ? {
              ...e,
              accessStatus: "revoked",
              revokedReason: trimmedReason,
            }
          : e
      ),
      auditLogs: [
        appendAudit(prev, {
          action: "enrollment.access.revoked",
          module: "Users",
          performedBy: actor,
          entityType: "Enrollment",
          entityId: enrollmentId,
          affectedEntity: `${existing.studentName} — ${existing.courseTitle}`,
          organizationName: "Individual Marketplace",
          status: "warning",
          details: `Revoked individual marketplace access. Reason: ${trimmedReason}. Progress (${existing.progressPct}%) and status ('${existing.status}') preserved; organization memberships and assignments untouched.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({
      type: "warning",
      title: "Marketplace access revoked",
      message: `${existing.studentName} — progress history preserved.`,
    });
    return { ok: true };
  },

  // Certificates oversight (demo records only)
  issueDemoCertificate(
    studentId: string,
    courseId: string,
    actor = "Super Admin",
    options?: { enrollmentId?: string; completionRoute?: SaEnrollmentSource }
  ): { ok: boolean; error?: string } {
    const student = state.users.find((u) => u.id === studentId && u.role === "student");
    const course = state.courses.find((c) => c.id === courseId);
    if (!student || !course) return { ok: false, error: "Select a valid student and course." };
    let linkedEnrollment: SaEnrollmentRecord | undefined;
    if (options?.enrollmentId) {
      linkedEnrollment = state.enrollments.find((e) => e.id === options.enrollmentId);
      if (!linkedEnrollment) {
        return { ok: false, error: "Referenced enrollment record does not exist." };
      }
      if (linkedEnrollment.studentId !== student.id || linkedEnrollment.courseId !== course.id) {
        return { ok: false, error: "Referenced enrollment does not match the selected student and course." };
      }
      if (linkedEnrollment.status !== "completed") {
        return {
          ok: false,
          error: `Certificates can only be issued for completed enrollments (current status: '${linkedEnrollment.status}').`,
        };
      }
      const effectiveAccess = computeAccessStatus(linkedEnrollment);
      if (effectiveAccess === "expired" || effectiveAccess === "revoked") {
        return {
          ok: false,
          error: `Certificates cannot be issued for an enrollment whose access is '${effectiveAccess}'.`,
        };
      }
    }
    const existingActive = state.certificates.find(
      (c) => c.studentId === student.id && c.courseId === course.id && c.status === "issued"
    );
    if (existingActive) {
      return {
        ok: false,
        error: `An active certificate (${existingActive.certificateCode}) already exists for this student and course.`,
      };
    }
    const resolvedRoute = linkedEnrollment?.source ?? options?.completionRoute;
    const isMarketplaceCert =
      linkedEnrollment?.source === "individual_marketplace" ||
      (!linkedEnrollment && resolvedRoute === "individual_marketplace");
    const certOrgId = isMarketplaceCert
      ? undefined
      : linkedEnrollment?.organizationId ?? course.organizationId;
    const certOrgName = isMarketplaceCert
      ? "Individual Marketplace"
      : linkedEnrollment?.organizationId
        ? state.organizations.find((o) => o.id === linkedEnrollment.organizationId)?.name ?? course.organizationName
        : course.organizationName;
    const code = `HRX-2026-${course.courseCode.split("-")[1] ?? "GEN"}-${Math.floor(1000 + Math.random() * 8999)}`;
    const cert: SaCertificateRecord = {
      id: makeId("cert-demo"),
      certificateCode: code,
      studentId: student.id,
      studentName: student.fullName,
      studentEmail: student.email,
      organizationId: certOrgId,
      organizationName: certOrgName,
      courseId: course.id,
      courseTitle: course.title,
      enrollmentId: linkedEnrollment?.id,
      completionRoute: resolvedRoute,
      instructorName: course.instructorName,
      issuedAt: todayIsoDate(),
      status: "issued",
      verificationHash: `sim-${makeChecksum(code + student.email)}`,
      history: [{ id: makeId("ch"), status: "issued", actor, reason: "Issued in Super Admin prototype registry.", timestamp: nowStamp() }],
      source: "recorded_session",
    };
    updateState((prev) => ({
      ...prev,
      certificates: [cert, ...prev.certificates],
      auditLogs: [
        appendAudit(prev, { action: "certificate.issued", module: "Certificates", performedBy: actor, entityType: "Certificate", entityId: cert.id, affectedEntity: `${code} — ${student.fullName}`, organizationName: cert.organizationName, status: "success", details: "Issued demonstration certificate." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Demo certificate issued", message: code });
    return { ok: true };
  },

  setCertificateStatus(id: string, status: "issued" | "revoked", reason: string, actor = "Super Admin") {
    const existing = state.certificates.find((c) => c.id === id);
    if (!existing) return;
    const histStatus = status === "revoked" ? "revoked" : "restored";
    updateState((prev) => ({
      ...prev,
      certificates: prev.certificates.map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              revokedReason: status === "revoked" ? reason : undefined,
              history: [{ id: makeId("ch"), status: histStatus, actor, reason: reason || `Marked ${histStatus}.`, timestamp: nowStamp() }, ...(c.history ?? [])],
            }
          : c
      ),
      auditLogs: [
        appendAudit(prev, { action: `certificate.${histStatus}`, module: "Certificates", performedBy: actor, entityType: "Certificate", entityId: id, affectedEntity: existing.certificateCode, organizationName: existing.organizationName, status: status === "revoked" ? "warning" : "success", details: reason || `Certificate marked ${histStatus}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: status === "revoked" ? "warning" : "success", title: `Certificate ${histStatus}`, message: existing.certificateCode });
  },

  // Security Event Review
  markSecurityReviewed(eventId: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const ev = state.securityEvents.find((e) => e.id === eventId);
    if (!ev) return { ok: false, error: "Security event not found." };
    if (ev.reviewStatus === "reviewed") {
      return { ok: false, error: "Security event has already been reviewed." };
    }
    updateState((prev) => ({
      ...prev,
      securityEvents: prev.securityEvents.map((e) =>
        e.id === eventId ? { ...e, reviewStatus: "reviewed", status: e.status === "monitored" ? "resolved" : e.status, reviewedBy: actor, reviewedAt: nowStamp() } : e
      ),
      auditLogs: [
        appendAudit(prev, { action: "security.event.reviewed", module: "Security", performedBy: actor, entityType: "SecurityEvent", entityId: eventId, affectedEntity: ev.eventType, organizationName: "Platform Wide", status: "success", details: `Marked security event for '${ev.actor}' as reviewed.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Security event reviewed" });
    return { ok: true };
  },

  // Data & Backup Management (Real prototype JSON snapshots + safety restore!)
  createPrototypeBackup(label: string, type: SaBackupRecord["type"] = "full", actor = "Super Admin"): SaBackupRecord {
    const snapshot = extractPayload(state);
    const json = JSON.stringify(snapshot);
    const record: SaBackupRecord = {
      id: makeId("bkp"),
      backupCode: `BKP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(10 + Math.random() * 89)}`,
      label: label.trim() || "Prototype Snapshot",
      type,
      sizeKb: Math.max(1, Math.round((json.length / 1024) * 10) / 10),
      recordsCount: countRecords(snapshot),
      status: "completed",
      createdAt: nowStamp(),
      createdBy: actor,
      checksum: makeChecksum(json),
      snapshot,
      isSimulated: true,
    };
    updateState((prev) => {
      const nextBackups = [record, ...prev.backups].map((b, idx) =>
        idx >= 6 && b.snapshot ? { ...b, snapshot: undefined } : b
      );
      return {
        ...prev,
        backups: nextBackups,
        auditLogs: [
          appendAudit(prev, { action: "data.backup.created", module: "Data Management", performedBy: actor, entityType: "Backup", entityId: record.id, affectedEntity: record.backupCode, organizationName: "Platform Wide", status: "success", details: `Created prototype snapshot (${record.recordsCount} records, ${record.sizeKb} KB).` }),
          ...prev.auditLogs,
        ],
      };
    });
    pushSaToast({ type: "success", title: "Snapshot backup created", message: record.backupCode });
    return record;
  },

  restorePrototypePayload(payload: SaStoreDataPayload, sourceLabel: string, actor = "Super Admin") {
    // 1. Always take an automatic safety snapshot before restoring!
    const safety = extractPayload(state);
    const safetyJson = JSON.stringify(safety);
    const safetyBackup: SaBackupRecord = {
      id: makeId("bkp-safe"),
      backupCode: `SAFE-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(10 + Math.random() * 89)}`,
      label: `Auto Safety Snapshot (Before restoring ${sourceLabel})`,
      type: "safety_snapshot",
      sizeKb: Math.max(1, Math.round((safetyJson.length / 1024) * 10) / 10),
      recordsCount: countRecords(safety),
      status: "completed",
      createdAt: nowStamp(),
      createdBy: "System Safety Guard",
      checksum: makeChecksum(safetyJson),
      snapshot: safety,
      isSimulated: true,
    };
    const normalizedPayload = normalizeDualMarketData({
      users: payload.users ?? [],
      courses: payload.courses ?? [],
      enrollments: payload.enrollments ?? [],
      teams: payload.teams ?? [],
      organizationMemberships: payload.organizationMemberships ?? [],
      courseAssignments: payload.courseAssignments ?? [],
    });
    updateState((prev) => ({
      ...prev,
      ...payload,
      users: normalizedPayload.users,
      courses: normalizedPayload.courses,
      enrollments: normalizedPayload.enrollments,
      teams: normalizedPayload.teams,
      organizationMemberships: normalizedPayload.organizationMemberships,
      courseAssignments: normalizedPayload.courseAssignments,
      ...normalizeFinancialData({
        transactions: payload.transactions ?? prev.transactions,
        refundRequests: payload.refundRequests ?? prev.refundRequests,
        instructorPayouts: payload.instructorPayouts ?? prev.instructorPayouts,
      }),
      version: SA_STORAGE_VERSION,
      backups: [safetyBackup, ...prev.backups],
      auditLogs: [
        appendAudit(
          { ...prev, auditLogs: payload.auditLogs ?? prev.auditLogs },
          { action: "data.restore.completed", module: "Data Management", performedBy: actor, entityType: "Restore", entityId: safetyBackup.id, affectedEntity: sourceLabel, organizationName: "Platform Wide", status: "warning", details: `Restored prototype dataset from '${sourceLabel}'. Safety snapshot ${safetyBackup.backupCode} saved.` }
        ),
        ...(payload.auditLogs ?? prev.auditLogs),
      ],
    }));
    pushSaToast({
      type: "success",
      title: "Prototype data restored",
      message: `Safety snapshot ${safetyBackup.backupCode} saved first.`,
    });
  },

  recordImport(record: Omit<SaImportRecord, "id" | "importedAt">, actor = "Super Admin") {
    const item: SaImportRecord = { ...record, id: makeId("imp"), importedAt: nowStamp() };
    updateState((prev) => ({
      ...prev,
      imports: [item, ...prev.imports],
      auditLogs: [
        appendAudit(prev, { action: `data.import.${item.status}`, module: "Data Management", performedBy: actor, entityType: "Import", entityId: item.id, affectedEntity: item.fileName, organizationName: "Platform Wide", status: item.status === "rejected" ? "warning" : "success", details: item.notes }),
        ...prev.auditLogs,
      ],
    }));
  },

  // Settings
  saveSettings(settings: SaSystemSettings, sectionLabel: string, actor = "Super Admin") {
    updateState((prev) => ({
      ...prev,
      settings,
      auditLogs: [
        appendAudit(prev, { action: "settings.updated", module: "System Settings", performedBy: actor, entityType: "Settings", entityId: sectionLabel, affectedEntity: `Settings · ${sectionLabel}`, organizationName: "Platform Wide", status: "success", details: `Updated isolated Super Admin settings section: ${sectionLabel}.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Settings saved", message: `${sectionLabel} preferences updated.` });
  },

  resetSettingsSection(section: keyof SaSystemSettings, actor = "Super Admin") {
    const defaults = createDefaultSettings();
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, [section]: defaults[section] },
      auditLogs: [
        appendAudit(prev, { action: "settings.reset", module: "System Settings", performedBy: actor, entityType: "Settings", entityId: section, affectedEntity: `Settings · ${section}`, organizationName: "Platform Wide", status: "success", details: `Reset '${section}' settings to defaults.` }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "info", title: "Section reset", message: `${section} restored to defaults.` });
  },

  saveAdminPreferences(patch: Partial<SaStoreState["adminPreferences"]>, actor = "Super Admin") {
    updateState((prev) => ({
      ...prev,
      adminPreferences: { ...prev.adminPreferences, ...patch },
      auditLogs: [
        appendAudit(prev, { action: "profile.updated", module: "Admin Profile", performedBy: actor, entityType: "Profile", entityId: "admin-profile", affectedEntity: patch.displayName ?? actor, organizationName: "Platform Wide", status: "success", details: "Updated local Super Admin display preferences." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Profile updated" });
  },

  resetDemoState(actor = "Super Admin") {
    const fresh = createInitialSuperAdminState();
    state = {
      ...fresh,
      auditLogs: [
        {
          id: makeId("aud"),
          auditCode: "AUD-RESET",
          action: "system.demo_reset",
          module: "Data Management",
          performedBy: actor,
          entityType: "PrototypeStore",
          entityId: "localStorage",
          affectedEntity: "HRX Super Admin Demo Store",
          organizationName: "Platform Wide",
          timestamp: nowStamp(),
          status: "warning",
          details: "Controlled reset restored initial demonstration dataset.",
          source: "recorded_session",
        },
        ...fresh.auditLogs,
      ],
    };
    emit();
    pushSaToast({ type: "info", title: "Demo dataset reset", message: "Initial interconnected sample records restored." });
  },
};
