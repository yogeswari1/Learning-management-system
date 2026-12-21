import { useSyncExternalStore } from "react";

import {
  createDefaultSettings,
  createInitialSuperAdminState,
  SA_STORAGE_VERSION,
} from "@/super-admin/data/demoData";
import type {
  SaAcademicCategory,
  SaAcademicYear,
  SaAnnouncement,
  SaAuditLogEntry,
  SaBackupRecord,
  SaBatch,
  SaCertificateRecord,
  SaCourseStatus,
  SaDepartment,
  SaImportRecord,
  SaLearningProgram,
  SaNotificationRecord,
  SaOrganization,
  SaOrganizationStatus,
  SaPermissionActionSet,
  SaPermissionCategory,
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
  SaUserStatus,
} from "@/super-admin/types";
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
    roles: s.roles,
    courses: s.courses,
    enrollments: s.enrollments,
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
    p.courses.length +
    p.departments.length +
    p.categories.length +
    p.plans.length +
    p.subscriptions.length +
    p.tickets.length +
    p.announcements.length +
    p.certificates.length +
    p.auditLogs.length
  );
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
    return {
      ...fallback,
      ...parsed,
      organizations: Array.isArray(parsed.organizations) ? parsed.organizations : fallback.organizations,
      users: Array.isArray(parsed.users) ? parsed.users : fallback.users,
      roles: Array.isArray(parsed.roles) ? parsed.roles : fallback.roles,
      courses: Array.isArray(parsed.courses) ? parsed.courses : fallback.courses,
      enrollments: Array.isArray(parsed.enrollments) ? parsed.enrollments : fallback.enrollments,
      departments: Array.isArray(parsed.departments) ? parsed.departments : fallback.departments,
      categories: Array.isArray(parsed.categories) ? parsed.categories : fallback.categories,
      subjects: Array.isArray(parsed.subjects) ? parsed.subjects : fallback.subjects,
      batches: Array.isArray(parsed.batches) ? parsed.batches : fallback.batches,
      sections: Array.isArray(parsed.sections) ? parsed.sections : fallback.sections,
      academicYears: Array.isArray(parsed.academicYears) ? parsed.academicYears : fallback.academicYears,
      programs: Array.isArray(parsed.programs) ? parsed.programs : fallback.programs,
      plans: Array.isArray(parsed.plans) ? parsed.plans : fallback.plans,
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : fallback.subscriptions,
      subscriptionHistory: Array.isArray(parsed.subscriptionHistory) ? parsed.subscriptionHistory : fallback.subscriptionHistory,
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
    // Gracefully handle quota errors without crashing UI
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
    const users = s.users.filter((u) => u.organizationId === orgId);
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

  getDashboardMetrics(s: SaStoreState) {
    const noticeDays = s.settings.notifications.subscriptionExpiryNoticeDays || 30;
    const computedSubs = s.subscriptions.map((sub) =>
      computeSubscriptionStatus(sub.renewalDate, sub.status, noticeDays)
    );
    return {
      totalOrganizations: s.organizations.length,
      activeOrganizations: s.organizations.filter((o) => o.status === "active").length,
      inactiveOrganizations: s.organizations.filter((o) => o.status === "inactive").length,
      pendingOrganizations: s.organizations.filter((o) => o.status === "pending").length,
      totalInstructors: s.users.filter((u) => u.role === "instructor").length,
      totalStudents: s.users.filter((u) => u.role === "student").length,
      totalUsers: s.users.length,
      activeUsers: s.users.filter((u) => u.status === "active").length,
      inactiveUsers: s.users.filter((u) => u.status === "inactive").length,
      suspendedUsers: s.users.filter((u) => u.status === "suspended").length,
      totalCourses: s.courses.length,
      activeCourses: s.courses.filter((c) => c.status === "published").length,
      pendingApprovals:
        s.organizations.filter((o) => o.status === "pending").length +
        s.courses.filter((c) => c.status === "pending_approval" || c.status === "under_review").length,
      activeSubscriptions: computedSubs.filter((st) => st === "active" || st === "trial").length,
      expiringSubscriptions: computedSubs.filter((st) => st === "expiring").length,
      expiredSubscriptions: computedSubs.filter((st) => st === "expired").length,
      openTickets: s.tickets.filter((t) =>
        ["open", "in_progress", "waiting_for_response", "escalated"].includes(t.status)
      ).length,
      certificatesIssued: s.certificates.filter((c) => c.status === "issued").length,
      certificatesRevoked: s.certificates.filter((c) => c.status === "revoked").length,
      unreadNotifications: s.notifications.filter((n) => !n.read).length,
      pendingSecurityReviews: s.securityEvents.filter((e) => e.reviewStatus === "pending_review").length,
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

function resolveRecipients(
  s: SaStoreState,
  audience: SaAnnouncement["audience"],
  targetOrgId?: string
): SaUser[] {
  return s.users.filter((u) => {
    if (u.status === "suspended") return false;
    if (targetOrgId && u.organizationId !== targetOrgId) return false;
    if (audience === "all") return true;
    if (audience === "organizations") return true;
    if (audience === "org_admins") return u.role === "org_admin" || u.role === "super_admin";
    if (audience === "instructors") return u.role === "instructor";
    if (audience === "students") return u.role === "student";
    return false;
  });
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
    if (patch.name && state.organizations.some((o) => o.id !== id && o.name.trim().toLowerCase() === patch.name!.trim().toLowerCase())) {
      return { ok: false, error: "Another organization already uses this name." };
    }
    updateState((prev) => ({
      ...prev,
      organizations: prev.organizations.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      users: patch.name
        ? prev.users.map((u) => (u.organizationId === id ? { ...u, organizationName: patch.name! } : u))
        : prev.users,
      courses: patch.name
        ? prev.courses.map((c) => (c.organizationId === id ? { ...c, organizationName: patch.name! } : c))
        : prev.courses,
      subscriptions: patch.name
        ? prev.subscriptions.map((s) => (s.organizationId === id ? { ...s, organizationName: patch.name! } : s))
        : prev.subscriptions,
      auditLogs: [
        appendAudit(prev, {
          action: "organization.updated",
          module: "Organizations",
          performedBy: actor,
          entityType: "Organization",
          entityId: id,
          affectedEntity: `${patch.name ?? existing.name} (${existing.code})`,
          organizationName: patch.name ?? existing.name,
          status: "success",
          details: "Updated organization details and synced related references.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Organization updated", message: patch.name ?? existing.name });
    return { ok: true };
  },

  setOrganizationStatus(id: string, status: SaOrganizationStatus, actor = "Super Admin") {
    const existing = state.organizations.find((o) => o.id === id);
    if (!existing) return;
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
    payload: Omit<SaUser, "id" | "userCode" | "registrationDate" | "lastActive" | "issuesCount" | "source">,
    actor = "Super Admin"
  ): { ok: boolean; error?: string } {
    const emailNorm = payload.email.trim().toLowerCase();
    if (state.users.some((u) => u.email.trim().toLowerCase() === emailNorm)) {
      return { ok: false, error: "A user with this email already exists in the directory." };
    }
    const org = state.organizations.find((o) => o.id === payload.organizationId);
    if (!org) return { ok: false, error: "Selected organization does not exist." };
    const prefix = payload.role === "super_admin" ? "SA" : payload.role === "org_admin" ? "OA" : payload.role === "instructor" ? "INS" : "STU";
    const record: SaUser = {
      ...payload,
      id: makeId("usr"),
      email: emailNorm,
      organizationName: org.name,
      userCode: `${prefix}-${Math.floor(1000 + Math.random() * 8999)}`,
      registrationDate: new Date().toISOString().slice(0, 10),
      lastActive: "Never (just created)",
      issuesCount: 0,
      source: "recorded_session",
    };
    updateState((prev) => ({
      ...prev,
      users: [record, ...prev.users],
      subscriptions: prev.subscriptions.map((s) =>
        s.organizationId === record.organizationId ? { ...s, seatsUsed: s.seatsUsed + 1 } : s
      ),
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
          details: `Added prototype account with role '${record.roleLabel}'.`,
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "User added", message: `${record.fullName} (${record.userCode})` });
    return { ok: true };
  },

  updateUser(id: string, patch: Partial<SaUser>, actor = "Super Admin") {
    const existing = state.users.find((u) => u.id === id);
    if (!existing) return;
    const nextOrg = patch.organizationId
      ? state.organizations.find((o) => o.id === patch.organizationId)
      : undefined;
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === id
          ? { ...u, ...patch, organizationName: nextOrg?.name ?? patch.organizationName ?? u.organizationName }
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
          organizationName: nextOrg?.name ?? existing.organizationName,
          status: "success",
          details: "Updated permitted user profile information.",
        }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "User updated", message: patch.fullName ?? existing.fullName });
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

  deleteRole(roleId: string, actor = "Super Admin") {
    const role = state.roles.find((r) => r.id === roleId);
    if (!role || role.isSystem || role.isProtected) return;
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
  },

  updateRolePermissions(
    roleId: string,
    permissions: Record<SaPermissionCategory, SaPermissionActionSet>,
    actor = "Super Admin"
  ) {
    const role = state.roles.find((r) => r.id === roleId);
    if (!role || role.isProtected) return;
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
    updateState((prev) => ({
      ...prev,
      departments: prev.departments.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      auditLogs: [
        appendAudit(prev, { action: "academic.department.updated", module: "Academic Management", performedBy: actor, entityType: "Department", entityId: id, affectedEntity: patch.name ?? existing.name, organizationName: existing.organizationName, status: "success", details: "Updated academic department." }),
        ...prev.auditLogs,
      ],
    }));
    pushSaToast({ type: "success", title: "Department updated" });
  },
  deleteDepartment(id: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const existing = state.departments.find((d) => d.id === id);
    if (!existing) return { ok: false, error: "Department not found." };
    const referenced = state.categories.some((c) => c.departmentName === existing.name);
    if (referenced) return { ok: false, error: "Cannot delete department while categories reference it." };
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
      organizationId: string;
      assignedTo: string;
    },
    actor = "Super Admin"
  ) {
    const org = state.organizations.find((o) => o.id === payload.organizationId);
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
      organizationName: org?.name ?? "HRX Academy Global",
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

  // Certificates oversight (demo records only)
  issueDemoCertificate(studentId: string, courseId: string, actor = "Super Admin"): { ok: boolean; error?: string } {
    const student = state.users.find((u) => u.id === studentId && u.role === "student");
    const course = state.courses.find((c) => c.id === courseId);
    if (!student || !course) return { ok: false, error: "Select a valid student and course." };
    const code = `HRX-2026-${course.courseCode.split("-")[1] ?? "GEN"}-${Math.floor(1000 + Math.random() * 8999)}`;
    const cert: SaCertificateRecord = {
      id: makeId("cert-demo"),
      certificateCode: code,
      studentId: student.id,
      studentName: student.fullName,
      studentEmail: student.email,
      organizationId: course.organizationId,
      organizationName: course.organizationName,
      courseId: course.id,
      courseTitle: course.title,
      instructorName: course.instructorName,
      issuedAt: new Date().toISOString().slice(0, 10),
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
  markSecurityReviewed(eventId: string, actor = "Super Admin") {
    const ev = state.securityEvents.find((e) => e.id === eventId);
    if (!ev) return;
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
    updateState((prev) => ({
      ...prev,
      backups: [record, ...prev.backups],
      auditLogs: [
        appendAudit(prev, { action: "data.backup.created", module: "Data Management", performedBy: actor, entityType: "Backup", entityId: record.id, affectedEntity: record.backupCode, organizationName: "Platform Wide", status: "success", details: `Created prototype snapshot (${record.recordsCount} records, ${record.sizeKb} KB).` }),
        ...prev.auditLogs,
      ],
    }));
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
    updateState((prev) => ({
      ...prev,
      ...payload,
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
