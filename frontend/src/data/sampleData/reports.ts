import type {
  DashboardOverviewMetrics,
  DashboardTrendsResponse,
  RecentEnrollmentRecord,
  RecentTransactionRecord,
} from "@/lib/api";

export type ReportDateRange = "7d" | "30d" | "90d" | "12m";
export type ReportCategory =
  | "enrollments"
  | "completions"
  | "revenue"
  | "learners"
  | "audit";

export const SAMPLE_DASHBOARD_OVERVIEW: DashboardOverviewMetrics = {
  total_courses: 6,
  total_learners: 10,
  total_enrollments: 12,
  total_revenue: 4050,
  currency: "INR",
  updated_at: "2026-12-16T09:30:00Z",
};

export const SAMPLE_DASHBOARD_TRENDS: Record<
  "7d" | "30d" | "90d",
  DashboardTrendsResponse
> = {
  "7d": {
    range: "7d",
    currency: "INR",
    monthly_revenue: [
      { label: "Dec 10", revenue: 429 },
      { label: "Dec 11", revenue: 549 },
      { label: "Dec 12", revenue: 399 },
      { label: "Dec 13", revenue: 549 },
      { label: "Dec 14", revenue: 429 },
    ],
    enrollment_trends: [
      { label: "Dec 10", enrollments: 1 },
      { label: "Dec 11", enrollments: 2 },
      { label: "Dec 12", enrollments: 1 },
      { label: "Dec 13", enrollments: 2 },
      { label: "Dec 14", enrollments: 3 },
    ],
  },
  "30d": {
    range: "30d",
    currency: "INR",
    monthly_revenue: [
      { label: "Wk 1", revenue: 499 },
      { label: "Wk 2", revenue: 848 },
      { label: "Wk 3", revenue: 978 },
      { label: "Wk 4", revenue: 978 },
    ],
    enrollment_trends: [
      { label: "Wk 1", enrollments: 2 },
      { label: "Wk 2", enrollments: 3 },
      { label: "Wk 3", enrollments: 3 },
      { label: "Wk 4", enrollments: 4 },
    ],
  },
  "90d": {
    range: "90d",
    currency: "INR",
    monthly_revenue: [
      { label: "Oct", revenue: 1846 },
      { label: "Nov", revenue: 1297 },
      { label: "Dec", revenue: 1956 },
    ],
    enrollment_trends: [
      { label: "Oct", enrollments: 4 },
      { label: "Nov", enrollments: 5 },
      { label: "Dec", enrollments: 3 },
    ],
  },
};

export const SAMPLE_RECENT_ENROLLMENTS: RecentEnrollmentRecord[] = [
  {
    id: "sample-enr-7",
    learner_name: "Marcus Chen",
    learner_email: "marcus.chen@northstar-tech.example",
    course_title: "AWS Cloud Computing",
    status: "active",
    enrolled_at: "2026-12-06T09:00:00Z",
  },
  {
    id: "sample-enr-4",
    learner_name: "Daniel Brooks",
    learner_email: "daniel.brooks@meridian-fin.example",
    course_title: "AWS Cloud Computing",
    status: "active",
    enrolled_at: "2026-12-03T12:10:00Z",
  },
  {
    id: "sample-enr-2",
    learner_name: "Ananya Sharma",
    learner_email: "ananya.sharma@northstar-tech.example",
    course_title: "Backend Web Development with Django",
    status: "active",
    enrolled_at: "2026-11-28T09:30:00Z",
  },
  {
    id: "sample-enr-10",
    learner_name: "Nadia Al-Mansoor",
    learner_email: "nadia.mansoor@solaris-energy.example",
    course_title: "Complete Web Development Bootcamp",
    status: "active",
    enrolled_at: "2026-11-14T11:20:00Z",
  },
  {
    id: "sample-enr-6",
    learner_name: "Marcus Chen",
    learner_email: "marcus.chen@northstar-tech.example",
    course_title: "DevOps Engineering Fundamentals",
    status: "completed",
    enrolled_at: "2026-10-25T10:15:00Z",
  },
];

export const SAMPLE_RECENT_TRANSACTIONS: RecentTransactionRecord[] = [
  {
    id: "sample-ord-1",
    order_number: "ORD-2026-1048",
    learner_name: "Ananya Sharma",
    course_title: "Backend Web Development with Django",
    amount: 429,
    currency: "INR",
    status: "paid",
    created_at: "2026-12-14T11:20:00Z",
  },
  {
    id: "sample-ord-2",
    order_number: "ORD-2026-1047",
    learner_name: "Marcus Chen",
    course_title: "AWS Cloud Computing",
    amount: 549,
    currency: "INR",
    status: "pending",
    created_at: "2026-12-13T15:45:00Z",
  },
  {
    id: "sample-ord-3",
    order_number: "ORD-2026-1046",
    learner_name: "Daniel Brooks",
    course_title: "AWS Cloud Computing",
    amount: 549,
    currency: "INR",
    status: "paid",
    created_at: "2026-12-11T09:10:00Z",
  },
  {
    id: "sample-ord-4",
    order_number: "ORD-2026-1045",
    learner_name: "Priya Krishnan",
    course_title: "Backend Web Development with Django",
    amount: 429,
    currency: "INR",
    status: "paid",
    created_at: "2026-12-08T14:05:00Z",
  },
  {
    id: "sample-ord-5",
    order_number: "ORD-2026-1044",
    learner_name: "Nadia Al-Mansoor",
    course_title: "Complete Web Development Bootcamp",
    amount: 499,
    currency: "INR",
    status: "paid",
    created_at: "2026-12-04T10:30:00Z",
  },
];

export interface SampleReportSeriesPoint {
  label: string;
  primaryValue: number;
  secondaryValue: number;
}

export interface SampleReportTableRow {
  id: string;
  courseTitle?: string;
  cells: string[];
}

export interface SampleCoursePerformanceRow {
  courseTitle: string;
  enrolled: number;
  completed: number;
  completionRate: number;
  revenue: number;
}

export const SAMPLE_COURSE_PERFORMANCE: SampleCoursePerformanceRow[] = [
  {
    courseTitle: "Complete Web Development Bootcamp",
    enrolled: 2,
    completed: 1,
    completionRate: 50,
    revenue: 998,
  },
  {
    courseTitle: "Backend Web Development with Django",
    enrolled: 2,
    completed: 0,
    completionRate: 81,
    revenue: 858,
  },
  {
    courseTitle: "Modern JavaScript & React Architecture",
    enrolled: 2,
    completed: 1,
    completionRate: 77,
    revenue: 798,
  },
  {
    courseTitle: "Java Programming and Advanced Concepts",
    enrolled: 2,
    completed: 1,
    completionRate: 61,
    revenue: 449,
  },
  {
    courseTitle: "AWS Cloud Computing",
    enrolled: 2,
    completed: 0,
    completionRate: 54,
    revenue: 549,
  },
  {
    courseTitle: "DevOps Engineering Fundamentals",
    enrolled: 2,
    completed: 1,
    completionRate: 58,
    revenue: 499,
  },
];

export const SAMPLE_REPORT_SERIES: Record<
  ReportCategory,
  Record<ReportDateRange, SampleReportSeriesPoint[]>
> = {
  enrollments: {
    "7d": [
      { label: "Dec 10", primaryValue: 1, secondaryValue: 1 },
      { label: "Dec 11", primaryValue: 2, secondaryValue: 1 },
      { label: "Dec 12", primaryValue: 1, secondaryValue: 1 },
      { label: "Dec 13", primaryValue: 2, secondaryValue: 2 },
      { label: "Dec 14", primaryValue: 3, secondaryValue: 2 },
    ],
    "30d": [
      { label: "Wk 1", primaryValue: 2, secondaryValue: 1 },
      { label: "Wk 2", primaryValue: 3, secondaryValue: 2 },
      { label: "Wk 3", primaryValue: 3, secondaryValue: 2 },
      { label: "Wk 4", primaryValue: 4, secondaryValue: 3 },
    ],
    "90d": [
      { label: "Oct", primaryValue: 4, secondaryValue: 2 },
      { label: "Nov", primaryValue: 5, secondaryValue: 3 },
      { label: "Dec", primaryValue: 3, secondaryValue: 2 },
    ],
    "12m": [
      { label: "Q1", primaryValue: 6, secondaryValue: 4 },
      { label: "Q2", primaryValue: 9, secondaryValue: 6 },
      { label: "Q3", primaryValue: 11, secondaryValue: 8 },
      { label: "Q4", primaryValue: 12, secondaryValue: 9 },
    ],
  },
  completions: {
    "7d": [
      { label: "Dec 10", primaryValue: 74, secondaryValue: 68 },
      { label: "Dec 11", primaryValue: 78, secondaryValue: 70 },
      { label: "Dec 12", primaryValue: 80, secondaryValue: 72 },
      { label: "Dec 13", primaryValue: 82, secondaryValue: 74 },
      { label: "Dec 14", primaryValue: 85, secondaryValue: 75 },
    ],
    "30d": [
      { label: "Wk 1", primaryValue: 66, secondaryValue: 60 },
      { label: "Wk 2", primaryValue: 72, secondaryValue: 65 },
      { label: "Wk 3", primaryValue: 79, secondaryValue: 70 },
      { label: "Wk 4", primaryValue: 84, secondaryValue: 74 },
    ],
    "90d": [
      { label: "Oct", primaryValue: 64, secondaryValue: 58 },
      { label: "Nov", primaryValue: 76, secondaryValue: 69 },
      { label: "Dec", primaryValue: 84, secondaryValue: 74 },
    ],
    "12m": [
      { label: "Q1", primaryValue: 59, secondaryValue: 52 },
      { label: "Q2", primaryValue: 68, secondaryValue: 60 },
      { label: "Q3", primaryValue: 75, secondaryValue: 67 },
      { label: "Q4", primaryValue: 84, secondaryValue: 74 },
    ],
  },
  revenue: {
    "7d": [
      { label: "Dec 10", primaryValue: 429, secondaryValue: 399 },
      { label: "Dec 11", primaryValue: 549, secondaryValue: 449 },
      { label: "Dec 12", primaryValue: 399, secondaryValue: 429 },
      { label: "Dec 13", primaryValue: 549, secondaryValue: 499 },
      { label: "Dec 14", primaryValue: 429, secondaryValue: 399 },
    ],
    "30d": [
      { label: "Wk 1", primaryValue: 499, secondaryValue: 429 },
      { label: "Wk 2", primaryValue: 848, secondaryValue: 640 },
      { label: "Wk 3", primaryValue: 978, secondaryValue: 790 },
      { label: "Wk 4", primaryValue: 978, secondaryValue: 850 },
    ],
    "90d": [
      { label: "Oct", primaryValue: 1846, secondaryValue: 1450 },
      { label: "Nov", primaryValue: 1297, secondaryValue: 1180 },
      { label: "Dec", primaryValue: 1956, secondaryValue: 1620 },
    ],
    "12m": [
      { label: "Q1", primaryValue: 2680, secondaryValue: 2100 },
      { label: "Q2", primaryValue: 3420, secondaryValue: 2890 },
      { label: "Q3", primaryValue: 4190, secondaryValue: 3560 },
      { label: "Q4", primaryValue: 5099, secondaryValue: 4250 },
    ],
  },
  learners: {
    "7d": [
      { label: "Dec 10", primaryValue: 6, secondaryValue: 5 },
      { label: "Dec 11", primaryValue: 7, secondaryValue: 5 },
      { label: "Dec 12", primaryValue: 7, secondaryValue: 6 },
      { label: "Dec 13", primaryValue: 8, secondaryValue: 6 },
      { label: "Dec 14", primaryValue: 8, secondaryValue: 7 },
    ],
    "30d": [
      { label: "Wk 1", primaryValue: 5, secondaryValue: 4 },
      { label: "Wk 2", primaryValue: 6, secondaryValue: 5 },
      { label: "Wk 3", primaryValue: 7, secondaryValue: 6 },
      { label: "Wk 4", primaryValue: 8, secondaryValue: 7 },
    ],
    "90d": [
      { label: "Oct", primaryValue: 4, secondaryValue: 3 },
      { label: "Nov", primaryValue: 7, secondaryValue: 5 },
      { label: "Dec", primaryValue: 8, secondaryValue: 7 },
    ],
    "12m": [
      { label: "Q1", primaryValue: 4, secondaryValue: 3 },
      { label: "Q2", primaryValue: 6, secondaryValue: 4 },
      { label: "Q3", primaryValue: 8, secondaryValue: 6 },
      { label: "Q4", primaryValue: 10, secondaryValue: 8 },
    ],
  },
  audit: {
    "7d": [
      { label: "Dec 10", primaryValue: 8, secondaryValue: 8 },
      { label: "Dec 11", primaryValue: 11, secondaryValue: 11 },
      { label: "Dec 12", primaryValue: 9, secondaryValue: 9 },
      { label: "Dec 13", primaryValue: 14, secondaryValue: 14 },
      { label: "Dec 14", primaryValue: 12, secondaryValue: 12 },
    ],
    "30d": [
      { label: "Wk 1", primaryValue: 18, secondaryValue: 18 },
      { label: "Wk 2", primaryValue: 24, secondaryValue: 24 },
      { label: "Wk 3", primaryValue: 21, secondaryValue: 21 },
      { label: "Wk 4", primaryValue: 29, secondaryValue: 29 },
    ],
    "90d": [
      { label: "Oct", primaryValue: 38, secondaryValue: 38 },
      { label: "Nov", primaryValue: 44, secondaryValue: 44 },
      { label: "Dec", primaryValue: 52, secondaryValue: 52 },
    ],
    "12m": [
      { label: "Q1", primaryValue: 62, secondaryValue: 62 },
      { label: "Q2", primaryValue: 88, secondaryValue: 88 },
      { label: "Q3", primaryValue: 110, secondaryValue: 110 },
      { label: "Q4", primaryValue: 134, secondaryValue: 134 },
    ],
  },
};

export const SAMPLE_REPORT_ROWS: Record<
  ReportCategory,
  SampleReportTableRow[]
> = {
  enrollments: [
    {
      id: "rep-enr-1",
      courseTitle: "Complete Web Development Bootcamp",
      cells: [
        "Ananya Sharma",
        "Complete Web Development Bootcamp",
        "Programming",
        "100%",
        "Completed",
        "Oct 10, 2026",
      ],
    },
    {
      id: "rep-enr-2",
      courseTitle: "Backend Web Development with Django",
      cells: [
        "Priya Krishnan",
        "Backend Web Development with Django",
        "Web Development",
        "84%",
        "Active",
        "Nov 04, 2026",
      ],
    },
    {
      id: "rep-enr-3",
      courseTitle: "AWS Cloud Computing",
      cells: [
        "Marcus Chen",
        "AWS Cloud Computing",
        "Cloud Computing",
        "62%",
        "Active",
        "Dec 06, 2026",
      ],
    },
    {
      id: "rep-enr-4",
      courseTitle: "Modern JavaScript & React Architecture",
      cells: [
        "Sofia Alvarez",
        "Modern JavaScript & React Architecture",
        "Web Development",
        "100%",
        "Completed",
        "Oct 21, 2026",
      ],
    },
  ],
  completions: SAMPLE_COURSE_PERFORMANCE.map((row, idx) => ({
    id: `rep-comp-${idx + 1}`,
    courseTitle: row.courseTitle,
    cells: [
      row.courseTitle,
      String(row.enrolled),
      String(row.completed),
      `${row.completionRate}%`,
      "84%",
      "Dec 15, 2026",
    ],
  })),
  revenue: [
    {
      id: "rep-rev-1",
      courseTitle: "Complete Web Development Bootcamp",
      cells: [
        "ORD-2026-1037",
        "Complete Web Development Bootcamp",
        "2",
        "₹998",
        "₹0",
        "₹998",
      ],
    },
    {
      id: "rep-rev-2",
      courseTitle: "Backend Web Development with Django",
      cells: [
        "ORD-2026-1048",
        "Backend Web Development with Django",
        "2",
        "₹858",
        "₹0",
        "₹858",
      ],
    },
    {
      id: "rep-rev-3",
      courseTitle: "Modern JavaScript & React Architecture",
      cells: [
        "ORD-2026-1043",
        "Modern JavaScript & React Architecture",
        "2",
        "₹798",
        "₹0",
        "₹798",
      ],
    },
    {
      id: "rep-rev-4",
      courseTitle: "DevOps Engineering Fundamentals",
      cells: [
        "ORD-2026-1042",
        "DevOps Engineering Fundamentals",
        "2",
        "₹998",
        "₹499",
        "₹499",
      ],
    },
  ],
  learners: [
    {
      id: "rep-lrn-1",
      courseTitle: "Complete Web Development Bootcamp",
      cells: [
        "Ananya Sharma",
        "Northstar Systems",
        "2",
        "1",
        "Active",
        "Dec 15, 2026",
      ],
    },
    {
      id: "rep-lrn-2",
      courseTitle: "Java Programming and Advanced Concepts",
      cells: [
        "Daniel Brooks",
        "Meridian Financial",
        "2",
        "1",
        "Active",
        "Dec 15, 2026",
      ],
    },
    {
      id: "rep-lrn-3",
      courseTitle: "DevOps Engineering Fundamentals",
      cells: [
        "Marcus Chen",
        "Northstar Systems",
        "2",
        "1",
        "Active",
        "Dec 16, 2026",
      ],
    },
    {
      id: "rep-lrn-4",
      courseTitle: "Modern JavaScript & React Architecture",
      cells: [
        "Sofia Alvarez",
        "Veridian Health",
        "1",
        "1",
        "Active",
        "Dec 14, 2026",
      ],
    },
  ],
  audit: [
    {
      id: "rep-aud-1",
      courseTitle: "Backend Web Development with Django",
      cells: [
        "Dec 15, 2026",
        "Super Admin",
        "course.published",
        "Backend Web Development with Django",
        "127.0.0.1",
        "Allowed",
      ],
    },
    {
      id: "rep-aud-2",
      courseTitle: "AWS Cloud Computing",
      cells: [
        "Dec 13, 2026",
        "Super Admin",
        "enrollment.created",
        "Marcus Chen -> AWS Cloud Computing",
        "127.0.0.1",
        "Allowed",
      ],
    },
    {
      id: "rep-aud-3",
      courseTitle: "DevOps Engineering Fundamentals",
      cells: [
        "Dec 01, 2026",
        "Super Admin",
        "learner.suspended",
        "Hannah Lindqvist",
        "127.0.0.1",
        "Allowed",
      ],
    },
  ],
};


