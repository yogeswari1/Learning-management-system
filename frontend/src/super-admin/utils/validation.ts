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

  // Validate basic relational integrity
  const orgIds = new Set(
    (dataNode.organizations as Array<Record<string, unknown>>).map((o) => String(o.id ?? ""))
  );
  if (orgIds.has("") || orgIds.size === 0) {
    return { valid: false, error: "Backup must include at least one valid organization with an ID." };
  }
  if (!dataNode.settings || typeof dataNode.settings !== "object") {
    return { valid: false, error: 'Missing required object field: "settings".' };
  }

  const users = dataNode.users as Array<Record<string, unknown>>;
  const invalidUser = users.find((u) => !u.id || !u.email);
  if (invalidUser) {
    return { valid: false, error: "One or more user records are missing required 'id' or 'email'." };
  }

  return {
    valid: true,
    preview: {
      organizations: (dataNode.organizations as unknown[]).length,
      users: users.length,
      courses: (dataNode.courses as unknown[]).length,
      tickets: (dataNode.tickets as unknown[]).length,
      subscriptions: (dataNode.subscriptions as unknown[]).length,
      certificates: (dataNode.certificates as unknown[]).length,
      auditLogs: (dataNode.auditLogs as unknown[]).length,
      exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : undefined,
    },
    payload: dataNode as unknown as SaStoreDataPayload,
  };
}
