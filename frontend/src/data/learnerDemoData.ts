import { DEMO_PUBLIC_COURSES, type DemoPublicCourse } from "@/data/demoPublicCourses";

export type EnrollmentProgressStatus = "in_progress" | "completed" | "not_started";

export interface LearnerDemoModule {
  id: string;
  title: string;
  durationLabel: string;
  completed: boolean;
}

export interface LearnerDemoEnrollment {
  courseId: string;
  enrolledAt: string;
  lastAccessedLabel: string;
  modules: LearnerDemoModule[];
}

export interface LearnerQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type LearnerAssessmentStatus = "available" | "upcoming" | "completed";

export interface LearnerAssessmentAttempt {
  id: string;
  submittedAt: string;
  scorePct: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  selectedAnswers?: Record<string, number>;
}

export interface LearnerDemoAssessment {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  status: LearnerAssessmentStatus;
  durationMinutes: number;
  passingScorePct: number;
  scheduledLabel: string;
  questions: LearnerQuizQuestion[];
  attempts: LearnerAssessmentAttempt[];
}

export interface LearnerDemoCertificate {
  id: string;
  certificateCode: string;
  courseId: string;
  courseTitle: string;
  category: string;
  issuedAt: string;
  scorePct: number;
  status: "Issued" | "Verified" | "Revoked" | "Expired";
}

export interface LearnerDemoPurchase {
  id: string;
  orderNumber: string;
  courseId: string;
  courseTitle: string;
  purchasedAt: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: "Paid" | "Completed" | "Refunded";
}

export interface LearnerDemoNotification {
  id: string;
  title: string;
  message: string;
  category: "Course" | "Assessment" | "Certificate" | "Billing";
  timeLabel: string;
  read: boolean;
  actionPath: string;
}

export interface WeeklyLearningDay {
  day: string;
  hours: number;
  modulesCompleted: number;
}

export interface LearningActivityPoint {
  label: string;
  sessions: number;
  minutes: number;
}

export interface LearnerProfilePreferences {
  headline: string;
  bio: string;
  location: string;
  primaryTrack: string;
  dailyGoalMinutes: number;
  weeklyHoursTarget: number;
  emailDigest: boolean;
  assessmentReminders: boolean;
  autoplayNextLesson: boolean;
  playbackSpeed: "1.0x" | "1.25x" | "1.5x";
}

export function getCourseMetaById(courseId: string): DemoPublicCourse | undefined {
  return DEMO_PUBLIC_COURSES.find((c) => c.id === courseId);
}

export function computeEnrollmentStats(enrollment: LearnerDemoEnrollment): {
  totalModules: number;
  completedModules: number;
  progressPct: number;
  status: EnrollmentProgressStatus;
} {
  const totalModules = enrollment.modules.length;
  const completedModules = enrollment.modules.filter((m) => m.completed).length;
  const progressPct =
    totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;
  let status: EnrollmentProgressStatus = "not_started";
  if (totalModules > 0 && completedModules === totalModules) {
    status = "completed";
  } else if (completedModules > 0) {
    status = "in_progress";
  }
  return { totalModules, completedModules, progressPct, status };
}

export function buildModulesForCourse(
  courseTitle: string,
  completedCount = 0
): LearnerDemoModule[] {
  const templates = [
    `${courseTitle} â€” Foundations & Environment Setup`,
    "Core Architecture, Tooling & Standards",
    "Applied Guided Lab & Patterns",
    "Testing, Security & Observability",
    "Capstone Integration & Final Review",
  ];
  const durations = ["28m", "36m", "44m", "32m", "48m"];
  return templates.map((title, idx) => ({
    id: `${courseTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-m${idx + 1}`,
    title,
    durationLabel: durations[idx] ?? "30m",
    completed: idx < completedCount,
  }));
}

export const INITIAL_LEARNER_ENROLLMENTS: LearnerDemoEnrollment[] = [
  {
    courseId: "demo-crs-python-masterclass",
    enrolledAt: "2026-10-18",
    lastAccessedLabel: "Completed Nov 28, 2026",
    modules: [
      { id: "py-m1", title: "Python 3.12 Runtime & Typing Basics", durationLabel: "32m", completed: true },
      { id: "py-m2", title: "Object-Oriented Design & Dataclasses", durationLabel: "41m", completed: true },
      { id: "py-m3", title: "Async Concurrency & File Streams", durationLabel: "38m", completed: true },
      { id: "py-m4", title: "Pytest Automation & Mocking Suites", durationLabel: "45m", completed: true },
      { id: "py-m5", title: "CLI Tooling Packaging & Capstone", durationLabel: "50m", completed: true },
    ],
  },
  {
    courseId: "demo-crs-react-architecture",
    enrolledAt: "2026-11-12",
    lastAccessedLabel: "Studied 2 hours ago",
    modules: [
      { id: "re-m1", title: "Component Composition & Render Performance", durationLabel: "34m", completed: true },
      { id: "re-m2", title: "Strict TypeScript Hooks & Context Boundaries", durationLabel: "42m", completed: true },
      { id: "re-m3", title: "Accessible Forms, Dialogs & Keyboard Flows", durationLabel: "39m", completed: true },
      { id: "re-m4", title: "State Synchronization & API Caching", durationLabel: "44m", completed: false },
      { id: "re-m5", title: "Testing Library & Vitest Reliability", durationLabel: "36m", completed: false },
    ],
  },
  {
    courseId: "demo-crs-fullstack-django-react",
    enrolledAt: "2026-11-26",
    lastAccessedLabel: "Studied yesterday",
    modules: [
      { id: "fs-m1", title: "DRF ViewSets, Serializers & Filtering", durationLabel: "40m", completed: true },
      { id: "fs-m2", title: "PostgreSQL Indexing & Query Optimization", durationLabel: "46m", completed: true },
      { id: "fs-m3", title: "JWT Auth & Role-Scoped Permissions", durationLabel: "38m", completed: false },
      { id: "fs-m4", title: "Typed React Integration & Error Handling", durationLabel: "42m", completed: false },
      { id: "fs-m5", title: "Deployment Checklists & Observability", durationLabel: "35m", completed: false },
    ],
  },
  {
    courseId: "demo-crs-aws-architect",
    enrolledAt: "2026-12-03",
    lastAccessedLabel: "Studied 3 days ago",
    modules: [
      { id: "aws-m1", title: "Multi-AZ VPC & Security Group Design", durationLabel: "36m", completed: true },
      { id: "aws-m2", title: "IAM Roles, STS & Least-Privilege Policy", durationLabel: "33m", completed: false },
      { id: "aws-m3", title: "ECS Fargate & Serverless Lambda Patterns", durationLabel: "47m", completed: false },
      { id: "aws-m4", title: "CloudWatch Metrics, Alarms & Cost Controls", durationLabel: "31m", completed: false },
    ],
  },
  {
    courseId: "demo-crs-cybersecurity-appsec",
    enrolledAt: "2026-12-14",
    lastAccessedLabel: "Not started yet",
    modules: [
      { id: "sec-m1", title: "OWASP API Top 10 Threat Modeling", durationLabel: "35m", completed: false },
      { id: "sec-m2", title: "Zero-Trust Network & Service Identity", durationLabel: "40m", completed: false },
      { id: "sec-m3", title: "Secrets Management & Key Rotation", durationLabel: "32m", completed: false },
      { id: "sec-m4", title: "Incident Response & Audit Readiness", durationLabel: "38m", completed: false },
    ],
  },
];

export const INITIAL_WISHLIST_IDS: string[] = [
  "demo-crs-ai-llm-systems",
  "demo-crs-devops-cicd",
  "demo-crs-uiux-systems",
];

export const INITIAL_LEARNER_ASSESSMENTS: LearnerDemoAssessment[] = [
  {
    id: "asm-react-architecture",
    title: "React 19 State & TypeScript Mastery Check",
    courseId: "demo-crs-react-architecture",
    courseTitle: "React.js Frontend Development",
    status: "available",
    durationMinutes: 15,
    passingScorePct: 70,
    scheduledLabel: "Open Now Â· Demo Self-Check",
    questions: [
      {
        id: "q-ra-1",
        prompt: "Which practice best prevents unintended state mutation and race conditions in React effects fetching API data?",
        options: [
          "Omitting the dependency array entirely",
          "Passing an AbortController signal and checking abort state before calling setState",
          "Storing fetched server payloads inside global window variables",
          "Calling setState inside render before return",
        ],
        correctIndex: 1,
        explanation:
          "Passing an AbortController signal and canceling in the effect cleanup avoids stale responses overwriting newer state.",
      },
      {
        id: "q-ra-2",
        prompt: "Why should TypeScript components enforce strict discriminated unions or explicit props instead of `any`?",
        options: [
          "It automatically minifies CSS bundles",
          "It catches mismatched state variants at compile time before runtime",
          "It disables ESLint checks across tests",
          "It prevents browser local storage access",
        ],
        correctIndex: 1,
        explanation:
          "Strict TypeScript types ensure invalid states are caught during compilation and refactoring.",
      },
      {
        id: "q-ra-3",
        prompt: "What role does `aria-expanded` play on a collapsible navigation or accordion trigger button?",
        options: [
          "Applies Tailwind CSS animations automatically",
          "Communicates whether the controlled disclosure panel is currently open to assistive technology",
          "Prevents form submission on Enter",
          "Triggers lazy image loading",
        ],
        correctIndex: 1,
        explanation:
          "Screen readers rely on `aria-expanded` to announce open vs collapsed state accurately.",
      },
      {
        id: "q-ra-4",
        prompt: "When wrapping reusable list item cards with `React.memo`, what helps preserve memoization across parent searches?",
        options: [
          "Creating inline arrow callbacks on every card in every render without need",
          "Passing stable callback references (e.g., state setters or useCallback) and primitive props",
          "Mutating arrays in place before calling setState",
          "Using random keys (`Math.random()`) on list elements",
        ],
        correctIndex: 1,
        explanation:
          "Stable keys and prop references allow `React.memo` to skip re-rendering unchanged cards.",
      },
    ],
    attempts: [],
  },
  {
    id: "asm-django-api",
    title: "Django REST Security & PostgreSQL Milestone",
    courseId: "demo-crs-fullstack-django-react",
    courseTitle: "Full Stack Development with React and Django",
    status: "available",
    durationMinutes: 20,
    passingScorePct: 75,
    scheduledLabel: "Open Now Â· Demo Evaluation",
    questions: [
      {
        id: "q-dj-1",
        prompt: "Which DRF permission check safely enforces Super Admin vs Learner API isolation?",
        options: [
          "Checking a query parameter `?role=admin` from the browser URL",
          "Enforcing server-side `BasePermission` classes inspecting verified user attributes and JWT claims",
          "Hiding buttons in React navigation only",
          "Allowing AllowAny on all admin routes behind CORS",
        ],
        correctIndex: 1,
        explanation:
          "UI visibility is never a security boundary; DRF permissions validate role access strictly on every API request.",
      },
      {
        id: "q-dj-2",
        prompt: "What happens when `ROTATE_REFRESH_TOKENS=True` and `BLACKLIST_AFTER_ROTATION=True` are configured in SimpleJWT?",
        options: [
          "Access tokens never expire",
          "Refreshing issues a new refresh token and blacklists the old refresh token against replay",
          "Passwords are stored in plaintext",
          "PostgreSQL tables are dropped automatically",
        ],
        correctIndex: 1,
        explanation:
          "Rotation + blacklisting prevents a stolen prior refresh token from being replayed after rotation.",
      },
      {
        id: "q-dj-3",
        prompt: "Why should `User.objects.create_user(...)` be used for Learner registration instead of `create_superuser`?",
        options: [
          "It hashes passwords with MD5",
          "It keeps `is_staff`, `is_superuser`, and `is_super_admin` False by default",
          "It bypasses email validation",
          "It skips database persistence",
        ],
        correctIndex: 1,
        explanation:
          "`create_user` provisions standard least-privilege accounts cleanly without administrative flags.",
      },
    ],
    attempts: [],
  },
  {
    id: "asm-aws-vpc-checkpoint",
    title: "AWS VPC & IAM Architecture Exam",
    courseId: "demo-crs-aws-architect",
    courseTitle: "AWS Solutions & Serverless Architecture",
    status: "upcoming",
    durationMinutes: 25,
    passingScorePct: 75,
    scheduledLabel: "Scheduled Dec 22, 2026",
    questions: [
      {
        id: "q-aws-1",
        prompt: "Which IAM practice enforces least privilege for microservice workloads on ECS?",
        options: [
          "Sharing root account access keys inside environment files",
          "Assigning scoped Task IAM Roles with only the specific resource actions required",
          "Granting `AdministratorAccess` to every service",
          "Disabling TLS on load balancers",
        ],
        correctIndex: 1,
        explanation:
          "Scoped ECS Task Roles eliminate static keys and constrain permissions per workload.",
      },
      {
        id: "q-aws-2",
        prompt: "Where should application database instances reside inside an enterprise AWS VPC?",
        options: [
          "Public subnets with `0.0.0.0/0` ingress",
          "Private isolated subnets accessible only from application security groups",
          "Static S3 buckets",
          "Edge CloudFront distributions",
        ],
        correctIndex: 1,
        explanation:
          "Placing RDS instances in private subnets blocks direct public internet exposure.",
      },
    ],
    attempts: [],
  },
  {
    id: "asm-python-final",
    title: "Python Programming Final Certification Exam",
    courseId: "demo-crs-python-masterclass",
    courseTitle: "Python Programming for Beginners",
    status: "completed",
    durationMinutes: 30,
    passingScorePct: 70,
    scheduledLabel: "Completed Nov 28, 2026",
    questions: [
      {
        id: "q-py-1",
        prompt: "Which standard-library decorator reduces boilerplate for immutable typed domain value objects in Python 3.12?",
        options: [
          "@staticmethod",
          "@dataclass(frozen=True)",
          "@eval",
          "@globals",
        ],
        correctIndex: 1,
        explanation:
          "`@dataclass(frozen=True)` generates `__init__`, equality, and immutability cleanly.",
      },
      {
        id: "q-py-2",
        prompt: "Why use context managers (`with open(...) as f:`) for I/O streams?",
        options: [
          "They skip file permissions",
          "They guarantee file descriptors close cleanly even if an exception is raised",
          "They convert binary files to JSON",
          "They disable garbage collection",
        ],
        correctIndex: 1,
        explanation:
          "Context managers execute `__exit__` deterministically, preventing descriptor leaks.",
      },
    ],
    attempts: [
      {
        id: "att-py-1",
        submittedAt: "2026-11-28 16:40",
        scorePct: 92,
        correctCount: 2,
        totalQuestions: 2,
        passed: true,
        selectedAnswers: { "q-py-1": 1, "q-py-2": 1 },
      },
    ],
  },
];

export const INITIAL_LEARNER_CERTIFICATES: LearnerDemoCertificate[] = [
  {
    id: "cert-demo-python-1",
    certificateCode: "HRX-CERT-2026-PY-8841",
    courseId: "demo-crs-python-masterclass",
    courseTitle: "Python Programming for Beginners",
    category: "Python Programming",
    issuedAt: "2026-11-28",
    scorePct: 92,
    status: "Verified",
  },
];

export const INITIAL_LEARNER_PURCHASES: LearnerDemoPurchase[] = [
  {
    id: "pur-1",
    orderNumber: "ORD-2026-1042",
    courseId: "demo-crs-python-masterclass",
    courseTitle: "Python Programming for Beginners",
    purchasedAt: "2026-10-18",
    amount: 499,
    currency: "INR",
    paymentMethod: "Corporate Card â€¢â€¢â€¢â€¢ 4242",
    status: "Paid",
  },
  {
    id: "pur-2",
    orderNumber: "ORD-2026-1118",
    courseId: "demo-crs-react-architecture",
    courseTitle: "React.js Frontend Development",
    purchasedAt: "2026-11-12",
    amount: 499,
    currency: "INR",
    paymentMethod: "Corporate Card â€¢â€¢â€¢â€¢ 4242",
    status: "Completed",
  },
  {
    id: "pur-3",
    orderNumber: "ORD-2026-1194",
    courseId: "demo-crs-fullstack-django-react",
    courseTitle: "Full Stack Development with React and Django",
    purchasedAt: "2026-11-26",
    amount: 699,
    currency: "INR",
    paymentMethod: "Team Voucher HRX-2026",
    status: "Completed",
  },
  {
    id: "pur-4",
    orderNumber: "ORD-2026-1231",
    courseId: "demo-crs-aws-architect",
    courseTitle: "AWS Solutions & Serverless Architecture",
    purchasedAt: "2026-12-03",
    amount: 699,
    currency: "INR",
    paymentMethod: "Corporate Card â€¢â€¢â€¢â€¢ 4242",
    status: "Paid",
  },
];

export const INITIAL_LEARNER_NOTIFICATIONS: LearnerDemoNotification[] = [
  {
    id: "notif-1",
    title: "Assessment Ready: React 19 Mastery Check",
    message: "Complete the 15-minute demo assessment for React.js Frontend Development.",
    category: "Assessment",
    timeLabel: "1 hour ago",
    read: false,
    actionPath: "/learn/assessments",
  },
  {
    id: "notif-2",
    title: "Certificate Verified: Python Programming for Beginners",
    message: "Credential HRX-CERT-2026-PY-8841 is available in your Certificates vault.",
    category: "Certificate",
    timeLabel: "Yesterday",
    read: false,
    actionPath: "/learn/certificates",
  },
  {
    id: "notif-3",
    title: "Enrolled: Cybersecurity Fundamentals",
    message: "Module 1 (OWASP API Top 10 Threat Modeling) is ready to start.",
    category: "Course",
    timeLabel: "3 days ago",
    read: true,
    actionPath: "/learn/my-learning",
  },
  {
    id: "notif-4",
    title: "Invoice Issued: ORD-2026-1231",
    message: "Receipt for AWS Solutions & Serverless Architecture is saved in Purchase History.",
    category: "Billing",
    timeLabel: "Dec 3, 2026",
    read: true,
    actionPath: "/learn/orders",
  },
];

export const DEMO_WEEKLY_LEARNING_HOURS: WeeklyLearningDay[] = [
  { day: "Mon", hours: 2.5, modulesCompleted: 2 },
  { day: "Tue", hours: 1.8, modulesCompleted: 1 },
  { day: "Wed", hours: 3.2, modulesCompleted: 3 },
  { day: "Thu", hours: 2.0, modulesCompleted: 2 },
  { day: "Fri", hours: 2.8, modulesCompleted: 2 },
  { day: "Sat", hours: 4.1, modulesCompleted: 3 },
  { day: "Sun", hours: 2.1, modulesCompleted: 1 },
];

export const DEMO_LEARNING_ACTIVITY_SERIES: LearningActivityPoint[] = [
  { label: "Wk 1", sessions: 5, minutes: 310 },
  { label: "Wk 2", sessions: 7, minutes: 440 },
  { label: "Wk 3", sessions: 6, minutes: 390 },
  { label: "Wk 4", sessions: 9, minutes: 585 },
  { label: "Wk 5", sessions: 8, minutes: 520 },
  { label: "Wk 6", sessions: 11, minutes: 690 },
];

export const INITIAL_LEARNER_PREFERENCES: LearnerProfilePreferences = {
  headline: "Full Stack & Cloud Platform Learner",
  bio: "Focusing on Python backend systems, TypeScript React architecture, and production AWS infrastructure.",
  location: "Hyderabad, IN",
  primaryTrack: "Full Stack Developer Track",
  dailyGoalMinutes: 45,
  weeklyHoursTarget: 15,
  emailDigest: true,
  assessmentReminders: true,
  autoplayNextLesson: true,
  playbackSpeed: "1.25x",
};




