export type SaRecordSource = "live_api" | "recorded_session" | "demo";

export type SaOrganizationStatus =
  | "active"
  | "inactive"
  | "pending"
  | "rejected";

export interface SaOrganization {
  id: string;
  code: string;
  name: string;
  logoInitials: string;
  logoColor: string;
  description: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  registrationDate: string;
  status: SaOrganizationStatus;
  assignedAdmins: string[];
  planId: string;
  planName: string;
  subscriptionStatus: "active" | "expiring" | "expired" | "trial";
  renewalDate: string;
  source: SaRecordSource;
}

export type SaUserRole =
  | "super_admin"
  | "org_admin"
  | "instructor"
  | "student";

export type SaUserStatus = "active" | "inactive" | "suspended";

export type SaLearnerType = "individual" | "organization" | "both";

export type SaMembershipStatus = "active" | "left";

export type SaMarketAvailability =
  | "marketplace_only"
  | "organization_only"
  | "both";

export type SaCourseVisibility = "public" | "restricted" | "hidden";

export type SaEnrollmentSource =
  | "individual_marketplace"
  | "organization_assigned";

export type SaAccessStatus = "active" | "expired" | "revoked";

export type SaAssignmentStatus =
  | "assigned"
  | "in_progress"
  | "completed"
  | "cancelled";

export type SaInstructorVerificationStatus = "verified" | "pending" | "rejected";

export interface SaUser {
  id: string;
  userCode: string;
  fullName: string;
  email: string;
  role: SaUserRole;
  roleLabel: string;
  organizationId?: string;
  organizationName: string;
  learnerType?: SaLearnerType;
  status: SaUserStatus;
  verificationStatus?: SaInstructorVerificationStatus;
  registrationDate: string;
  lastActive: string;
  phone?: string;
  notes?: string;
  issuesCount: number;
  source: SaRecordSource;
}

export interface SaOrganizationTeam {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  leadUserId?: string;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt?: string;
}

export interface SaOrganizationMembership {
  id: string;
  userId: string;
  organizationId: string;
  role: SaUserRole;
  teamId?: string;
  teamName?: string;
  status: SaMembershipStatus;
  joinedAt: string;
  leftAt?: string;
}

export type SaPermissionCategory =
  | "dashboard"
  | "organizations"
  | "users"
  | "roles"
  | "courses"
  | "academic"
  | "subscriptions"
  | "analytics"
  | "support"
  | "announcements"
  | "certificates"
  | "auditLogs"
  | "security"
  | "data"
  | "settings";

export interface SaPermissionActionSet {
  view: boolean;
  create: boolean;
  edit: boolean;
  approve: boolean;
  export: boolean;
}

export interface SaRoleDefinition {
  id: string;
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  isProtected?: boolean;
  assignedUsersCount: number;
  permissions: Record<SaPermissionCategory, SaPermissionActionSet>;
  updatedAt: string;
}

export type SaCourseStatus =
  | "published"
  | "draft"
  | "pending_approval"
  | "under_review"
  | "rejected"
  | "reported"
  | "archived";

export interface SaCourseReviewEntry {
  id: string;
  reviewer: string;
  decision: SaCourseStatus;
  notes: string;
  timestamp: string;
}

export interface SaCourseRecord {
  id: string;
  courseCode: string;
  title: string;
  organizationId?: string;
  organizationName: string;
  marketAvailability?: SaMarketAvailability;
  visibility?: SaCourseVisibility;
  instructorId?: string;
  instructorName: string;
  instructorEmail: string;
  description: string;
  category: string;
  level: string;
  status: SaCourseStatus;
  publicationStatus: "published" | "unpublished" | "pending";
  enrollmentCount: number;
  completionRate: number;
  price: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  reportedReason?: string;
  reviewNotes?: string;
  rejectionReason?: string;
  reviewHistory: SaCourseReviewEntry[];
  source: SaRecordSource;
}

export interface SaEnrollmentRecord {
  id: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  organizationId?: string;
  source: SaEnrollmentSource;
  accessStatus: SaAccessStatus;
  accessExpiresAt?: string;
  revokedReason?: string;
  membershipId?: string;
  enrolledAt: string;
  progressPct: number;
  status: "active" | "completed" | "dropped";
}

export interface SaOrganizationCourseAssignment {
  id: string;
  organizationId: string;
  courseId: string;
  assignedToUserIds: string[];
  teamId?: string;
  batchId?: string;
  assignedBy: string;
  dueDate?: string;
  status: SaAssignmentStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface SaDepartment {
  id: string;
  name: string;
  code: string;
  organizationId: string;
  organizationName: string;
  headName: string;
  courseCount: number;
  studentCount: number;
  status: "active" | "inactive";
}

export interface SaAcademicCategory {
  id: string;
  name: string;
  slug: string;
  departmentId?: string;
  departmentName: string;
  description: string;
  courseCount: number;
  status: "active" | "inactive";
}

export interface SaSubject {
  id: string;
  name: string;
  code: string;
  departmentId?: string;
  departmentName: string;
  programId?: string;
  credits: number;
  coursesLinked: number;
  status: "active" | "inactive";
}

export interface SaBatch {
  id: string;
  name: string;
  programId?: string;
  programName: string;
  academicYearId?: string;
  academicYear: string;
  sectionsCount: number;
  studentsCount: number;
  status: "active" | "upcoming" | "completed" | "inactive";
}

export interface SaSection {
  id: string;
  name: string;
  batchId?: string;
  batchName: string;
  instructorId?: string;
  instructorName: string;
  enrolled: number;
  capacity: number;
  status: "active" | "inactive";
}

export interface SaAcademicYear {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  programsCount: number;
  status: "active" | "archived" | "upcoming";
}

export interface SaLearningProgram {
  id: string;
  name: string;
  code: string;
  departmentId?: string;
  departmentName: string;
  durationMonths: number;
  coursesCount: number;
  enrolledStudents: number;
  status: "active" | "draft" | "inactive";
}

export type SaPlanTier = "Free" | "Basic" | "Premium" | "Enterprise";

export interface SaSubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  tier: SaPlanTier;
  monthlyPriceUsd: number;
  durationDays: number;
  maxUsers: number;
  maxCourses: number;
  storageGb: number;
  features: string[];
  status: "active" | "inactive";
  assignedOrgsCount: number;
}

export interface SaSubscriptionHistoryEntry {
  id: string;
  subscriptionId: string;
  organizationName: string;
  action: "assigned" | "changed" | "renewed" | "expired";
  fromPlan?: string;
  toPlan: string;
  amountUsd: number;
  performedBy: string;
  timestamp: string;
  notes: string;
}

export interface SaSubscriptionRecord {
  id: string;
  subscriptionCode: string;
  organizationId: string;
  organizationName: string;
  planId: string;
  planName: string;
  tier: SaPlanTier;
  status: "active" | "expiring" | "expired" | "trial";
  startDate: string;
  renewalDate: string;
  monthlyFeeUsd: number;
  autoRenew: boolean;
  seatsUsed: number;
  seatsLimit: number;
  isSimulated: true;
}

export type SaTicketStatus =
  | "open"
  | "in_progress"
  | "waiting_for_response"
  | "escalated"
  | "resolved"
  | "closed";

export type SaTicketPriority = "low" | "medium" | "high" | "critical";

export type SaTicketCategory =
  | "student_complaint"
  | "instructor_complaint"
  | "organization_issue"
  | "technical_issue"
  | "account_issue";

export interface SaTicketNote {
  id: string;
  author: string;
  type: "internal_note" | "response" | "status_change" | "assignment";
  message: string;
  createdAt: string;
}

export interface SaSupportTicket {
  id: string;
  ticketCode: string;
  subject: string;
  description: string;
  category: SaTicketCategory;
  priority: SaTicketPriority;
  status: SaTicketStatus;
  requesterId?: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: "student" | "instructor" | "org_admin";
  organizationId?: string;
  organizationName: string;
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  history: SaTicketNote[];
  source: SaRecordSource;
}

export type SaAnnouncementCategory =
  | "platform"
  | "maintenance"
  | "academic"
  | "subscription"
  | "security";

export type SaAnnouncementStatus =
  | "draft"
  | "scheduled"
  | "published"
  | "unpublished";

export type SaAnnouncementAudience =
  | "all"
  | "organizations"
  | "org_admins"
  | "instructors"
  | "students"
  | "individual_learners"
  | "organization_learners";

export interface SaAnnouncement {
  id: string;
  title: string;
  content: string;
  category: SaAnnouncementCategory;
  priority: "low" | "normal" | "high" | "urgent";
  audience: SaAnnouncementAudience;
  targetOrganizationId?: string;
  targetOrganization?: string;
  status: SaAnnouncementStatus;
  scheduledFor?: string;
  publishedAt?: string;
  deliveryCount: number;
  createdBy: string;
  createdAt: string;
  source: SaRecordSource;
}

export interface SaNotificationRecord {
  id: string;
  announcementId: string;
  announcementTitle: string;
  recipientUserId: string;
  recipientName: string;
  recipientEmail: string;
  recipientRole: SaUserRole;
  organizationName: string;
  deliveredAt: string;
  read: boolean;
  isSimulated: true;
}

export interface SaCertificateHistoryEntry {
  id: string;
  status: "issued" | "revoked" | "restored";
  actor: string;
  reason: string;
  timestamp: string;
}

export interface SaCertificateRecord {
  id: string;
  certificateCode: string;
  studentId?: string;
  studentName: string;
  studentEmail: string;
  organizationId?: string;
  organizationName: string;
  courseId?: string;
  courseTitle: string;
  enrollmentId?: string;
  completionRoute?: SaEnrollmentSource;
  instructorName: string;
  issuedAt: string;
  status: "issued" | "revoked";
  revokedReason?: string;
  verificationHash: string;
  history: SaCertificateHistoryEntry[];
  source: SaRecordSource;
}

export interface SaAuditLogEntry {
  id: string;
  auditCode: string;
  action: string;
  module: string;
  performedBy: string;
  entityType: string;
  entityId: string;
  affectedEntity: string;
  organizationName: string;
  timestamp: string;
  status: "success" | "warning" | "failed";
  details: string;
  source: SaRecordSource;
}

export interface SaSecurityEvent {
  id: string;
  eventType:
    | "login_success"
    | "login_failed"
    | "session_active"
    | "suspicious_access"
    | "role_changed"
    | "permission_updated"
    | "account_suspended";
  userId?: string;
  actor: string;
  role: string;
  location: string;
  deviceSummary: string;
  severity: "info" | "warning" | "high";
  status: "active" | "monitored" | "resolved" | "blocked";
  reviewStatus: "pending_review" | "reviewed";
  reviewedBy?: string;
  reviewedAt?: string;
  timestamp: string;
  details: string;
  source: SaRecordSource;
}

export interface SaBackupRecord {
  id: string;
  backupCode: string;
  label: string;
  type: "full" | "incremental" | "safety_snapshot" | "config";
  sizeKb: number;
  recordsCount: number;
  status: "completed" | "in_progress" | "failed";
  createdAt: string;
  createdBy: string;
  checksum: string;
  snapshot?: SaStoreDataPayload;
  isSimulated: true;
}

export interface SaImportRecord {
  id: string;
  fileName: string;
  entityType: string;
  recordsCount: number;
  status: "validated" | "rejected" | "completed";
  importedAt: string;
  notes: string;
}

export interface SaSystemSettings {
  general: {
    platformName: string;
    organizationBranding: string;
    platformDescription: string;
    supportEmail: string;
    contactPhone: string;
  };
  academic: {
    defaultAcademicYear: string;
    allowCourseSelfApproval: boolean;
    defaultCategoryGroup: string;
    requireCourseReview: boolean;
  };
  users: {
    allowSelfRegistration: boolean;
    requireEmailVerification: boolean;
    defaultAccountStatus: "active" | "pending";
    sessionIdleMinutes: number;
  };
  notifications: {
    inAppAnnouncementsEnabled: boolean;
    securityAlertsEnabled: boolean;
    subscriptionExpiryNoticeDays: number;
    supportEscalationAlerts: boolean;
  };
  preferences: {
    dateFormat: "YYYY-MM-DD" | "DD/MM/YYYY" | "MMM DD, YYYY";
    timezone: string;
    rowsPerPage: number;
    compactTables: boolean;
  };
}

export interface SaToast {
  id: string;
  type: "success" | "error" | "info" | "warning";
  title: string;
  message?: string;
}

export interface SaAdminPreferences {
  displayName: string;
  email: string;
  title: string;
  department: string;
  phone: string;
  timezone: string;
}

export type SaTransactionChannel =
  | "individual_course"
  | "individual_subscription"
  | "org_subscription";

export type SaTransactionStatus =
  | "completed"
  | "pending"
  | "failed"
  | "refunded";

export interface SaFinancialTransaction {
  id: string;
  referenceCode: string;
  channel: SaTransactionChannel;
  status: SaTransactionStatus;
  payerName: string;
  payerEmail: string;
  userId?: string;
  organizationId?: string;
  organizationName?: string;
  courseId?: string;
  courseTitle?: string;
  instructorId?: string;
  instructorName?: string;
  planName?: string;
  description: string;
  grossAmountUsd: number;
  platformCommissionPct: number;
  platformCommissionUsd: number;
  instructorEarningUsd: number;
  currency: "INR" | "USD";
  paymentMethod: "card" | "upi" | "bank_transfer" | "invoice";
  occurredAt: string; // YYYY-MM-DD
  isSimulated: true;
  source: SaRecordSource;
}

export type SaRefundStatus = "pending" | "approved" | "rejected" | "processed";

export interface SaRefundRequest {
  id: string;
  refundCode: string;
  transactionId: string;
  transactionRef: string;
  channel: SaTransactionChannel;
  learnerName: string;
  learnerEmail: string;
  courseTitle?: string;
  organizationName?: string;
  amountUsd: number;
  reason: string;
  status: SaRefundStatus;
  requestedAt: string; // YYYY-MM-DD
  resolvedAt?: string;
  isSimulated: true;
  source: SaRecordSource;
}

export type SaPayoutStatus = "pending" | "processing" | "paid" | "on_hold";

export interface SaInstructorPayout {
  id: string;
  payoutCode: string;
  instructorId: string;
  instructorName: string;
  instructorEmail: string;
  periodLabel: string;
  transactionIds?: string[];
  coursesSold: number;
  grossSalesUsd: number;
  platformFeeUsd: number;
  netPayoutUsd: number;
  status: SaPayoutStatus;
  scheduledDate: string; // YYYY-MM-DD
  paidAt?: string;
  method: "bank_transfer" | "wire" | "paypal";
  isSimulated: true;
  source: SaRecordSource;
}

export type SaDateRangeKey = "7d" | "30d" | "90d" | "12m" | "all";

export interface SaAdminAlertItem {
  id: string;
  label: string;
  detail: string;
  count: number;
  to: string;
  tone: "warning" | "danger" | "info" | "violet";
  category: "courses" | "organizations" | "financial" | "users" | "subscriptions" | "support" | "security" | "announcements";
  queueType?: "refunds" | "payouts" | "failed_payments" | "pending_payments";
}

export interface SaStoreDataPayload {
  organizations: SaOrganization[];
  users: SaUser[];
  teams: SaOrganizationTeam[];
  organizationMemberships: SaOrganizationMembership[];
  roles: SaRoleDefinition[];
  courses: SaCourseRecord[];
  enrollments: SaEnrollmentRecord[];
  courseAssignments: SaOrganizationCourseAssignment[];
  departments: SaDepartment[];
  categories: SaAcademicCategory[];
  subjects: SaSubject[];
  batches: SaBatch[];
  sections: SaSection[];
  academicYears: SaAcademicYear[];
  programs: SaLearningProgram[];
  plans: SaSubscriptionPlan[];
  subscriptions: SaSubscriptionRecord[];
  subscriptionHistory: SaSubscriptionHistoryEntry[];
  transactions?: SaFinancialTransaction[];
  refundRequests?: SaRefundRequest[];
  instructorPayouts?: SaInstructorPayout[];
  tickets: SaSupportTicket[];
  announcements: SaAnnouncement[];
  notifications: SaNotificationRecord[];
  certificates: SaCertificateRecord[];
  auditLogs: SaAuditLogEntry[];
  securityEvents: SaSecurityEvent[];
  imports: SaImportRecord[];
  settings: SaSystemSettings;
  adminPreferences: SaAdminPreferences;
}

export interface SaStoreState extends SaStoreDataPayload {
  version: number;
  activePrototypeRoleId: string;
  transactions?: SaFinancialTransaction[];
  refundRequests?: SaRefundRequest[];
  instructorPayouts?: SaInstructorPayout[];
  backups: SaBackupRecord[];
}
