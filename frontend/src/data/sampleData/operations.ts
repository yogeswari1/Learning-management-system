export type SampleOrderStatus = "paid" | "pending" | "failed" | "refunded";

export interface SampleOrderRecord {
  id: string;
  order_number: string;
  learner_name: string;
  learner_email: string;
  course_title: string;
  amount: number;
  currency: string;
  payment_method: string;
  status: SampleOrderStatus;
  created_at: string;
}

export type SampleAssessmentStatus = "published" | "draft" | "archived";

export interface SampleAssessmentRecord {
  id: string;
  title: string;
  assessment_type: "Quiz" | "Final Exam" | "Lab Check";
  course_id: string;
  course_title: string;
  questions_count: number;
  passing_score_percent: number;
  time_limit_minutes: number | null;
  attempts_count: number;
  avg_score_percent: number | null;
  status: SampleAssessmentStatus;
  updated_at: string;
}

export type SampleCertificateStatus = "issued" | "revoked" | "expired";

export interface SampleCertificateRecord {
  id: string;
  certificate_code: string;
  learner_name: string;
  learner_email: string;
  course_title: string;
  issued_at: string;
  expires_at: string | null;
  status: SampleCertificateStatus;
}

export interface SampleCertificateTemplate {
  id: string;
  name: string;
  course_scope: string;
  signatory_name: string;
  auto_issue: boolean;
  status: "active" | "inactive";
  updated_at: string;
}

export const SAMPLE_ORDERS: SampleOrderRecord[] = [
  {
    id: "sample-ord-1",
    order_number: "ORD-2026-1048",
    learner_name: "Ananya Sharma",
    learner_email: "ananya.sharma@northstar-tech.example",
    course_title: "Backend Web Development with Django",
    amount: 429,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "paid",
    created_at: "2026-12-14T11:20:00Z",
  },
  {
    id: "sample-ord-2",
    order_number: "ORD-2026-1047",
    learner_name: "Marcus Chen",
    learner_email: "marcus.chen@northstar-tech.example",
    course_title: "AWS Cloud Computing",
    amount: 549,
    currency: "INR",
    payment_method: "Enterprise Invoice",
    status: "pending",
    created_at: "2026-12-13T15:45:00Z",
  },
  {
    id: "sample-ord-3",
    order_number: "ORD-2026-1046",
    learner_name: "Daniel Brooks",
    learner_email: "daniel.brooks@meridian-fin.example",
    course_title: "AWS Cloud Computing",
    amount: 549,
    currency: "INR",
    payment_method: "ACH Wire",
    status: "paid",
    created_at: "2026-12-11T09:10:00Z",
  },
  {
    id: "sample-ord-4",
    order_number: "ORD-2026-1045",
    learner_name: "Priya Krishnan",
    learner_email: "priya.krishnan@aether-cloud.example",
    course_title: "Backend Web Development with Django",
    amount: 429,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "paid",
    created_at: "2026-12-08T14:05:00Z",
  },
  {
    id: "sample-ord-5",
    order_number: "ORD-2026-1044",
    learner_name: "Nadia Al-Mansoor",
    learner_email: "nadia.mansoor@solaris-energy.example",
    course_title: "Complete Web Development Bootcamp",
    amount: 499,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "paid",
    created_at: "2026-12-04T10:30:00Z",
  },
  {
    id: "sample-ord-6",
    order_number: "ORD-2026-1043",
    learner_name: "Liam O'Connor",
    learner_email: "liam.oconnor@meridian-fin.example",
    course_title: "Modern JavaScript & React Architecture",
    amount: 399,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "paid",
    created_at: "2026-11-29T16:15:00Z",
  },
  {
    id: "sample-ord-7",
    order_number: "ORD-2026-1042",
    learner_name: "Hannah Lindqvist",
    learner_email: "hannah.lindqvist@nordic-ops.example",
    course_title: "DevOps Engineering Fundamentals",
    amount: 499,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "refunded",
    created_at: "2026-11-25T13:00:00Z",
  },
  {
    id: "sample-ord-8",
    order_number: "ORD-2026-1041",
    learner_name: "Ethan Gallagher",
    learner_email: "ethan.gallagher@veridian-health.example",
    course_title: "Java Programming and Advanced Concepts",
    amount: 449,
    currency: "INR",
    payment_method: "ACH Wire",
    status: "failed",
    created_at: "2026-11-18T08:40:00Z",
  },
  {
    id: "sample-ord-9",
    order_number: "ORD-2026-1040",
    learner_name: "Sofia Alvarez",
    learner_email: "sofia.alvarez@veridian-health.example",
    course_title: "Modern JavaScript & React Architecture",
    amount: 399,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "paid",
    created_at: "2026-10-21T09:05:00Z",
  },
  {
    id: "sample-ord-10",
    order_number: "ORD-2026-1039",
    learner_name: "Marcus Chen",
    learner_email: "marcus.chen@northstar-tech.example",
    course_title: "DevOps Engineering Fundamentals",
    amount: 499,
    currency: "INR",
    payment_method: "Enterprise Invoice",
    status: "paid",
    created_at: "2026-10-25T10:15:00Z",
  },
  {
    id: "sample-ord-11",
    order_number: "ORD-2026-1038",
    learner_name: "Daniel Brooks",
    learner_email: "daniel.brooks@meridian-fin.example",
    course_title: "Java Programming and Advanced Concepts",
    amount: 449,
    currency: "INR",
    payment_method: "ACH Wire",
    status: "paid",
    created_at: "2026-10-14T08:05:00Z",
  },
  {
    id: "sample-ord-12",
    order_number: "ORD-2026-1037",
    learner_name: "Ananya Sharma",
    learner_email: "ananya.sharma@northstar-tech.example",
    course_title: "Complete Web Development Bootcamp",
    amount: 499,
    currency: "INR",
    payment_method: "Corporate Card",
    status: "paid",
    created_at: "2026-10-10T10:02:00Z",
  },
];

export const SAMPLE_ASSESSMENTS: SampleAssessmentRecord[] = [
  {
    id: "sample-asmt-1",
    title: "Web Development Bootcamp Capstone Exam",
    assessment_type: "Final Exam",
    course_id: "sample-crs-python-fullstack",
    course_title: "Complete Web Development Bootcamp",
    questions_count: 40,
    passing_score_percent: 80,
    time_limit_minutes: 60,
    attempts_count: 42,
    avg_score_percent: 86,
    status: "published",
    updated_at: "2026-12-12T10:00:00Z",
  },
  {
    id: "sample-asmt-2",
    title: "Python Async & API Checkpoint Quiz",
    assessment_type: "Quiz",
    course_id: "sample-crs-python-fullstack",
    course_title: "Complete Web Development Bootcamp",
    questions_count: 15,
    passing_score_percent: 75,
    time_limit_minutes: 20,
    attempts_count: 58,
    avg_score_percent: 89,
    status: "published",
    updated_at: "2026-12-09T14:20:00Z",
  },
  {
    id: "sample-asmt-3",
    title: "JVM Concurrency & Spring Architecture Exam",
    assessment_type: "Final Exam",
    course_id: "sample-crs-java",
    course_title: "Java Programming and Advanced Concepts",
    questions_count: 35,
    passing_score_percent: 75,
    time_limit_minutes: 50,
    attempts_count: 31,
    avg_score_percent: 81,
    status: "published",
    updated_at: "2026-12-06T11:30:00Z",
  },
  {
    id: "sample-asmt-4",
    title: "React Hooks & Component Testing Quiz",
    assessment_type: "Quiz",
    course_id: "sample-crs-react",
    course_title: "Modern JavaScript & React Architecture",
    questions_count: 20,
    passing_score_percent: 80,
    time_limit_minutes: 25,
    attempts_count: 47,
    avg_score_percent: 88,
    status: "published",
    updated_at: "2026-12-14T09:15:00Z",
  },
  {
    id: "sample-asmt-5",
    title: "Django REST & JWT Security Assessment",
    assessment_type: "Final Exam",
    course_id: "sample-crs-django",
    course_title: "Backend Web Development with Django",
    questions_count: 30,
    passing_score_percent: 80,
    time_limit_minutes: 45,
    attempts_count: 29,
    avg_score_percent: 84,
    status: "published",
    updated_at: "2026-12-13T16:45:00Z",
  },
  {
    id: "sample-asmt-6",
    title: "AWS VPC & IAM Boundary Lab Check",
    assessment_type: "Lab Check",
    course_id: "sample-crs-aws",
    course_title: "AWS Cloud Computing",
    questions_count: 18,
    passing_score_percent: 75,
    time_limit_minutes: 35,
    attempts_count: 0,
    avg_score_percent: null,
    status: "draft",
    updated_at: "2026-12-15T12:10:00Z",
  },
  {
    id: "sample-asmt-7",
    title: "CI/CD & Terraform Module Verification",
    assessment_type: "Final Exam",
    course_id: "sample-crs-devops",
    course_title: "DevOps Engineering Fundamentals",
    questions_count: 28,
    passing_score_percent: 75,
    time_limit_minutes: 45,
    attempts_count: 24,
    avg_score_percent: 79,
    status: "archived",
    updated_at: "2026-11-28T17:15:00Z",
  },
];

export const SAMPLE_CERTIFICATES: SampleCertificateRecord[] = [
  {
    id: "sample-cert-1",
    certificate_code: "HRX-2026-PY-8841",
    learner_name: "Ananya Sharma",
    learner_email: "ananya.sharma@northstar-tech.example",
    course_title: "Complete Web Development Bootcamp",
    issued_at: "2026-11-24T17:35:00Z",
    expires_at: "2028-11-24T17:35:00Z",
    status: "issued",
  },
  {
    id: "sample-cert-2",
    certificate_code: "HRX-2026-RC-8854",
    learner_name: "Sofia Alvarez",
    learner_email: "sofia.alvarez@veridian-health.example",
    course_title: "Modern JavaScript & React Architecture",
    issued_at: "2026-11-30T11:50:00Z",
    expires_at: "2028-11-30T11:50:00Z",
    status: "issued",
  },
  {
    id: "sample-cert-3",
    certificate_code: "HRX-2026-JV-8862",
    learner_name: "Daniel Brooks",
    learner_email: "daniel.brooks@meridian-fin.example",
    course_title: "Java Programming and Advanced Concepts",
    issued_at: "2026-12-01T15:20:00Z",
    expires_at: "2028-12-01T15:20:00Z",
    status: "issued",
  },
  {
    id: "sample-cert-4",
    certificate_code: "HRX-2026-DO-8879",
    learner_name: "Marcus Chen",
    learner_email: "marcus.chen@northstar-tech.example",
    course_title: "DevOps Engineering Fundamentals",
    issued_at: "2026-12-05T16:10:00Z",
    expires_at: "2028-12-05T16:10:00Z",
    status: "issued",
  },
  {
    id: "sample-cert-5",
    certificate_code: "HRX-2026-DO-8712",
    learner_name: "Hannah Lindqvist",
    learner_email: "hannah.lindqvist@nordic-ops.example",
    course_title: "DevOps Engineering Fundamentals",
    issued_at: "2026-10-12T09:00:00Z",
    expires_at: "2027-10-12T09:00:00Z",
    status: "revoked",
  },
  {
    id: "sample-cert-6",
    certificate_code: "HRX-2025-JV-7403",
    learner_name: "Ethan Gallagher",
    learner_email: "ethan.gallagher@veridian-health.example",
    course_title: "Java Programming and Advanced Concepts",
    issued_at: "2025-11-10T12:00:00Z",
    expires_at: "2026-11-10T12:00:00Z",
    status: "expired",
  },
];

export const SAMPLE_CERTIFICATE_TEMPLATES: SampleCertificateTemplate[] = [
  {
    id: "sample-tpl-1",
    name: "HRX Enterprise Track Completion",
    course_scope: "All Published Courses",
    signatory_name: "Chief Learning Officer, HRX LMS",
    auto_issue: true,
    status: "active",
    updated_at: "2026-12-02T10:00:00Z",
  },
  {
    id: "sample-tpl-2",
    name: "Cloud & DevOps Specialist Seal",
    course_scope: "AWS Cloud Computing Â· DevOps Engineering Fundamentals",
    signatory_name: "VP of Cloud Architecture",
    auto_issue: true,
    status: "active",
    updated_at: "2026-11-28T14:30:00Z",
  },
  {
    id: "sample-tpl-3",
    name: "Legacy Compliance Credential",
    course_scope: "Database Management",
    signatory_name: "Enterprise Governance Board",
    auto_issue: false,
    status: "inactive",
    updated_at: "2026-10-19T09:15:00Z",
  },
];

