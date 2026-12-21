import { useSyncExternalStore } from "react";

import {
  DEMO_PUBLIC_COURSES,
  PUBLIC_MARKETPLACE_CATEGORIES,
  type CourseLevel,
  type DemoPublicCourse,
} from "@/data/demoPublicCourses";
import {
  INITIAL_LEARNER_ASSESSMENTS,
  INITIAL_LEARNER_CERTIFICATES,
  INITIAL_LEARNER_ENROLLMENTS,
  INITIAL_LEARNER_NOTIFICATIONS,
  INITIAL_LEARNER_PREFERENCES,
  INITIAL_WISHLIST_IDS,
  buildModulesForCourse,
  type LearnerDemoAssessment,
  type LearnerDemoModule,
  type LearnerDemoNotification,
  type LearnerProfilePreferences,
} from "@/data/learnerDemoData";
import {
  SAMPLE_CATEGORIES,
  SAMPLE_COURSES,
  SAMPLE_MODULES,
} from "@/data/sampleData/catalog";
import { SAMPLE_ENROLLMENTS, SAMPLE_LEARNERS } from "@/data/sampleData/learners";
import {
  SAMPLE_CERTIFICATES,
  type SampleCertificateRecord,
  type SampleCertificateStatus,
} from "@/data/sampleData/operations";
import { COURSE_SAMPLE_THUMBNAILS } from "@/data/sampleData/thumbnails";
import {
  cloneDemoInstructorData,
  createInitialDemoInstructorData,
  normalizeDemoInstructorData,
  type DemoInstructorPortalData,
} from "@/data/demoInstructorData";
import {
  slugifyCategoryName,
  type CategoryMutationPayload,
  type CategoryRecord,
} from "@/lib/categories-api";
import type {
  CourseMutationPayload,
  CourseRecord,
  CourseStatus,
} from "@/lib/courses-api";
import type {
  EnrollmentRecord,
  EnrollmentStatus,
} from "@/lib/enrollments-api";
import type {
  CreateLearnerPayload,
  LearnerRecord,
  LearnerStatus,
} from "@/lib/learners-api";
import type {
  CourseModuleRecord,
  ModuleMutationPayload,
} from "@/lib/modules-api";

const STORAGE_KEY = "hrx_lms_demo_platform_v1";
const SNAPSHOT_VERSION = 2;
export const DEMO_LEARNER_ID = "sample-lrn-demo";
export const DEMO_LEARNER_EMAIL = "demo.learner@hrxlms.com";
export const DEMO_LEARNER_DEFAULT_NAME = "HRX Demo Learner";

export type DemoAssignmentStatus = "published" | "draft" | "closed";
export type DemoSubmissionStatus = "pending_review" | "graded";

export interface DemoAssignment {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  description: string;
  instructions: string;
  dueDate: string;
  maxMarks: number;
  status: DemoAssignmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DemoAssignmentSubmission {
  id: string;
  assignmentId: string;
  learnerEmail: string;
  learnerName: string;
  submissionText: string;
  attachmentName: string;
  submittedAt: string;
  status: DemoSubmissionStatus;
  marks: number | null;
  feedback: string;
  gradedAt: string | null;
}

export interface DemoQuestionBankItem {
  id: string;
  prompt: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  options: string[];
  correctIndex: number;
}

export interface DemoQuestionBank {
  id: string;
  name: string;
  courseId: string;
  courseTitle: string;
  category: string;
  status: "active" | "draft";
  updatedAt: string;
  questions: DemoQuestionBankItem[];
}

export interface DemoAuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  portal: "Super Admin" | "Learner";
  action: string;
  resource: string;
  details: string;
}

export interface DemoAttendanceEntry {
  id: string;
  date: string;
  courseTitle: string;
  activityType:
    | "Lesson Completed"
    | "Quiz Attempt"
    | "Assignment Submitted"
    | "Study Session";
  durationMinutes: number;
  status: "Present";
}

export interface DemoUnifiedCourse extends CourseRecord {
  level?: CourseLevel;
  duration_label?: string;
  published_label?: string;
  is_new?: boolean;
  is_top_rated?: boolean;
  demo_engagement?: string;
  is_demo: true;
}

export interface DemoUnifiedCertificate extends SampleCertificateRecord {
  course_id?: string | null;
  category?: string;
  score_pct?: number | null;
}

export interface DemoPlatformSnapshot {
  courses: DemoUnifiedCourse[];
  categories: CategoryRecord[];
  modules: CourseModuleRecord[];
  learners: LearnerRecord[];
  enrollments: EnrollmentRecord[];
  learnerEnrollmentModules: Record<string, LearnerDemoModule[]>;
  learnerEnrollmentAccessed: Record<string, string>;
  certificates: DemoUnifiedCertificate[];
  learnerWishlistIds: string[];
  learnerCartIds: string[];
  learnerAssessments: LearnerDemoAssessment[];
  learnerNotifications: LearnerDemoNotification[];
  learnerPreferences: LearnerProfilePreferences & { fullName?: string };
  assignments: DemoAssignment[];
  submissions: DemoAssignmentSubmission[];
  questionBanks: DemoQuestionBank[];
  auditLogs: DemoAuditLogEntry[];
  attendanceLogs: DemoAttendanceEntry[];
  instructorDemo: DemoInstructorPortalData;
}

function nowStamp(): string {
  return new Date().toISOString().slice(0, 16).replace("T", " ");
}

function nowIso(): string {
  return new Date().toISOString();
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseMinutesLabel(label: string): number {
  const match = /\d+/.exec(label);
  const mins = match ? Number.parseInt(match[0], 10) : 30;
  return Number.isFinite(mins) && mins > 0 ? mins * 60 : 1800;
}

function toUnifiedCourse(
  course: CourseRecord | DemoPublicCourse,
  extras?: Partial<DemoUnifiedCourse>
): DemoUnifiedCourse {
  const demo = course as Partial<DemoPublicCourse>;
    return {
    ...course,
    currency: "INR",
    level: demo.level ?? extras?.level ?? "Intermediate",
    duration_label:
      demo.duration_label ??
      extras?.duration_label ??
      (course.duration_minutes
        ? `${Math.round(course.duration_minutes / 60)}h`
        : "Self-paced"),
    published_label:
      demo.published_label ?? extras?.published_label ?? "Demo Catalog",
    is_new: demo.is_new ?? extras?.is_new ?? false,
    is_top_rated: demo.is_top_rated ?? extras?.is_top_rated ?? false,
    demo_engagement: demo.demo_engagement ?? extras?.demo_engagement,
    is_demo: true,
  };
}

function buildInitialCourses(): DemoUnifiedCourse[] {
  const merged = new Map<string, DemoUnifiedCourse>();

  for (const c of SAMPLE_COURSES) {
    merged.set(
      c.id,
      toUnifiedCourse(c, {
        level: c.id === "sample-crs-aws" || c.id === "sample-crs-devops" ? "Advanced" : "Intermediate",
        duration_label: "14h 30m",
        published_label:
          c.status === "published" ? "Catalog Core" : c.status === "draft" ? "Draft Track" : "Archived",
        is_new: false,
        is_top_rated: c.status === "published",
      })
    );
  }

  for (const dc of DEMO_PUBLIC_COURSES) {
    if (!merged.has(dc.id)) {
      merged.set(dc.id, toUnifiedCourse(dc));
    }
  }

  return Array.from(merged.values());
}

function buildInitialCategories(courses: DemoUnifiedCourse[]): CategoryRecord[] {
  const merged = new Map<string, CategoryRecord>();

  for (const cat of SAMPLE_CATEGORIES) {
    merged.set(cat.name.trim().toLowerCase(), { ...cat });
  }

  for (const name of PUBLIC_MARKETPLACE_CATEGORIES) {
    const key = name.trim().toLowerCase();
    if (!merged.has(key)) {
      const slug = slugifyCategoryName(name);
      merged.set(key, {
        id: `demo-cat-${slug}`,
        name,
        slug,
        description: `Curated enterprise courses and assessments in ${name}.`,
        course_count: 0,
        status: "active",
        created_at: "2026-10-15T10:00:00Z",
        updated_at: "2026-12-12T10:00:00Z",
      });
    }
  }

  return syncCategoryCounts(Array.from(merged.values()), courses);
}

function syncCategoryCounts(
  categories: CategoryRecord[],
  courses: DemoUnifiedCourse[]
): CategoryRecord[] {
  return categories.map((cat) => {
    const catLower = cat.name.trim().toLowerCase();
    const count = courses.filter(
      (c) =>
        (c.category_id && c.category_id === cat.id) ||
        c.category.trim().toLowerCase() === catLower
    ).length;
    return { ...cat, course_count: count };
  });
}

function buildInitialModules(courses: DemoUnifiedCourse[]): CourseModuleRecord[] {
  const merged = new Map<string, CourseModuleRecord>();
  for (const mod of SAMPLE_MODULES) {
    merged.set(mod.id, { ...mod, media_items: [...mod.media_items] });
  }

  const courseById = new Map(courses.map((c) => [c.id, c]));

  for (const enr of INITIAL_LEARNER_ENROLLMENTS) {
    const course = courseById.get(enr.courseId);
    if (!course) continue;
    enr.modules.forEach((mod, idx) => {
      const id = `demo-mod-${mod.id}`;
      if (!merged.has(id)) {
        merged.set(id, {
          id,
          course_id: course.id,
          course_title: course.title,
          title: mod.title,
          description: `Structured lesson module ${idx + 1} for ${course.title}.`,
          order_index: idx + 1,
          status: "published",
          media_items: [
            {
              id: `demo-media-${mod.id}`,
              title: `${mod.title} â€” Lesson Video`,
              media_type: "video",
              url: `https://media.hrx-lms.example/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(mod.id)}.mp4`,
              duration_seconds: parseMinutesLabel(mod.durationLabel),
              file_size_bytes: 95_000_000 + idx * 14_000_000,
            },
          ],
          created_at: enr.enrolledAt,
          updated_at: enr.enrolledAt,
        });
      }
    });
  }

  return Array.from(merged.values());
}

function buildInitialEnrollmentsAndLearnerModules(
  courses: DemoUnifiedCourse[]
): {
  enrollments: EnrollmentRecord[];
  learnerEnrollmentModules: Record<string, LearnerDemoModule[]>;
  learnerEnrollmentAccessed: Record<string, string>;
} {
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const enrollments: EnrollmentRecord[] = SAMPLE_ENROLLMENTS.map((e) => ({ ...e }));
  const learnerEnrollmentModules: Record<string, LearnerDemoModule[]> = {};
  const learnerEnrollmentAccessed: Record<string, string> = {};

  for (const item of INITIAL_LEARNER_ENROLLMENTS) {
    const course = courseById.get(item.courseId);
    const total = item.modules.length;
    const completedCount = item.modules.filter((m) => m.completed).length;
    const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    const status: EnrollmentStatus = pct === 100 ? "completed" : "active";
    const enrId = `demo-enr-${item.courseId}`;

    enrollments.unshift({
      id: enrId,
      learner_id: DEMO_LEARNER_ID,
      learner_name: DEMO_LEARNER_DEFAULT_NAME,
      learner_email: DEMO_LEARNER_EMAIL,
      learner_status: "active",
      course_id: item.courseId,
      course_title: course?.title ?? item.courseId,
      course_category: course?.category ?? "General",
      course_status: course?.status ?? "published",
      enrolled_at: `${item.enrolledAt}T09:00:00Z`,
      progress_percent: pct,
      status,
      completed_at: status === "completed" ? `${item.enrolledAt}T18:00:00Z` : null,
      cancelled_at: null,
      cancellation_reason: null,
      updated_at: `${item.enrolledAt}T12:00:00Z`,
    });

    learnerEnrollmentModules[item.courseId] = item.modules.map((m) => ({ ...m }));
    learnerEnrollmentAccessed[item.courseId] = item.lastAccessedLabel;
  }

  return { enrollments, learnerEnrollmentModules, learnerEnrollmentAccessed };
}

function syncLearnersWithEnrollments(
  learners: LearnerRecord[],
  enrollments: EnrollmentRecord[]
): LearnerRecord[] {
  return learners.map((learner) => {
    const matching = enrollments.filter(
      (e) =>
        e.learner_id === learner.id ||
        e.learner_email.toLowerCase() === learner.email.toLowerCase()
    );
    return {
      ...learner,
      enrollments_count: matching.length,
      enrollments: matching.map((e) => ({
        id: e.id,
        course_id: e.course_id,
        course_title: e.course_title,
        status: e.status,
        progress_percent: e.progress_percent,
        enrolled_at: e.enrolled_at,
        completed_at: e.completed_at,
      })),
    };
  });
}

function buildInitialLearners(enrollments: EnrollmentRecord[]): LearnerRecord[] {
  const base: LearnerRecord[] = SAMPLE_LEARNERS.map((l) => ({
    ...l,
    enrollments: l.enrollments ? [...l.enrollments] : null,
  }));
  base.push({
    id: DEMO_LEARNER_ID,
    full_name: DEMO_LEARNER_DEFAULT_NAME,
    email: DEMO_LEARNER_EMAIL,
    phone: "+1-555-0199",
    organization: "HRX Demo Workspace",
    department: "Full Stack & Cloud",
    status: "active",
    registered_at: "2026-10-15T09:00:00Z",
    last_login_at: "2026-12-16T14:20:00Z",
    enrollments_count: 0,
    enrollments: [],
  });
  return syncLearnersWithEnrollments(base, enrollments);
}

function buildInitialCertificates(): DemoUnifiedCertificate[] {
  const adminCerts: DemoUnifiedCertificate[] = SAMPLE_CERTIFICATES.map((c) => ({
    ...c,
    course_id: null,
    category: undefined,
    score_pct: null,
  }));

  const learnerCerts: DemoUnifiedCertificate[] = INITIAL_LEARNER_CERTIFICATES.map(
    (lc) => ({
      id: lc.id,
      certificate_code: lc.certificateCode,
      learner_name: DEMO_LEARNER_DEFAULT_NAME,
      learner_email: DEMO_LEARNER_EMAIL,
      course_id: lc.courseId,
      course_title: lc.courseTitle,
      category: lc.category,
      issued_at: `${lc.issuedAt}T12:00:00Z`,
      expires_at: "2028-11-28T12:00:00Z",
      score_pct: lc.scorePct,
      status: "issued",
    })
  );

  return [...adminCerts, ...learnerCerts];
}

function createInitialSnapshot(): DemoPlatformSnapshot {
  const courses = buildInitialCourses();
  const categories = buildInitialCategories(courses);
  const modules = buildInitialModules(courses);
  const {
    enrollments,
    learnerEnrollmentModules,
    learnerEnrollmentAccessed,
  } = buildInitialEnrollmentsAndLearnerModules(courses);
  const learners = buildInitialLearners(enrollments);
  const certificates = buildInitialCertificates();

  return {
    courses,
    categories,
    modules,
    learners,
    enrollments,
    learnerEnrollmentModules,
    learnerEnrollmentAccessed,
    certificates,
    learnerWishlistIds: [...INITIAL_WISHLIST_IDS],
    learnerCartIds: [],
    learnerAssessments: INITIAL_LEARNER_ASSESSMENTS.map((a) => ({
      ...a,
      questions: [...a.questions],
      attempts: [...a.attempts],
    })),
    learnerNotifications: INITIAL_LEARNER_NOTIFICATIONS.map((n) => ({ ...n })),
    learnerPreferences: {
      ...INITIAL_LEARNER_PREFERENCES,
      fullName: DEMO_LEARNER_DEFAULT_NAME,
    },
    assignments: [
      {
        id: "asg-react-state-lab",
        title: "Build a Typed Filterable Catalog Component",
        courseId: "demo-crs-react-architecture",
        courseTitle: "React.js Frontend Development",
        description:
          "Design an accessible filter bar and memoized course grid using TypeScript generics and React hooks.",
        instructions:
          "Include keyboard-accessible controls, clean empty state handling, and a brief architecture note.",
        dueDate: "2026-12-28",
        maxMarks: 100,
        status: "published",
        createdAt: "2026-11-18",
        updatedAt: "2026-12-04",
      },
      {
        id: "asg-django-permissions",
        title: "Role-Scoped DRF Permission Architecture",
        courseId: "demo-crs-fullstack-django-react",
        courseTitle: "Full Stack Development with React and Django",
        description:
          "Implement separate DRF BasePermission classes ensuring strict Super Admin vs Learner endpoint boundaries.",
        instructions:
          "Submit your permission class snippet, test cases, and threat-model summary.",
        dueDate: "2026-12-30",
        maxMarks: 100,
        status: "published",
        createdAt: "2026-11-26",
        updatedAt: "2026-12-08",
      },
      {
        id: "asg-python-pytest-suite",
        title: "Pytest Fixture & CLI Automation Suite",
        courseId: "demo-crs-python-masterclass",
        courseTitle: "Python Programming for Beginners",
        description:
          "Write a deterministic pytest suite validating CSV/JSON parsing and CLI validation errors.",
        instructions:
          "Upload your test report summary and parametrized fixture approach.",
        dueDate: "2026-11-30",
        maxMarks: 100,
        status: "published",
        createdAt: "2026-10-22",
        updatedAt: "2026-11-27",
      },
      {
        id: "asg-aws-vpc-blueprint",
        title: "Multi-AZ VPC & IAM Least-Privilege Blueprint",
        courseId: "demo-crs-aws-architect",
        courseTitle: "AWS Solutions & Serverless Architecture",
        description:
          "Draft a private-subnet database topology paired with scoped ECS Task IAM roles.",
        instructions:
          "Explain subnet CIDR routing and secrets rotation boundaries.",
        dueDate: "2027-01-08",
        maxMarks: 100,
        status: "draft",
        createdAt: "2026-12-10",
        updatedAt: "2026-12-12",
      },
    ],
    submissions: [
      {
        id: "sub-py-1",
        assignmentId: "asg-python-pytest-suite",
        learnerEmail: DEMO_LEARNER_EMAIL,
        learnerName: DEMO_LEARNER_DEFAULT_NAME,
        submissionText:
          "Implemented parametrized pytest fixtures using tmp_path and custom dataclasses; achieved 100% pass rate across 14 edge cases.",
        attachmentName: "pytest_cli_report.pdf",
        submittedAt: "2026-11-27 14:20",
        status: "graded",
        marks: 94,
        feedback:
          "Clean fixture isolation and strong negative-path coverage. Great attention to validation messages.",
        gradedAt: "2026-11-28 09:15",
      },
      {
        id: "sub-react-peer-1",
        assignmentId: "asg-react-state-lab",
        learnerEmail: "aarav.sharma@hrx-demo.test",
        learnerName: "Aarav Sharma",
        submissionText:
          "Created a reusable FilterToolbar + React.memo card list with URL query sync and zero cascading useEffect state updates.",
        attachmentName: "filter_catalog_architecture.md",
        submittedAt: "2026-12-15 17:45",
        status: "pending_review",
        marks: null,
        feedback: "",
        gradedAt: null,
      },
    ],
    questionBanks: [
      {
        id: "qb-python-core",
        name: "Python 3.12 Core & Testing Bank",
        courseId: "demo-crs-python-masterclass",
        courseTitle: "Python Programming for Beginners",
        category: "Python Programming",
        status: "active",
        updatedAt: "2026-12-10",
        questions: [
          {
            id: "qb-py-1",
            prompt: "What does `@dataclass(frozen=True)` guarantee for instances?",
            difficulty: "Beginner",
            options: [
              "Automatic database migration",
              "Immutable attributes after initialization",
              "Asynchronous execution",
              "Dynamic SQL indexing",
            ],
            correctIndex: 1,
          },
          {
            id: "qb-py-2",
            prompt:
              "Which pytest feature runs one test function across multiple input tuples cleanly?",
            difficulty: "Intermediate",
            options: [
              "@pytest.mark.parametrize",
              "unittest.skip",
              "sys.exit(0)",
              "os.fork()",
            ],
            correctIndex: 0,
          },
        ],
      },
      {
        id: "qb-react-ts",
        name: "React 19 & TypeScript Patterns Bank",
        courseId: "demo-crs-react-architecture",
        courseTitle: "React.js Frontend Development",
        category: "React.js",
        status: "active",
        updatedAt: "2026-12-14",
        questions: [
          {
            id: "qb-re-1",
            prompt: "Why pass an AbortController signal into fetch inside useEffect?",
            difficulty: "Intermediate",
            options: [
              "To cache images permanently",
              "To cancel stale requests on unmount or dependency change",
              "To bypass CORS headers",
              "To compile CSS variables",
            ],
            correctIndex: 1,
          },
          {
            id: "qb-re-2",
            prompt: "How does `useSyncExternalStore` help cross-component demo state?",
            difficulty: "Advanced",
            options: [
              "Writes directly to PostgreSQL from browser memory",
              "Provides tear-free subscriptions to an external store snapshot",
              "Replaces React Router completely",
              "Disables TypeScript strict mode",
            ],
            correctIndex: 1,
          },
        ],
      },
      {
        id: "qb-django-security",
        name: "Django REST & JWT Security Bank",
        courseId: "demo-crs-fullstack-django-react",
        courseTitle: "Full Stack Development with React and Django",
        category: "Full Stack Web Development",
        status: "active",
        updatedAt: "2026-12-12",
        questions: [
          {
            id: "qb-dj-1",
            prompt: "Where must role-based authorization checks be enforced?",
            difficulty: "Beginner",
            options: [
              "Strictly on backend API views/permissions (never UI-only)",
              "Inside browser sessionStorage keys only",
              "Inside CSS class names",
              "Inside frontend route comments",
            ],
            correctIndex: 0,
          },
        ],
      },
    ],
    auditLogs: [
      {
        id: "aud-1",
        timestamp: "2026-12-16 14:20",
        actor: "demo.superadmin@hrxlms.com",
        portal: "Super Admin",
        action: "PUBLISH_ASSIGNMENT",
        resource: "Role-Scoped DRF Permission Architecture",
        details: "Published assignment for Full Stack Development with React and Django.",
      },
      {
        id: "aud-2",
        timestamp: "2026-12-15 17:45",
        actor: "aarav.sharma@hrx-demo.test",
        portal: "Learner",
        action: "SUBMIT_ASSIGNMENT",
        resource: "Build a Typed Filterable Catalog Component",
        details: "Uploaded filter_catalog_architecture.md for review.",
      },
      {
        id: "aud-3",
        timestamp: "2026-11-28 09:15",
        actor: "demo.superadmin@hrxlms.com",
        portal: "Super Admin",
        action: "GRADE_SUBMISSION",
        resource: "Pytest Fixture & CLI Automation Suite",
        details: "Evaluated HRX Demo Learner submission: 94/100.",
      },
      {
        id: "aud-4",
        timestamp: "2026-11-28 09:16",
        actor: "demo.superadmin@hrxlms.com",
        portal: "Super Admin",
        action: "ISSUE_CERTIFICATE",
        resource: "HRX-CERT-2026-PY-8841",
        details: "Issued Python Programming for Beginners certificate.",
      },
    ],
    attendanceLogs: [
      {
        id: "attd-1",
        date: "2026-12-16",
        courseTitle: "React.js Frontend Development",
        activityType: "Lesson Completed",
        durationMinutes: 42,
        status: "Present",
      },
      {
        id: "attd-2",
        date: "2026-12-15",
        courseTitle: "Full Stack Development with React and Django",
        activityType: "Study Session",
        durationMinutes: 55,
        status: "Present",
      },
      {
        id: "attd-3",
        date: "2026-12-13",
        courseTitle: "AWS Solutions & Serverless Architecture",
        activityType: "Lesson Completed",
        durationMinutes: 36,
        status: "Present",
      },
      {
        id: "attd-4",
        date: "2026-11-28",
        courseTitle: "Python Programming for Beginners",
        activityType: "Quiz Attempt",
        durationMinutes: 30,
        status: "Present",
      },
    ],
    instructorDemo: createInitialDemoInstructorData(),
  };
}

function loadPersistedSnapshot(): DemoPlatformSnapshot {
  if (typeof window === "undefined") {
    return createInitialSnapshot();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return createInitialSnapshot();
    }

    const parsed = JSON.parse(raw) as {
      version?: number;
      snapshot?: DemoPlatformSnapshot;
    };

    if (
      parsed?.version === SNAPSHOT_VERSION &&
      parsed.snapshot &&
      Array.isArray(parsed.snapshot.courses) &&
      Array.isArray(parsed.snapshot.categories) &&
      Array.isArray(parsed.snapshot.modules) &&
      Array.isArray(parsed.snapshot.learners) &&
      Array.isArray(parsed.snapshot.enrollments) &&
      Array.isArray(parsed.snapshot.certificates)
    ) {
      // Use the original catalog as the source of truth for demo course prices.
      const courseSourceById = new Map([
        ...SAMPLE_COURSES.map((course) => [course.id, course] as const),
        ...DEMO_PUBLIC_COURSES.map((course) => [course.id, course] as const),
      ]);

      const normalizedCourses: DemoUnifiedCourse[] =
        parsed.snapshot.courses.map((course) => {
          const sourceCourse = courseSourceById.get(course.id);

          return {
            ...course,
            price: sourceCourse?.price ?? course.price,
            currency: "INR",
          };
        });

      return {
        ...parsed.snapshot,
        courses: normalizedCourses,
        instructorDemo: normalizeDemoInstructorData(
          parsed.snapshot.instructorDemo
            ? cloneDemoInstructorData(parsed.snapshot.instructorDemo)
            : undefined
        ),
        learnerCartIds: Array.isArray(parsed.snapshot.learnerCartIds)
          ? parsed.snapshot.learnerCartIds
          : [],
      };
    }
  } catch {
    // Fallback cleanly to initial snapshot.
  }

  return createInitialSnapshot();
}

function persistSnapshot(data: DemoPlatformSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: SNAPSHOT_VERSION, snapshot: data })
    );
  } catch {
    // Ignore storage quota / restricted environment errors
  }
}

let snapshot: DemoPlatformSnapshot = loadPersistedSnapshot();
const listeners = new Set<() => void>();

function commitSnapshot(next: DemoPlatformSnapshot): void {
  snapshot = next;
  persistSnapshot(snapshot);
  listeners.forEach((listener) => listener());
}

export function subscribeDemoPlatformStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDemoPlatformSnapshot(): DemoPlatformSnapshot {
  return snapshot;
}

export function useDemoPlatformStore(): DemoPlatformSnapshot {
  return useSyncExternalStore(
    subscribeDemoPlatformStore,
    getDemoPlatformSnapshot,
    getDemoPlatformSnapshot
  );
}

export function getDemoInstructorData(): DemoInstructorPortalData {
  return snapshot.instructorDemo;
}

export function updateDemoInstructorData(
  updater: (current: DemoInstructorPortalData) => DemoInstructorPortalData
): DemoInstructorPortalData {
  const updated = updater(snapshot.instructorDemo);
  commitSnapshot({ ...snapshot, instructorDemo: updated });
  return updated;
}

export type DemoResourceKey =
  | "courses"
  | "categories"
  | "modules"
  | "learners"
  | "enrollments";

const RESOURCE_MODE_KEY = "hrx_lms_api_mode_v1";
let resourceModeCache: Partial<Record<DemoResourceKey, "live" | "demo">> =
  loadResourceModes();

function loadResourceModes(): Partial<Record<DemoResourceKey, "live" | "demo">> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(RESOURCE_MODE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<DemoResourceKey, "live" | "demo">>) : {};
  } catch {
    return {};
  }
}

export function markResourceBackendMode(
  resource: DemoResourceKey,
  mode: "live" | "demo"
): void {
  resourceModeCache = { ...resourceModeCache, [resource]: mode };
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(
        RESOURCE_MODE_KEY,
        JSON.stringify(resourceModeCache)
      );
    } catch {
      // Ignore storage error
    }
  }
}

export function isResourceDemoMode(resource: DemoResourceKey): boolean {
  return resourceModeCache[resource] === "demo";
}

export function resetDemoPlatformStore(): void {
  resourceModeCache = {};
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.sessionStorage.removeItem(RESOURCE_MODE_KEY);
    } catch {
      // Ignore storage error
    }
  }
  snapshot = createInitialSnapshot();
  listeners.forEach((listener) => listener());
}

export function appendDemoAuditLog(
  entry: Omit<DemoAuditLogEntry, "id" | "timestamp">
): void {
  commitSnapshot({
    ...snapshot,
    auditLogs: [
      {
        ...entry,
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowStamp(),
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function appendDemoAttendance(
  entry: Omit<DemoAttendanceEntry, "id" | "date" | "status">
): void {
  commitSnapshot({
    ...snapshot,
    attendanceLogs: [
      {
        ...entry,
        id: `attd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: todayDate(),
        status: "Present",
      },
      ...snapshot.attendanceLogs,
    ],
  });
}

/* ---------- UNIFIED COURSE CRUD ---------- */

export function getDemoCourseById(courseId: string): DemoUnifiedCourse | null {
  return snapshot.courses.find((c) => c.id === courseId) ?? null;
}

export function createDemoCourse(
  payload: CourseMutationPayload,
  actorEmail = "demo.superadmin@hrxlms.com"
): DemoUnifiedCourse {
  const slug = slugifyCategoryName(payload.title) || "course";
  const matchedCategory = snapshot.categories.find(
    (c) =>
      (payload.category_id && c.id === payload.category_id) ||
      c.name.trim().toLowerCase() === payload.category.trim().toLowerCase()
  );

  const created: DemoUnifiedCourse = {
    id: `demo-crs-${slug}-${Date.now().toString(36).slice(-4)}`,
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: matchedCategory?.name ?? payload.category.trim(),
    category_id: matchedCategory?.id ?? payload.category_id ?? null,
    thumbnail_url:
      payload.thumbnail_url?.trim() || COURSE_SAMPLE_THUMBNAILS.reactDevelopment,
    price: Number.isFinite(payload.price) ? Math.max(0, payload.price) : 0,
    currency: "INR",
    status: payload.status,
    created_at: nowIso(),
    updated_at: nowIso(),
    level: "Intermediate",
    duration_label: "10h 00m",
    published_label: payload.status === "published" ? "Demo Catalog" : "Draft",
    is_new: true,
    is_top_rated: false,
    is_demo: true,
  };

  const nextCourses = [created, ...snapshot.courses];
  commitSnapshot({
    ...snapshot,
    courses: nextCourses,
    categories: syncCategoryCounts(snapshot.categories, nextCourses),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "CREATE_COURSE",
        resource: created.title,
        details: `Created ${created.status} course in ${created.category} (â‚¹${created.price}).`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return created;
}

export function updateDemoCourse(
  courseId: string,
  patch: Partial<CourseMutationPayload> & { status?: CourseStatus },
  actorEmail = "demo.superadmin@hrxlms.com"
): DemoUnifiedCourse | null {
  const existing = snapshot.courses.find((c) => c.id === courseId);
  if (!existing) return null;

  const matchedCategory = snapshot.categories.find(
    (c) =>
      (patch.category_id && c.id === patch.category_id) ||
      (patch.category &&
        c.name.trim().toLowerCase() === patch.category.trim().toLowerCase())
  );

  const updated: DemoUnifiedCourse = {
    ...existing,
    currency: "INR",
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    description:
      patch.description !== undefined
        ? patch.description.trim()
        : existing.description,
    category:
      matchedCategory?.name ??
      (patch.category !== undefined ? patch.category.trim() : existing.category),
    category_id:
      matchedCategory?.id ??
      (patch.category_id !== undefined ? patch.category_id : existing.category_id),
    thumbnail_url:
      patch.thumbnail_url !== undefined
        ? patch.thumbnail_url?.trim() || existing.thumbnail_url
        : existing.thumbnail_url,
    price:
      typeof patch.price === "number" && Number.isFinite(patch.price)
        ? Math.max(0, patch.price)
        : existing.price,
    status: patch.status ?? existing.status,
    updated_at: nowIso(),
  };

  const nextCourses = snapshot.courses.map((c) =>
    c.id === courseId ? updated : c
  );
  const nextModules = snapshot.modules.map((m) =>
    m.course_id === courseId ? { ...m, course_title: updated.title } : m
  );
  const nextEnrollments = snapshot.enrollments.map((e) =>
    e.course_id === courseId
      ? {
          ...e,
          course_title: updated.title,
          course_category: updated.category,
          course_status: updated.status,
        }
      : e
  );
  const nextLearners = syncLearnersWithEnrollments(
    snapshot.learners,
    nextEnrollments
  );

  const actionName =
    patch.status && patch.status !== existing.status && Object.keys(patch).length === 1
      ? `${patch.status.toUpperCase()}_COURSE`
      : "UPDATE_COURSE";

  commitSnapshot({
    ...snapshot,
    courses: nextCourses,
    categories: syncCategoryCounts(snapshot.categories, nextCourses),
    modules: nextModules,
    enrollments: nextEnrollments,
    learners: nextLearners,
    learnerWishlistIds:
      updated.status !== "published"
        ? snapshot.learnerWishlistIds.filter((id) => id !== courseId)
        : snapshot.learnerWishlistIds,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: actionName,
        resource: updated.title,
        details: `Updated course (${updated.status}) in Demo Mode.`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return updated;
}

export function deleteDemoCourse(
  courseId: string,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const existing = snapshot.courses.find((c) => c.id === courseId);
  if (!existing) return;

  const nextCourses = snapshot.courses.filter((c) => c.id !== courseId);
  commitSnapshot({
    ...snapshot,
    courses: nextCourses,
    categories: syncCategoryCounts(snapshot.categories, nextCourses),
    modules: snapshot.modules.filter((m) => m.course_id !== courseId),
    learnerWishlistIds: snapshot.learnerWishlistIds.filter((id) => id !== courseId),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "DELETE_COURSE",
        resource: existing.title,
        details: "Removed demo course from unified catalog.",
      },
      ...snapshot.auditLogs,
    ],
  });
}

/* ---------- UNIFIED CATEGORY CRUD ---------- */

export function getDemoCategoryById(categoryId: string): CategoryRecord | null {
  return snapshot.categories.find((c) => c.id === categoryId) ?? null;
}

export function createDemoCategory(
  payload: CategoryMutationPayload,
  actorEmail = "demo.superadmin@hrxlms.com"
): CategoryRecord {
  const name = payload.name.trim();
  const slug = (payload.slug?.trim() || slugifyCategoryName(name) || "category").toLowerCase();

  const duplicate = snapshot.categories.find(
    (c) =>
      c.name.trim().toLowerCase() === name.toLowerCase() ||
      c.slug.trim().toLowerCase() === slug
  );
  if (duplicate) {
    throw new Error(`A category named "${duplicate.name}" (${duplicate.slug}) already exists.`);
  }

  const created: CategoryRecord = {
    id: `demo-cat-${slug}-${Date.now().toString(36).slice(-4)}`,
    name,
    slug,
    description: payload.description.trim(),
    course_count: 0,
    status: payload.status,
    created_at: nowIso(),
    updated_at: nowIso(),
  };

  const nextCategories = syncCategoryCounts(
    [created, ...snapshot.categories],
    snapshot.courses
  );

  commitSnapshot({
    ...snapshot,
    categories: nextCategories,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "CREATE_CATEGORY",
        resource: created.name,
        details: `Created ${created.status} category (${created.slug}).`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return created;
}

export function updateDemoCategory(
  categoryId: string,
  payload: CategoryMutationPayload,
  actorEmail = "demo.superadmin@hrxlms.com"
): CategoryRecord | null {
  const existing = snapshot.categories.find((c) => c.id === categoryId);
  if (!existing) return null;

  const name = payload.name.trim();
  const slug = (payload.slug?.trim() || slugifyCategoryName(name) || existing.slug).toLowerCase();

  const duplicate = snapshot.categories.find(
    (c) =>
      c.id !== categoryId &&
      (c.name.trim().toLowerCase() === name.toLowerCase() ||
        c.slug.trim().toLowerCase() === slug)
  );
  if (duplicate) {
    throw new Error(`Another category already uses "${duplicate.name}" (${duplicate.slug}).`);
  }

  const updated: CategoryRecord = {
    ...existing,
    name,
    slug,
    description: payload.description.trim(),
    status: payload.status,
    updated_at: nowIso(),
  };

  const nextCourses = snapshot.courses.map((c) =>
    c.category_id === categoryId ||
    c.category.trim().toLowerCase() === existing.name.trim().toLowerCase()
      ? { ...c, category: updated.name, category_id: updated.id }
      : c
  );

  const nextCategories = syncCategoryCounts(
    snapshot.categories.map((c) => (c.id === categoryId ? updated : c)),
    nextCourses
  );

  commitSnapshot({
    ...snapshot,
    categories: nextCategories,
    courses: nextCourses,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "UPDATE_CATEGORY",
        resource: updated.name,
        details: `Updated category status=${updated.status}.`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return updated;
}

export function deleteDemoCategory(
  categoryId: string,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const existing = snapshot.categories.find((c) => c.id === categoryId);
  if (!existing) return;

  const nextCategories = snapshot.categories.filter((c) => c.id !== categoryId);
  commitSnapshot({
    ...snapshot,
    categories: nextCategories,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "DELETE_CATEGORY",
        resource: existing.name,
        details: "Removed demo category from taxonomy.",
      },
      ...snapshot.auditLogs,
    ],
  });
}

/* ---------- UNIFIED MODULE CRUD & REORDERING ---------- */

export function getDemoModuleById(moduleId: string): CourseModuleRecord | null {
  return snapshot.modules.find((m) => m.id === moduleId) ?? null;
}

export function createDemoModule(
  payload: ModuleMutationPayload,
  actorEmail = "demo.superadmin@hrxlms.com"
): CourseModuleRecord {
  const course = snapshot.courses.find((c) => c.id === payload.course_id);
  const created: CourseModuleRecord = {
    id: `demo-mod-${Date.now().toString(36)}`,
    course_id: payload.course_id,
    course_title: course?.title ?? payload.course_id,
    title: payload.title.trim(),
    description: payload.description.trim(),
    order_index: payload.order_index,
    status: payload.status,
    media_items: payload.media_items.map((m, idx) => ({
      id: `demo-med-${Date.now().toString(36)}-${idx}`,
      ...m,
    })),
    created_at: nowIso(),
    updated_at: nowIso(),
  };

  commitSnapshot({
    ...snapshot,
    modules: [...snapshot.modules, created],
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "CREATE_MODULE",
        resource: created.title,
        details: `Added module #${created.order_index} under ${created.course_title}.`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return created;
}

export function updateDemoModule(
  moduleId: string,
  payload: ModuleMutationPayload,
  actorEmail = "demo.superadmin@hrxlms.com"
): CourseModuleRecord | null {
  const existing = snapshot.modules.find((m) => m.id === moduleId);
  if (!existing) return null;

  const course = snapshot.courses.find((c) => c.id === payload.course_id);
  const updated: CourseModuleRecord = {
    ...existing,
    course_id: payload.course_id,
    course_title: course?.title ?? existing.course_title,
    title: payload.title.trim(),
    description: payload.description.trim(),
    order_index: payload.order_index,
    status: payload.status,
    media_items: payload.media_items.map((m, idx) => ({
      id: existing.media_items[idx]?.id ?? `demo-med-${Date.now().toString(36)}-${idx}`,
      ...m,
    })),
    updated_at: nowIso(),
  };

  commitSnapshot({
    ...snapshot,
    modules: snapshot.modules.map((m) => (m.id === moduleId ? updated : m)),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "UPDATE_MODULE",
        resource: updated.title,
        details: `Updated module (#${updated.order_index}, ${updated.status}).`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return updated;
}

export function reorderDemoModules(
  firstId: string,
  secondId: string,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const first = snapshot.modules.find((m) => m.id === firstId);
  const second = snapshot.modules.find((m) => m.id === secondId);
  if (!first || !second) return;

  const nextModules = snapshot.modules.map((mod) => {
    if (mod.id === first.id) {
      return { ...mod, order_index: second.order_index, updated_at: nowIso() };
    }
    if (mod.id === second.id) {
      return { ...mod, order_index: first.order_index, updated_at: nowIso() };
    }
    return mod;
  });

  commitSnapshot({
    ...snapshot,
    modules: nextModules,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "REORDER_MODULES",
        resource: first.course_title,
        details: `Swapped module order between "${first.title}" and "${second.title}".`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function deleteDemoModule(
  moduleId: string,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const existing = snapshot.modules.find((m) => m.id === moduleId);
  if (!existing) return;

  commitSnapshot({
    ...snapshot,
    modules: snapshot.modules.filter((m) => m.id !== moduleId),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "DELETE_MODULE",
        resource: existing.title,
        details: `Deleted module from ${existing.course_title}.`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

/* ---------- UNIFIED LEARNER CRUD ---------- */

export function getDemoLearnerById(learnerId: string): LearnerRecord | null {
  return snapshot.learners.find((l) => l.id === learnerId) ?? null;
}

export function createDemoLearner(
  payload: CreateLearnerPayload,
  actorEmail = "demo.superadmin@hrxlms.com"
): LearnerRecord {
  const email = payload.email.trim().toLowerCase();
  const duplicate = snapshot.learners.find(
    (l) => l.email.trim().toLowerCase() === email
  );
  if (duplicate) {
    throw new Error(`A learner with email "${email}" already exists.`);
  }

  const created: LearnerRecord = {
    id: `demo-lrn-${Date.now().toString(36)}`,
    full_name: payload.full_name.trim(),
    email,
    phone: payload.phone?.trim() || null,
    organization: payload.organization?.trim() || null,
    department: payload.department?.trim() || null,
    status: payload.status,
    registered_at: nowIso(),
    last_login_at: null,
    enrollments_count: 0,
    enrollments: [],
  };

  commitSnapshot({
    ...snapshot,
    learners: [created, ...snapshot.learners],
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "CREATE_LEARNER",
        resource: created.full_name,
        details: `Provisioned ${created.status} learner (${created.email}).`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return created;
}

export function updateDemoLearnerStatus(
  learnerId: string,
  nextStatus: LearnerStatus,
  actorEmail = "demo.superadmin@hrxlms.com"
): LearnerRecord | null {
  const existing = snapshot.learners.find((l) => l.id === learnerId);
  if (!existing) return null;

  const updated: LearnerRecord = { ...existing, status: nextStatus };
  const nextEnrollments = snapshot.enrollments.map((e) =>
    e.learner_id === learnerId ||
    e.learner_email.toLowerCase() === existing.email.toLowerCase()
      ? { ...e, learner_status: nextStatus }
      : e
  );

  commitSnapshot({
    ...snapshot,
    learners: snapshot.learners.map((l) => (l.id === learnerId ? updated : l)),
    enrollments: nextEnrollments,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: `LEARNER_${nextStatus.toUpperCase()}`,
        resource: updated.full_name,
        details: `Updated ${updated.email} account status to ${nextStatus}.`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return updated;
}

/* ---------- UNIFIED ENROLLMENT CRUD & LEARNER PROGRESS SYNC ---------- */

export function getDemoEnrollmentById(enrollmentId: string): EnrollmentRecord | null {
  return snapshot.enrollments.find((e) => e.id === enrollmentId) ?? null;
}

function getCourseOutlineModules(course: DemoUnifiedCourse): LearnerDemoModule[] {
  const existingModules = snapshot.modules
    .filter((m) => m.course_id === course.id && m.status === "published")
    .sort((a, b) => a.order_index - b.order_index);

  if (existingModules.length > 0) {
    return existingModules.map((m) => {
      const secs = m.media_items[0]?.duration_seconds ?? 1800;
      const mins = Math.max(5, Math.round(secs / 60));
      return {
        id: m.id,
        title: m.title,
        durationLabel: `${mins}m`,
        completed: false,
      };
    });
  }
  return buildModulesForCourse(course.title, 0);
}

export function createDemoEnrollment(
  input: {
    learnerId: string;
    courseId: string;
    status?: EnrollmentStatus;
  },
  actorEmail = "demo.superadmin@hrxlms.com",
  portal: "Super Admin" | "Learner" = "Super Admin"
): EnrollmentRecord {
  const learner = snapshot.learners.find(
    (l) => l.id === input.learnerId || l.email.toLowerCase() === input.learnerId.toLowerCase()
  );
  if (!learner) {
    throw new Error("Selected learner was not found in Demo Mode.");
  }
  if (learner.status === "suspended") {
    throw new Error(`Learner "${learner.full_name}" is suspended and cannot be enrolled.`);
  }

  const course = snapshot.courses.find((c) => c.id === input.courseId);
  if (!course) {
    throw new Error("Selected course was not found in Demo Mode.");
  }
  if (course.status === "archived") {
    throw new Error(`Course "${course.title}" is archived and unavailable for enrollment.`);
  }
  if (portal === "Learner" && course.status !== "published") {
    throw new Error(`Course "${course.title}" is currently a draft and cannot be enrolled.`);
  }

  const duplicate = snapshot.enrollments.find(
    (e) =>
      e.learner_id === learner.id &&
      e.course_id === course.id &&
      e.status !== "cancelled"
  );
  if (duplicate) {
    if (portal === "Learner") return duplicate;
    throw new Error(`"${learner.full_name}" is already enrolled in "${course.title}".`);
  }

  const desiredStatus: EnrollmentStatus = input.status ?? "active";
  const created: EnrollmentRecord = {
    id: `demo-enr-${Date.now().toString(36)}`,
    learner_id: learner.id,
    learner_name: learner.full_name,
    learner_email: learner.email,
    learner_status: learner.status,
    course_id: course.id,
    course_title: course.title,
    course_category: course.category,
    course_status: course.status,
    enrolled_at: nowIso(),
    progress_percent: desiredStatus === "completed" ? 100 : 0,
    status: desiredStatus,
    completed_at: desiredStatus === "completed" ? nowIso() : null,
    cancelled_at: desiredStatus === "cancelled" ? nowIso() : null,
    cancellation_reason: null,
    updated_at: nowIso(),
  };

  const nextEnrollments = [created, ...snapshot.enrollments];
  const nextLearners = syncLearnersWithEnrollments(
    snapshot.learners,
    nextEnrollments
  );

  const nextModulesMap = { ...snapshot.learnerEnrollmentModules };
  const nextAccessedMap = { ...snapshot.learnerEnrollmentAccessed };
  let nextWishlist = snapshot.learnerWishlistIds;
  let nextCart = snapshot.learnerCartIds ?? [];
  let nextNotifications = snapshot.learnerNotifications;

  if (learner.email.toLowerCase() === DEMO_LEARNER_EMAIL) {
    const outline = getCourseOutlineModules(course);
    nextModulesMap[course.id] = outline.map((m) => ({
      ...m,
      completed: desiredStatus === "completed",
    }));
    nextAccessedMap[course.id] =
      portal === "Learner" ? "Enrolled just now" : "Assigned by Super Admin";
    nextWishlist = snapshot.learnerWishlistIds.filter((id) => id !== course.id);
    nextCart = nextCart.filter((id) => id !== course.id);
    nextNotifications = [
      {
        id: `notif-enroll-${course.id}-${Date.now()}`,
        title: `Enrolled: ${course.title}`,
        message:
          portal === "Learner"
            ? "Added to My Learning workspace in Demo Mode."
            : "Assigned to your My Learning workspace by Super Admin.",
        category: "Course",
        timeLabel: "Just now",
        read: false,
        actionPath: "/learn/my-learning",
      },
      ...snapshot.learnerNotifications,
    ];
  }

  commitSnapshot({
    ...snapshot,
    enrollments: nextEnrollments,
    learners: nextLearners,
    learnerEnrollmentModules: nextModulesMap,
    learnerEnrollmentAccessed: nextAccessedMap,
    learnerWishlistIds: nextWishlist,
    learnerCartIds: nextCart,
    learnerNotifications: nextNotifications,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal,
        action: portal === "Learner" ? "Enrolled Course" : "MANUAL_ENROLLMENT",
        resource: `${learner.full_name} â†’ ${course.title}`,
        details: `Created ${created.status} enrollment in Demo Mode.`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return created;
}

export function cancelDemoEnrollment(
  enrollmentId: string,
  reason = "",
  actorEmail = "demo.superadmin@hrxlms.com"
): EnrollmentRecord | null {
  const existing = snapshot.enrollments.find((e) => e.id === enrollmentId);
  if (!existing) return null;

  const updated: EnrollmentRecord = {
    ...existing,
    status: "cancelled",
    cancelled_at: nowIso(),
    cancellation_reason: reason.trim() || null,
    updated_at: nowIso(),
  };

  const nextEnrollments = snapshot.enrollments.map((e) =>
    e.id === enrollmentId ? updated : e
  );
  const nextLearners = syncLearnersWithEnrollments(
    snapshot.learners,
    nextEnrollments
  );

  commitSnapshot({
    ...snapshot,
    enrollments: nextEnrollments,
    learners: nextLearners,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "CANCEL_ENROLLMENT",
        resource: `${updated.learner_name} Â· ${updated.course_title}`,
        details: updated.cancellation_reason
          ? `Cancelled: ${updated.cancellation_reason}`
          : "Cancelled enrollment in Demo Mode.",
      },
      ...snapshot.auditLogs,
    ],
  });

  return updated;
}

export function toggleDemoLearnerModuleComplete(
  courseId: string,
  moduleId: string
): void {
  const course = snapshot.courses.find((c) => c.id === courseId);
  if (!course) return;

  const currentList =
    snapshot.learnerEnrollmentModules[courseId] ?? getCourseOutlineModules(course);

  const nextList = currentList.map((m) =>
    m.id === moduleId ? { ...m, completed: !m.completed } : m
  );

  const total = nextList.length;
  const completedCount = nextList.filter((m) => m.completed).length;
  const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const allDone = total > 0 && completedCount === total;

  const nextEnrollments = snapshot.enrollments.map((enr) => {
    if (
      enr.course_id === courseId &&
      enr.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL &&
      enr.status !== "cancelled"
    ) {
      return {
        ...enr,
        progress_percent: pct,
        status: allDone ? ("completed" as const) : ("active" as const),
        completed_at: allDone ? enr.completed_at ?? nowIso() : null,
        updated_at: nowIso(),
      };
    }
    return enr;
  });

  let nextCerts = snapshot.certificates;
  let nextNotifications = snapshot.learnerNotifications;
  if (
    allDone &&
    !snapshot.certificates.some(
      (c) =>
        (c.course_id === courseId || c.course_title === course.title) &&
        c.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL
    )
  ) {
    const code = `HRX-CERT-2026-${courseId.slice(-4).toUpperCase()}`;
    nextCerts = [
      {
        id: `cert-${courseId}-${Date.now()}`,
        certificate_code: code,
        learner_name:
          snapshot.learnerPreferences.fullName || DEMO_LEARNER_DEFAULT_NAME,
        learner_email: DEMO_LEARNER_EMAIL,
        course_id: courseId,
        course_title: course.title,
        category: course.category,
        issued_at: nowIso(),
        expires_at: "2028-12-17T00:00:00Z",
        score_pct: 100,
        status: "issued",
      },
      ...nextCerts,
    ];
    nextNotifications = [
      {
        id: `notif-cert-${courseId}-${Date.now()}`,
        title: `Certificate Earned: ${course.title}`,
        message: `Credential ${code} has been issued upon 100% module completion.`,
        category: "Certificate",
        timeLabel: "Just now",
        read: false,
        actionPath: "/learn/certificates",
      },
      ...nextNotifications,
    ];
  }

  commitSnapshot({
    ...snapshot,
    enrollments: nextEnrollments,
    learners: syncLearnersWithEnrollments(snapshot.learners, nextEnrollments),
    learnerEnrollmentModules: {
      ...snapshot.learnerEnrollmentModules,
      [courseId]: nextList,
    },
    learnerEnrollmentAccessed: {
      ...snapshot.learnerEnrollmentAccessed,
      [courseId]: "Updated just now",
    },
    certificates: nextCerts,
    learnerNotifications: nextNotifications,
  });
}

/* ---------- UNIFIED CERTIFICATE ISSUANCE & REVOCATION SYNC ---------- */

export function issueDemoCertificate(input: {
  learnerName: string;
  learnerEmail: string;
  courseTitle: string;
  courseId?: string | null;
  actorEmail?: string;
}): DemoUnifiedCertificate {
  const matchedCourse =
    snapshot.courses.find(
      (c) =>
        (input.courseId && c.id === input.courseId) ||
        c.title.toLowerCase() === input.courseTitle.trim().toLowerCase()
    ) ?? null;

  const code = `HRX-CERT-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const record: DemoUnifiedCertificate = {
    id: `cert-demo-${Date.now()}`,
    certificate_code: code,
    learner_name: input.learnerName.trim() || DEMO_LEARNER_DEFAULT_NAME,
    learner_email: input.learnerEmail.trim() || DEMO_LEARNER_EMAIL,
    course_id: matchedCourse?.id ?? input.courseId ?? null,
    course_title: matchedCourse?.title ?? input.courseTitle.trim(),
    category: matchedCourse?.category ?? "General",
    issued_at: nowIso(),
    expires_at: null,
    score_pct: 100,
    status: "issued",
  };

  let nextNotifications = snapshot.learnerNotifications;
  if (record.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL) {
    nextNotifications = [
      {
        id: `notif-cert-issued-${Date.now()}`,
        title: `Certificate Issued: ${record.course_title}`,
        message: `Super Admin issued credential ${record.certificate_code}.`,
        category: "Certificate",
        timeLabel: "Just now",
        read: false,
        actionPath: "/learn/certificates",
      },
      ...nextNotifications,
    ];
  }

  commitSnapshot({
    ...snapshot,
    certificates: [record, ...snapshot.certificates],
    learnerNotifications: nextNotifications,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: input.actorEmail ?? "admin@hrxlms.com",
        portal: "Super Admin",
        action: "Issued Certificate",
        resource: `${code} Â· ${record.course_title}`,
        details: `Issued demo credential to ${record.learner_name}`,
      },
      ...snapshot.auditLogs,
    ],
  });

  return record;
}

export function updateDemoCertificateStatus(
  certId: string,
  nextStatus: SampleCertificateStatus,
  actorEmail = "admin@hrxlms.com"
): void {
  const target = snapshot.certificates.find((c) => c.id === certId);
  if (!target) return;

  let nextNotifications = snapshot.learnerNotifications;
  if (target.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL) {
    nextNotifications = [
      {
        id: `notif-cert-stat-${Date.now()}`,
        title:
          nextStatus === "revoked"
            ? `Certificate Revoked: ${target.course_title}`
            : `Certificate Restored: ${target.course_title}`,
        message: `Credential ${target.certificate_code} status changed to ${nextStatus}.`,
        category: "Certificate",
        timeLabel: "Just now",
        read: false,
        actionPath: "/learn/certificates",
      },
      ...nextNotifications,
    ];
  }

  commitSnapshot({
    ...snapshot,
    certificates: snapshot.certificates.map((c) =>
      c.id === certId ? { ...c, status: nextStatus } : c
    ),
    learnerNotifications: nextNotifications,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action:
          nextStatus === "revoked" ? "Revoked Certificate" : "Restored Certificate",
        resource: target.certificate_code,
        details: `${
          nextStatus === "revoked" ? "Revoked" : "Restored"
        } credential for ${target.learner_name}`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

/* ---------- LEARNER WISHLIST, ASSESSMENTS, NOTIFICATIONS, PROFILE/PREFS ---------- */

export function toggleDemoWishlist(courseId: string): void {
  const exists = snapshot.learnerWishlistIds.includes(courseId);
  commitSnapshot({
    ...snapshot,
    learnerWishlistIds: exists
      ? snapshot.learnerWishlistIds.filter((id) => id !== courseId)
      : [courseId, ...snapshot.learnerWishlistIds],
  });
}

export function removeDemoWishlist(courseId: string): void {
  commitSnapshot({
    ...snapshot,
    learnerWishlistIds: snapshot.learnerWishlistIds.filter((id) => id !== courseId),
  });
}

export function addDemoCartCourse(courseId: string): {
  added: boolean;
  reason?: string;
} {
  const course = snapshot.courses.find(
    (c) => c.id === courseId && c.status === "published"
  );
  if (!course) {
    return { added: false, reason: "Only published courses can be added to cart." };
  }
  const alreadyEnrolled = snapshot.enrollments.some(
    (e) =>
      e.course_id === courseId &&
      e.status !== "cancelled" &&
      (e.learner_id === DEMO_LEARNER_ID ||
        e.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL)
  );
  if (alreadyEnrolled) {
    return {
      added: false,
      reason: "You are already enrolled in this course.",
    };
  }
  const currentCart = snapshot.learnerCartIds ?? [];
  if (currentCart.includes(courseId)) {
    return { added: false, reason: "Course is already in your cart." };
  }
  commitSnapshot({
    ...snapshot,
    learnerCartIds: [courseId, ...currentCart],
  });
  return { added: true };
}

export function removeDemoCartCourse(courseId: string): void {
  commitSnapshot({
    ...snapshot,
    learnerCartIds: (snapshot.learnerCartIds ?? []).filter(
      (id) => id !== courseId
    ),
  });
}

export function clearDemoCart(): void {
  commitSnapshot({
    ...snapshot,
    learnerCartIds: [],
  });
}

export function submitDemoLearnerAssessmentAttempt(
  assessmentId: string,
  selectedAnswers: Record<string, number>
): void {
  const target = snapshot.learnerAssessments.find((a) => a.id === assessmentId);
  if (!target) return;

  const totalQuestions = target.questions.length;
  const correctCount = target.questions.reduce(
    (acc, q) => (selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );
  const scorePct =
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const passed = scorePct >= target.passingScorePct;

  const attempt = {
    id: `att-${assessmentId}-${Date.now()}`,
    submittedAt: nowStamp(),
    scorePct,
    correctCount,
    totalQuestions,
    passed,
    selectedAnswers,
  };

  commitSnapshot({
    ...snapshot,
    learnerAssessments: snapshot.learnerAssessments.map((asm) =>
      asm.id === assessmentId
        ? {
            ...asm,
            status: passed ? "completed" : asm.status,
            attempts: [attempt, ...asm.attempts],
          }
        : asm
    ),
    attendanceLogs: [
      {
        id: `attd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: todayDate(),
        courseTitle: target.courseTitle,
        activityType: "Quiz Attempt",
        durationMinutes: target.durationMinutes,
        status: "Present",
      },
      ...snapshot.attendanceLogs,
    ],
    auditLogs: [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowStamp(),
        actor: DEMO_LEARNER_EMAIL,
        portal: "Learner",
        action: "Submitted Assessment",
        resource: target.title,
        details: `Completed demo attempt with ${scorePct}% (${correctCount}/${totalQuestions})`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function markDemoNotificationRead(notificationId: string): void {
  commitSnapshot({
    ...snapshot,
    learnerNotifications: snapshot.learnerNotifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n
    ),
  });
}

export function markAllDemoNotificationsRead(): void {
  commitSnapshot({
    ...snapshot,
    learnerNotifications: snapshot.learnerNotifications.map((n) => ({
      ...n,
      read: true,
    })),
  });
}

export function updateDemoLearnerPreferences(
  patch: Partial<LearnerProfilePreferences & { fullName?: string }>
): void {
  const nextPrefs = { ...snapshot.learnerPreferences, ...patch };
  let nextLearners = snapshot.learners;
  let nextEnrollments = snapshot.enrollments;

  if (patch.fullName && patch.fullName.trim()) {
    const cleanName = patch.fullName.trim();
    nextLearners = snapshot.learners.map((l) =>
      l.id === DEMO_LEARNER_ID || l.email.toLowerCase() === DEMO_LEARNER_EMAIL
        ? { ...l, full_name: cleanName }
        : l
    );
    nextEnrollments = snapshot.enrollments.map((e) =>
      e.learner_id === DEMO_LEARNER_ID ||
      e.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL
        ? { ...e, learner_name: cleanName }
        : e
    );
  }

  commitSnapshot({
    ...snapshot,
    learnerPreferences: nextPrefs,
    learners: nextLearners,
    enrollments: nextEnrollments,
  });
}

/* ---------- EXISTING ASSIGNMENTS & QUESTION BANKS MUTATIONS ---------- */

export function createDemoAssignment(input: {
  title: string;
  courseId: string;
  courseTitle: string;
  description: string;
  instructions: string;
  dueDate: string;
  maxMarks: number;
  status: DemoAssignmentStatus;
  actorEmail?: string;
}): void {
  const newItem: DemoAssignment = {
    id: `asg-${Date.now()}`,
    ...input,
    createdAt: todayDate(),
    updatedAt: todayDate(),
  };
  commitSnapshot({
    ...snapshot,
    assignments: [newItem, ...snapshot.assignments],
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: input.actorEmail ?? "demo.superadmin@hrxlms.com",
        portal: "Super Admin",
        action: "CREATE_ASSIGNMENT",
        resource: input.title,
        details: `Created ${input.status} assignment (${input.maxMarks} max marks) for ${input.courseTitle}.`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function updateDemoAssignment(
  id: string,
  patch: Partial<
    Pick<
      DemoAssignment,
      | "title"
      | "courseId"
      | "courseTitle"
      | "description"
      | "instructions"
      | "dueDate"
      | "maxMarks"
      | "status"
    >
  >,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const existing = snapshot.assignments.find((a) => a.id === id);
  if (!existing) return;
  commitSnapshot({
    ...snapshot,
    assignments: snapshot.assignments.map((a) =>
      a.id === id ? { ...a, ...patch, updatedAt: todayDate() } : a
    ),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "UPDATE_ASSIGNMENT",
        resource: patch.title ?? existing.title,
        details: `Updated assignment settings (${patch.status ?? existing.status}).`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function deleteDemoAssignment(
  id: string,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const existing = snapshot.assignments.find((a) => a.id === id);
  if (!existing) return;
  commitSnapshot({
    ...snapshot,
    assignments: snapshot.assignments.filter((a) => a.id !== id),
    submissions: snapshot.submissions.filter((s) => s.assignmentId !== id),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "DELETE_ASSIGNMENT",
        resource: existing.title,
        details: `Removed demo assignment from ${existing.courseTitle}.`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function submitDemoAssignmentWork(input: {
  assignmentId: string;
  learnerEmail: string;
  learnerName: string;
  submissionText: string;
  attachmentName: string;
}): void {
  const target = snapshot.assignments.find((a) => a.id === input.assignmentId);
  const existingIdx = snapshot.submissions.findIndex(
    (s) =>
      s.assignmentId === input.assignmentId &&
      s.learnerEmail.toLowerCase() === input.learnerEmail.toLowerCase()
  );

  const nextSubmission: DemoAssignmentSubmission = {
    id:
      existingIdx >= 0
        ? snapshot.submissions[existingIdx].id
        : `sub-${Date.now()}`,
    assignmentId: input.assignmentId,
    learnerEmail: input.learnerEmail,
    learnerName: input.learnerName,
    submissionText: input.submissionText,
    attachmentName: input.attachmentName || "assignment_work.pdf",
    submittedAt: nowStamp(),
    status: "pending_review",
    marks: null,
    feedback: "",
    gradedAt: null,
  };

  const nextSubmissions =
    existingIdx >= 0
      ? snapshot.submissions.map((s, idx) =>
          idx === existingIdx ? nextSubmission : s
        )
      : [nextSubmission, ...snapshot.submissions];

  commitSnapshot({
    ...snapshot,
    submissions: nextSubmissions,
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: input.learnerEmail,
        portal: "Learner",
        action: "SUBMIT_ASSIGNMENT",
        resource: target?.title ?? input.assignmentId,
        details: `Submitted ${nextSubmission.attachmentName} for evaluation.`,
      },
      ...snapshot.auditLogs,
    ],
    attendanceLogs: [
      {
        id: `attd-${Date.now()}`,
        date: todayDate(),
        courseTitle: target?.courseTitle ?? "HRX Assignment",
        activityType: "Assignment Submitted",
        durationMinutes: 45,
        status: "Present",
      },
      ...snapshot.attendanceLogs,
    ],
  });
}

export function gradeDemoSubmission(input: {
  submissionId: string;
  marks: number;
  feedback: string;
  actorEmail?: string;
}): void {
  const targetSub = snapshot.submissions.find(
    (s) => s.id === input.submissionId
  );
  if (!targetSub) return;
  const targetAssignment = snapshot.assignments.find(
    (a) => a.id === targetSub.assignmentId
  );

  commitSnapshot({
    ...snapshot,
    submissions: snapshot.submissions.map((s) =>
      s.id === input.submissionId
        ? {
            ...s,
            status: "graded",
            marks: input.marks,
            feedback: input.feedback,
            gradedAt: nowStamp(),
          }
        : s
    ),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: input.actorEmail ?? "demo.superadmin@hrxlms.com",
        portal: "Super Admin",
        action: "GRADE_SUBMISSION",
        resource: targetAssignment?.title ?? targetSub.assignmentId,
        details: `Graded ${targetSub.learnerName}: ${input.marks}/${targetAssignment?.maxMarks ?? 100}.`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function createDemoQuestionBank(input: {
  name: string;
  courseId: string;
  courseTitle: string;
  category: string;
  status: "active" | "draft";
  actorEmail?: string;
}): void {
  const newBank: DemoQuestionBank = {
    id: `qb-${Date.now()}`,
    name: input.name,
    courseId: input.courseId,
    courseTitle: input.courseTitle,
    category: input.category,
    status: input.status,
    updatedAt: todayDate(),
    questions: [],
  };
  commitSnapshot({
    ...snapshot,
    questionBanks: [newBank, ...snapshot.questionBanks],
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: input.actorEmail ?? "demo.superadmin@hrxlms.com",
        portal: "Super Admin",
        action: "CREATE_QUESTION_BANK",
        resource: input.name,
        details: `Created question bank linked to ${input.courseTitle}.`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function addQuestionToBank(
  bankId: string,
  question: Omit<DemoQuestionBankItem, "id">,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const bank = snapshot.questionBanks.find((b) => b.id === bankId);
  if (!bank) return;
  commitSnapshot({
    ...snapshot,
    questionBanks: snapshot.questionBanks.map((b) =>
      b.id === bankId
        ? {
            ...b,
            updatedAt: todayDate(),
            questions: [
              ...b.questions,
              { ...question, id: `q-${Date.now()}` },
            ],
          }
        : b
    ),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "ADD_BANK_QUESTION",
        resource: bank.name,
        details: `Added ${question.difficulty} question to bank.`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

export function deleteDemoQuestionBank(
  bankId: string,
  actorEmail = "demo.superadmin@hrxlms.com"
): void {
  const bank = snapshot.questionBanks.find((b) => b.id === bankId);
  if (!bank) return;
  commitSnapshot({
    ...snapshot,
    questionBanks: snapshot.questionBanks.filter((b) => b.id !== bankId),
    auditLogs: [
      {
        id: `aud-${Date.now()}`,
        timestamp: nowStamp(),
        actor: actorEmail,
        portal: "Super Admin",
        action: "DELETE_QUESTION_BANK",
        resource: bank.name,
        details: `Deleted question bank (${bank.questions.length} questions).`,
      },
      ...snapshot.auditLogs,
    ],
  });
}

