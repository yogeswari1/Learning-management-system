import type { SaStoreDataPayload, SaTicketStatus } from "@/super-admin/types";

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^[+]?[0-9\s\-()]{7,20}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return true; // optional unless enforced by caller
  return PHONE_REGEX.test(trimmed);
}

export function addDaysIso(dateStr: string, days: number): string {
  const base = new Date(dateStr || Date.now());
  if (Number.isNaN(base.getTime())) {
    return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  }
  return new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10);
}

export function computeSubscriptionStatus(
  renewalDate: string,
  currentStatus: "active" | "expiring" | "expired" | "trial",
  noticeDays = 30
): "active" | "expiring" | "expired" | "trial" {
  const target = new Date(renewalDate);
  if (Number.isNaN(target.getTime())) return currentStatus;
  const diffDays = Math.ceil((target.getTime() - Date.now()) / 86400000);
  if (diffDays < 0) return "expired";
  if (currentStatus === "trial") return "trial";
  if (diffDays <= noticeDays) return "expiring";
  return "active";
}

export function makeChecksum(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `sim-fnv-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export const ALLOWED_TICKET_TRANSITIONS: Record<SaTicketStatus, readonly SaTicketStatus[]> = {
  open: ["open", "in_progress", "waiting_for_response", "escalated", "resolved", "closed"],
  in_progress: ["in_progress", "waiting_for_response", "escalated", "resolved", "closed"],
  waiting_for_response: ["waiting_for_response", "in_progress", "escalated", "resolved", "closed"],
  escalated: ["escalated", "in_progress", "waiting_for_response", "resolved", "closed"],
  resolved: ["resolved", "closed", "in_progress"],
  closed: ["closed", "open"],
};

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  preview?: {
    organizations: number;
    users: number;
    courses: number;
    teams: number;
    memberships: number;
    enrollments: number;
    assignments: number;
    tickets: number;
    subscriptions: number;
    certificates: number;
    auditLogs: number;
    exportedAt?: string;
  };
  payload?: SaStoreDataPayload;
}

const REQUIRED_ARRAY_KEYS: readonly (keyof SaStoreDataPayload)[] = [
  "organizations",
  "users",
  "roles",
  "courses",
  "departments",
  "categories",
  "plans",
  "subscriptions",
  "tickets",
  "announcements",
  "certificates",
  "auditLogs",
];

const VALID_TEAM_STATUSES = new Set(["active", "inactive"]);
const VALID_MEMBERSHIP_STATUSES = new Set(["active", "left"]);
const VALID_ASSIGNMENT_STATUSES = new Set(["assigned", "in_progress", "completed", "cancelled"]);
const VALID_ENROLLMENT_SOURCES = new Set(["individual_marketplace", "organization_assigned"]);
const VALID_ACCESS_STATUSES = new Set(["active", "expired", "revoked"]);
const VALID_ENROLLMENT_STATUSES = new Set(["active", "completed", "dropped"]);
const VALID_CERTIFICATE_STATUSES = new Set(["issued", "revoked"]);
const VALID_LEARNER_TYPES = new Set(["individual", "organization", "both"]);
const VALID_MARKET_AVAIL = new Set(["marketplace_only", "organization_only", "both"]);
const VALID_VISIBILITIES = new Set(["public", "restricted", "hidden"]);

function isValidIsoDateStr(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const part = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(part)) return false;
  const d = new Date(`${part}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === part;
}

function checkUniqueIds(
  records: Array<Record<string, unknown>>,
  label: string
): { ok: true; ids: Set<string> } | { ok: false; error: string } {
  const ids = new Set<string>();
  for (const row of records) {
    if (!row || typeof row !== "object") {
      return { ok: false, error: `Invalid record object found in "${label}".` };
    }
    const id = typeof row.id === "string" ? row.id.trim() : "";
    if (!id) {
      return { ok: false, error: `One or more records in "${label}" are missing a valid "id".` };
    }
    if (ids.has(id)) {
      return { ok: false, error: `Duplicate ID "${id}" detected in "${label}".` };
    }
    ids.add(id);
  }
  return { ok: true, ids };
}

export function validateBackupJson(raw: unknown): BackupValidationResult {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "File must contain a valid JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const dataNode =
    obj.data && typeof obj.data === "object"
      ? (obj.data as Record<string, unknown>)
      : obj;

  for (const key of REQUIRED_ARRAY_KEYS) {
    if (!Array.isArray(dataNode[key])) {
      return {
        valid: false,
        error: `Missing or invalid required array field: "${key}".`,
      };
    }
  }

  if (!dataNode.settings || typeof dataNode.settings !== "object") {
    return { valid: false, error: 'Missing required object field: "settings".' };
  }

  const orgs = dataNode.organizations as Array<Record<string, unknown>>;
  const orgCheck = checkUniqueIds(orgs, "organizations");
  if (!orgCheck.ok) return { valid: false, error: orgCheck.error };
  if (orgCheck.ids.size === 0) {
    return { valid: false, error: "Backup must include at least one valid organization with an ID." };
  }
  const orgIds = orgCheck.ids;

  const users = dataNode.users as Array<Record<string, unknown>>;
  const userCheck = checkUniqueIds(users, "users");
  if (!userCheck.ok) return { valid: false, error: userCheck.error };
  const userIds = userCheck.ids;
  for (const u of users) {
    if (!u.email || typeof u.email !== "string") {
      return { valid: false, error: `User "${String(u.id)}" is missing a valid "email".` };
    }
    if (u.learnerType !== undefined && !VALID_LEARNER_TYPES.has(String(u.learnerType))) {
      return { valid: false, error: `User "${String(u.id)}" has invalid learnerType "${String(u.learnerType)}".` };
    }
    if (typeof u.organizationId === "string" && u.organizationId.trim() && !orgIds.has(u.organizationId.trim())) {
      return { valid: false, error: `User "${String(u.id)}" references unknown organizationId "${u.organizationId}".` };
    }
  }

  const courses = dataNode.courses as Array<Record<string, unknown>>;
  const courseCheck = checkUniqueIds(courses, "courses");
  if (!courseCheck.ok) return { valid: false, error: courseCheck.error };
  const courseById = new Map(courses.map((c) => [String(c.id).trim(), c]));
  for (const c of courses) {
    if (c.marketAvailability !== undefined && !VALID_MARKET_AVAIL.has(String(c.marketAvailability))) {
      return { valid: false, error: `Course "${String(c.id)}" has invalid marketAvailability "${String(c.marketAvailability)}".` };
    }
    if (c.visibility !== undefined && !VALID_VISIBILITIES.has(String(c.visibility))) {
      return { valid: false, error: `Course "${String(c.id)}" has invalid visibility "${String(c.visibility)}".` };
    }
    if (typeof c.organizationId === "string" && c.organizationId.trim() && !orgIds.has(c.organizationId.trim())) {
      return { valid: false, error: `Course "${String(c.id)}" references unknown organizationId "${c.organizationId}".` };
    }
  }

  // Optional dual-market arrays: allowed to be absent for legacy v2 backups,
  // strictly validated when present.
  const teamOrgById = new Map<string, string>();
  let teamsCount = 0;
  if (dataNode.teams !== undefined) {
    if (!Array.isArray(dataNode.teams)) {
      return { valid: false, error: 'Field "teams" must be an array when provided.' };
    }
    const teams = dataNode.teams as Array<Record<string, unknown>>;
    const teamCheck = checkUniqueIds(teams, "teams");
    if (!teamCheck.ok) return { valid: false, error: teamCheck.error };
    teamsCount = teams.length;
    for (const t of teams) {
      const tId = String(t.id).trim();
      const tOrg = typeof t.organizationId === "string" ? t.organizationId.trim() : "";
      if (!tOrg || !orgIds.has(tOrg)) {
        return { valid: false, error: `Team "${tId}" references unknown organizationId "${tOrg}".` };
      }
      if (typeof t.name !== "string" || !t.name.trim()) {
        return { valid: false, error: `Team "${tId}" is missing a valid "name".` };
      }
      if (t.status !== undefined && !VALID_TEAM_STATUSES.has(String(t.status))) {
        return { valid: false, error: `Team "${tId}" has invalid status "${String(t.status)}".` };
      }
      if (typeof t.leadUserId === "string" && t.leadUserId.trim() && !userIds.has(t.leadUserId.trim())) {
        return { valid: false, error: `Team "${tId}" references unknown leadUserId "${t.leadUserId}".` };
      }
      if (t.createdAt !== undefined && !isValidIsoDateStr(t.createdAt)) {
        return { valid: false, error: `Team "${tId}" has invalid createdAt date "${String(t.createdAt)}".` };
      }
      teamOrgById.set(tId, tOrg);
    }
  }

  const membershipIds = new Set<string>();
  let membershipsCount = 0;
  if (dataNode.organizationMemberships !== undefined) {
    if (!Array.isArray(dataNode.organizationMemberships)) {
      return { valid: false, error: 'Field "organizationMemberships" must be an array when provided.' };
    }
    const memberships = dataNode.organizationMemberships as Array<Record<string, unknown>>;
    const memCheck = checkUniqueIds(memberships, "organizationMemberships");
    if (!memCheck.ok) return { valid: false, error: memCheck.error };
    membershipsCount = memberships.length;
    const activeKeys = new Set<string>();
    for (const m of memberships) {
      const mId = String(m.id).trim();
      const uId = typeof m.userId === "string" ? m.userId.trim() : "";
      const oId = typeof m.organizationId === "string" ? m.organizationId.trim() : "";
      if (!uId || !userIds.has(uId)) {
        return { valid: false, error: `Membership "${mId}" references unknown userId "${uId}".` };
      }
      if (!oId || !orgIds.has(oId)) {
        return { valid: false, error: `Membership "${mId}" references unknown organizationId "${oId}".` };
      }
      const status = m.status !== undefined ? String(m.status) : "active";
      if (!VALID_MEMBERSHIP_STATUSES.has(status)) {
        return { valid: false, error: `Membership "${mId}" has invalid status "${status}".` };
      }
      if (status === "active") {
        const key = `${uId}::${oId}`;
        if (activeKeys.has(key)) {
          return { valid: false, error: `Duplicate active membership for user "${uId}" in organization "${oId}".` };
        }
        activeKeys.add(key);
      }
      if (typeof m.teamId === "string" && m.teamId.trim()) {
        const teamId = m.teamId.trim();
        if (dataNode.teams !== undefined) {
          const teamOrg = teamOrgById.get(teamId);
          if (!teamOrg) {
            return { valid: false, error: `Membership "${mId}" references unknown teamId "${teamId}".` };
          }
          if (teamOrg !== oId) {
            return { valid: false, error: `Membership "${mId}" references team "${teamId}" belonging to a different organization.` };
          }
        }
      }
      if (m.joinedAt !== undefined && !isValidIsoDateStr(m.joinedAt)) {
        return { valid: false, error: `Membership "${mId}" has invalid joinedAt date "${String(m.joinedAt)}".` };
      }
      if (m.leftAt !== undefined && !isValidIsoDateStr(m.leftAt)) {
        return { valid: false, error: `Membership "${mId}" has invalid leftAt date "${String(m.leftAt)}".` };
      }
      if (
        typeof m.joinedAt === "string" &&
        typeof m.leftAt === "string" &&
        isValidIsoDateStr(m.joinedAt) &&
        isValidIsoDateStr(m.leftAt) &&
        m.leftAt.slice(0, 10) < m.joinedAt.slice(0, 10)
      ) {
        return { valid: false, error: `Membership "${mId}" has leftAt earlier than joinedAt.` };
      }
      membershipIds.add(mId);
    }
  }

  let assignmentsCount = 0;
  if (dataNode.courseAssignments !== undefined) {
    if (!Array.isArray(dataNode.courseAssignments)) {
      return { valid: false, error: 'Field "courseAssignments" must be an array when provided.' };
    }
    const assignments = dataNode.courseAssignments as Array<Record<string, unknown>>;
    const asgCheck = checkUniqueIds(assignments, "courseAssignments");
    if (!asgCheck.ok) return { valid: false, error: asgCheck.error };
    assignmentsCount = assignments.length;
    for (const a of assignments) {
      const aId = String(a.id).trim();
      const oId = typeof a.organizationId === "string" ? a.organizationId.trim() : "";
      const cId = typeof a.courseId === "string" ? a.courseId.trim() : "";
      if (!oId || !orgIds.has(oId)) {
        return { valid: false, error: `Course assignment "${aId}" references unknown organizationId "${oId}".` };
      }
      const course = courseById.get(cId);
      if (!cId || !course) {
        return { valid: false, error: `Course assignment "${aId}" references unknown courseId "${cId}".` };
      }
      if (course.marketAvailability === "marketplace_only") {
        return { valid: false, error: `Course assignment "${aId}" cannot assign marketplace_only course "${cId}".` };
      }
      if (a.status !== undefined && !VALID_ASSIGNMENT_STATUSES.has(String(a.status))) {
        return { valid: false, error: `Course assignment "${aId}" has invalid status "${String(a.status)}".` };
      }
      if (!Array.isArray(a.assignedToUserIds) || a.assignedToUserIds.length === 0) {
        return { valid: false, error: `Course assignment "${aId}" must include at least one assignedToUserIds entry.` };
      }
      for (const uid of a.assignedToUserIds) {
        if (typeof uid !== "string" || !userIds.has(uid.trim())) {
          return { valid: false, error: `Course assignment "${aId}" references unknown user "${String(uid)}".` };
        }
      }
      if (typeof a.teamId === "string" && a.teamId.trim() && dataNode.teams !== undefined) {
        const teamOrg = teamOrgById.get(a.teamId.trim());
        if (!teamOrg) {
          return { valid: false, error: `Course assignment "${aId}" references unknown teamId "${a.teamId}".` };
        }
        if (teamOrg !== oId) {
          return { valid: false, error: `Course assignment "${aId}" references team "${a.teamId}" from a different organization.` };
        }
      }
      if (a.dueDate !== undefined && !isValidIsoDateStr(a.dueDate)) {
        return { valid: false, error: `Course assignment "${aId}" has invalid dueDate "${String(a.dueDate)}".` };
      }
      if (a.createdAt !== undefined && !isValidIsoDateStr(a.createdAt)) {
        return { valid: false, error: `Course assignment "${aId}" has invalid createdAt "${String(a.createdAt)}".` };
      }
    }
  }

  let enrollmentsCount = 0;
  const enrollmentById = new Map<string, Record<string, unknown>>();
  if (dataNode.enrollments !== undefined) {
    if (!Array.isArray(dataNode.enrollments)) {
      return { valid: false, error: 'Field "enrollments" must be an array when provided.' };
    }
    const enrollments = dataNode.enrollments as Array<Record<string, unknown>>;
    const enrCheck = checkUniqueIds(enrollments, "enrollments");
    if (!enrCheck.ok) return { valid: false, error: enrCheck.error };
    enrollmentsCount = enrollments.length;
    for (const e of enrollments) {
      const eId = String(e.id).trim();
      enrollmentById.set(eId, e);
      const sId = typeof e.studentId === "string" ? e.studentId.trim() : "";
      const cId = typeof e.courseId === "string" ? e.courseId.trim() : "";
      if (!sId || !userIds.has(sId)) {
        return { valid: false, error: `Enrollment "${eId}" references unknown studentId "${sId}".` };
      }
      if (!cId || !courseById.has(cId)) {
        return { valid: false, error: `Enrollment "${eId}" references unknown courseId "${cId}".` };
      }
      if (typeof e.organizationId === "string" && e.organizationId.trim() && !orgIds.has(e.organizationId.trim())) {
        return { valid: false, error: `Enrollment "${eId}" references unknown organizationId "${e.organizationId}".` };
      }
      if (e.source !== undefined && !VALID_ENROLLMENT_SOURCES.has(String(e.source))) {
        return { valid: false, error: `Enrollment "${eId}" has invalid source "${String(e.source)}".` };
      }
      if (e.accessStatus !== undefined && !VALID_ACCESS_STATUSES.has(String(e.accessStatus))) {
        return { valid: false, error: `Enrollment "${eId}" has invalid accessStatus "${String(e.accessStatus)}".` };
      }
      if (e.status !== undefined && !VALID_ENROLLMENT_STATUSES.has(String(e.status))) {
        return { valid: false, error: `Enrollment "${eId}" has invalid status "${String(e.status)}".` };
      }
      if (e.accessExpiresAt !== undefined && !isValidIsoDateStr(e.accessExpiresAt)) {
        return { valid: false, error: `Enrollment "${eId}" has invalid accessExpiresAt date "${String(e.accessExpiresAt)}".` };
      }
      if (e.enrolledAt !== undefined && !isValidIsoDateStr(e.enrolledAt)) {
        return { valid: false, error: `Enrollment "${eId}" has invalid enrolledAt date "${String(e.enrolledAt)}".` };
      }
      if (
        typeof e.membershipId === "string" &&
        e.membershipId.trim() &&
        dataNode.organizationMemberships !== undefined &&
        !membershipIds.has(e.membershipId.trim())
      ) {
        return { valid: false, error: `Enrollment "${eId}" references unknown membershipId "${e.membershipId}".` };
      }
    }
  }

  const certificates = dataNode.certificates as Array<Record<string, unknown>>;
  const certCheck = checkUniqueIds(certificates, "certificates");
  if (!certCheck.ok) return { valid: false, error: certCheck.error };
  for (const cert of certificates) {
    const certId = String(cert.id).trim();
    if (typeof cert.certificateCode !== "string" || !cert.certificateCode.trim()) {
      return { valid: false, error: `Certificate "${certId}" is missing a valid "certificateCode".` };
    }
    if (typeof cert.studentName !== "string" || !cert.studentName.trim()) {
      return { valid: false, error: `Certificate "${certId}" is missing a valid "studentName".` };
    }
    if (typeof cert.courseTitle !== "string" || !cert.courseTitle.trim()) {
      return { valid: false, error: `Certificate "${certId}" is missing a valid "courseTitle".` };
    }
    if (!VALID_CERTIFICATE_STATUSES.has(String(cert.status))) {
      return { valid: false, error: `Certificate "${certId}" has invalid status "${String(cert.status)}".` };
    }
    const certStudentId =
      typeof cert.studentId === "string" && cert.studentId.trim()
        ? cert.studentId.trim()
        : undefined;
    if (certStudentId && !userIds.has(certStudentId)) {
      return { valid: false, error: `Certificate "${certId}" references unknown studentId "${certStudentId}".` };
    }
    const certCourseId =
      typeof cert.courseId === "string" && cert.courseId.trim()
        ? cert.courseId.trim()
        : undefined;
    if (certCourseId && !courseById.has(certCourseId)) {
      return { valid: false, error: `Certificate "${certId}" references unknown courseId "${certCourseId}".` };
    }
    if (
      typeof cert.organizationId === "string" &&
      cert.organizationId.trim() &&
      !orgIds.has(cert.organizationId.trim())
    ) {
      return { valid: false, error: `Certificate "${certId}" references unknown organizationId "${cert.organizationId}".` };
    }
    if (cert.completionRoute !== undefined && !VALID_ENROLLMENT_SOURCES.has(String(cert.completionRoute))) {
      return { valid: false, error: `Certificate "${certId}" has invalid completionRoute "${String(cert.completionRoute)}".` };
    }
    if (cert.issuedAt !== undefined && !isValidIsoDateStr(cert.issuedAt)) {
      return { valid: false, error: `Certificate "${certId}" has invalid issuedAt date "${String(cert.issuedAt)}".` };
    }
    if (
      typeof cert.enrollmentId === "string" &&
      cert.enrollmentId.trim() &&
      dataNode.enrollments !== undefined
    ) {
      const enrId = cert.enrollmentId.trim();
      const linkedEnr = enrollmentById.get(enrId);
      if (!linkedEnr) {
        return { valid: false, error: `Certificate "${certId}" references unknown enrollmentId "${enrId}".` };
      }
      if (certStudentId && String(linkedEnr.studentId).trim() !== certStudentId) {
        return { valid: false, error: `Certificate "${certId}" enrollmentId "${enrId}" does not match studentId "${certStudentId}".` };
      }
      if (certCourseId && String(linkedEnr.courseId).trim() !== certCourseId) {
        return { valid: false, error: `Certificate "${certId}" enrollmentId "${enrId}" does not match courseId "${certCourseId}".` };
      }
    }
  }

  return {
    valid: true,
    preview: {
      organizations: orgs.length,
      users: users.length,
      courses: courses.length,
      teams: teamsCount,
      memberships: membershipsCount,
      enrollments: enrollmentsCount,
      assignments: assignmentsCount,
      tickets: (dataNode.tickets as unknown[]).length,
      subscriptions: (dataNode.subscriptions as unknown[]).length,
      certificates: certificates.length,
      auditLogs: (dataNode.auditLogs as unknown[]).length,
      exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : undefined,
    },
    payload: dataNode as unknown as SaStoreDataPayload,
  };
}
