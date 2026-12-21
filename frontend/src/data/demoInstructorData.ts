import type {
  InstructorActivityItem,
  InstructorAnnouncementItem,
  InstructorAssessmentItem,
  InstructorAssignmentItem,
  InstructorCourseRecord,
  InstructorDashboardPayload,
  InstructorMonthlyRevenueItem,
  InstructorProfileRecord,
  InstructorQuestionItem,
  InstructorReviewItem,
  InstructorRevenueTransactionItem,
  InstructorStudentEnrollmentItem,
} from "@/lib/instructors-api";

export interface DemoInstructorPortalData {
  profile: InstructorProfileRecord;
  courses: InstructorCourseRecord[];
  students: InstructorStudentEnrollmentItem[];
  reviews: InstructorReviewItem[];
  activities: InstructorActivityItem[];
  questions: InstructorQuestionItem[];
  announcements: DemoInstructorAnnouncementItem[];
  assignments: InstructorAssignmentItem[];
  assessments: InstructorAssessmentItem[];
  bundles: DemoInstructorCourseBundle[];
  conversations: DemoInstructorConversation[];
  coupons: DemoInstructorCoupon[];
  traffic: DemoInstructorTrafficData;
  learningSessions: DemoInstructorLearningSession[];
}

export interface DemoInstructorAnnouncementItem extends InstructorAnnouncementItem {
  status?: "published" | "archived";
}

export interface DemoInstructorCourseBundle {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  price: number;
  courseIds: string[];
  status: "draft" | "published";
  createdAt: string;
  updatedAt: string;
}

export interface DemoInstructorMessage {
  id: string;
  sender: "student" | "instructor";
  body: string;
  createdAt: string;
}

export interface DemoInstructorConversation {
  id: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  studentEmail: string;
  unreadCount: number;
  messages: DemoInstructorMessage[];
}

export interface DemoInstructorCoupon {
  id: string;
  code: string;
  courseIds: string[];
  discountType: "percentage" | "fixed";
  discountValue: number;
  validFrom: string;
  validUntil: string;
  status: "active" | "scheduled" | "expired";
  createdAt: string;
}

export interface DemoInstructorTrafficData {
  uniqueVisitors: number;
  wishlistAdds: Array<{ courseId: string; count: number }>;
  courseViews: Array<{ courseId: string; views: number }>;
  sources: Array<{ source: string; visits: number }>;
}

export interface DemoInstructorLearningSession {
  id: string;
  courseId: string;
  learnerName: string;
  learnerEmail: string;
  date: string;
  durationMinutes: number;
  lessonsCompleted: number;
}

const instructorId = "demo-instructor-alex";

const initialCourses: InstructorCourseRecord[] = [
  {
    id: "demo-inst-course-web",
    title: "Modern Web Development: HTML, CSS & JavaScript",
    subtitle: "Build responsive, accessible websites from the ground up",
    description:
      "Learn semantic HTML, modern CSS layouts, JavaScript fundamentals, browser APIs, and accessible responsive design by building real portfolio projects.",
    domain: "Web Development",
    category: "Web Development",
    level: "Beginner",
    thumbnail_url:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=960&q=80",
    price: 49,
    currency: "INR",
    duration_label: "18 hours",
    learning_outcomes: ["Build responsive pages", "Write modern JavaScript", "Ship an accessible portfolio"],
    status: "published",
    review_notes: "",
    submitted_at: "2026-05-04T10:00:00Z",
    reviewed_at: "2026-05-12T14:00:00Z",
    published_at: "2026-05-14T09:00:00Z",
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-04-22T09:00:00Z",
    updated_at: "2026-05-14T09:00:00Z",
  },
  {
    id: "demo-inst-course-python",
    title: "Python Programming for Practical Automation",
    subtitle: "Automate everyday work with clean, tested Python",
    description:
      "Progress from Python essentials to files, APIs, data processing, reusable modules, and reliable automation scripts with hands-on exercises.",
    domain: "Programming",
    category: "Python Programming",
    level: "Beginner",
    thumbnail_url:
      "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=960&q=80",
    price: 59,
    currency: "INR",
    duration_label: "16 hours",
    learning_outcomes: ["Write reusable Python", "Automate file workflows", "Test scripts with pytest"],
    status: "published",
    review_notes: "",
    submitted_at: "2026-05-18T10:00:00Z",
    reviewed_at: "2026-05-25T14:00:00Z",
    published_at: "2026-05-28T09:00:00Z",
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-05-08T09:00:00Z",
    updated_at: "2026-05-28T09:00:00Z",
  },
  {
    id: "demo-inst-course-java",
    title: "Java Foundations and Object-Oriented Design",
    subtitle: "Master core Java through small, well-structured applications",
    description:
      "Practice Java syntax, collections, object-oriented design, exception handling, and unit testing while building maintainable console applications.",
    domain: "Programming",
    category: "Java Development",
    level: "Beginner",
    thumbnail_url:
      "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=960&q=80",
    price: 69,
    currency: "INR",
    duration_label: "14 hours",
    learning_outcomes: ["Use Java collections", "Model domain objects", "Write unit tests"],
    status: "draft",
    review_notes: "",
    submitted_at: null,
    reviewed_at: null,
    published_at: null,
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-11-18T09:00:00Z",
    updated_at: "2026-12-10T09:00:00Z",
  },
  {
    id: "demo-inst-course-react",
    title: "React and TypeScript: Full-Stack Project Studio",
    subtitle: "Create a production-minded app with React and APIs",
    description:
      "Build a typed React application, connect it to REST endpoints, manage forms and state, and deliver a polished full-stack project with practical patterns.",
    domain: "Software Development",
    category: "React & Full Stack",
    level: "Intermediate",
    thumbnail_url:
      "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=960&q=80",
    price: 89,
    currency: "INR",
    duration_label: "22 hours",
    learning_outcomes: ["Build typed React features", "Integrate REST APIs", "Deploy a complete project"],
    status: "under_review",
    review_notes: "Reviewing the final project brief and accessibility checklist.",
    submitted_at: "2026-12-03T10:00:00Z",
    reviewed_at: null,
    published_at: null,
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-10-28T09:00:00Z",
    updated_at: "2026-12-03T10:00:00Z",
  },
  {
    id: "demo-inst-course-data",
    title: "Applied Data Science with Python and SQL",
    subtitle: "Turn raw data into clear, defensible insights",
    description:
      "Explore practical data cleaning, SQL analysis, visualization, feature engineering, and model evaluation using realistic business datasets.",
    domain: "Data & Analytics",
    category: "Data Science",
    level: "Intermediate",
    thumbnail_url:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=960&q=80",
    price: 79,
    currency: "INR",
    duration_label: "20 hours",
    learning_outcomes: ["Query data with SQL", "Prepare datasets in Python", "Explain model results"],
    status: "published",
    review_notes: "",
    submitted_at: "2026-07-10T10:00:00Z",
    reviewed_at: "2026-07-17T14:00:00Z",
    published_at: "2026-07-20T09:00:00Z",
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-06-22T09:00:00Z",
    updated_at: "2026-07-20T09:00:00Z",
  },
  {
    id: "demo-inst-course-cloud",
    title: "Cloud Computing Essentials: AWS Architecture",
    subtitle: "Design secure, resilient cloud workloads",
    description:
      "Understand cloud networking, identity, storage, compute, monitoring, cost controls, and architecture trade-offs through guided AWS design labs.",
    domain: "Cloud & Infrastructure",
    category: "Cloud Computing",
    level: "Intermediate",
    thumbnail_url:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=960&q=80",
    price: 99,
    currency: "INR",
    duration_label: "19 hours",
    learning_outcomes: ["Design cloud networks", "Apply least-privilege access", "Estimate service costs"],
    status: "published",
    review_notes: "",
    submitted_at: "2026-08-03T10:00:00Z",
    reviewed_at: "2026-08-11T14:00:00Z",
    published_at: "2026-08-14T09:00:00Z",
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-07-18T09:00:00Z",
    updated_at: "2026-08-14T09:00:00Z",
  },
  {
    id: "demo-inst-course-devops",
    title: "DevOps Delivery with Docker, CI/CD and Kubernetes",
    subtitle: "Make software delivery repeatable and observable",
    description:
      "Build container images, automate quality gates, deploy services, and learn the fundamentals of orchestration, rollout safety, and operational feedback.",
    domain: "Cloud & Infrastructure",
    category: "DevOps",
    level: "Advanced",
    thumbnail_url:
      "https://images.unsplash.com/photo-1667372393119-3d4c48d07fc9?auto=format&fit=crop&w=960&q=80",
    price: 89,
    currency: "INR",
    duration_label: "21 hours",
    learning_outcomes: ["Build container pipelines", "Deploy with Kubernetes", "Monitor service health"],
    status: "submitted",
    review_notes: "",
    submitted_at: "2026-12-14T10:00:00Z",
    reviewed_at: null,
    published_at: null,
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-11-04T09:00:00Z",
    updated_at: "2026-12-14T10:00:00Z",
  },
  {
    id: "demo-inst-course-ux",
    title: "UI/UX Design Systems with Figma",
    subtitle: "Design consistent interfaces from research to prototype",
    description:
      "Learn user flows, wireframing, visual hierarchy, reusable design components, prototyping, and developer handoff with a practical Figma case study.",
    domain: "Design",
    category: "UI/UX Design",
    level: "Beginner",
    thumbnail_url:
      "https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=960&q=80",
    price: 59,
    currency: "INR",
    duration_label: "12 hours",
    learning_outcomes: ["Map user journeys", "Build reusable components", "Prototype interface flows"],
    status: "rejected",
    review_notes: "Please add a complete mobile interaction prototype before resubmitting.",
    submitted_at: "2026-10-02T10:00:00Z",
    reviewed_at: "2026-10-07T14:00:00Z",
    published_at: null,
    instructor_name: "Alex Morgan",
    instructor_email: "alex.morgan@hrx-demo.test",
    sections: [],
    assessments: [],
    assignments: [],
    enrollments_count: 0,
    average_rating: null,
    reviews_count: 0,
    created_at: "2026-09-10T09:00:00Z",
    updated_at: "2026-10-07T14:00:00Z",
  },
];

const initialStudents: InstructorStudentEnrollmentItem[] = [
  { id: "demo-enr-001", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", learner_name: "Maya Patel", learner_email: "maya.patel@example.test", progress_pct: 82, amount_paid: 49, status: "active", created_at: "2026-12-14T09:10:00Z" },
  { id: "demo-enr-002", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", learner_name: "Ethan Brooks", learner_email: "ethan.brooks@example.test", progress_pct: 100, amount_paid: 59, status: "completed", created_at: "2026-12-12T13:40:00Z" },
  { id: "demo-enr-003", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", learner_name: "Priya Nair", learner_email: "priya.nair@example.test", progress_pct: 46, amount_paid: 79, status: "active", created_at: "2026-12-10T08:30:00Z" },
  { id: "demo-enr-004", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", learner_name: "Noah Williams", learner_email: "noah.williams@example.test", progress_pct: 68, amount_paid: 99, status: "active", created_at: "2026-12-08T15:15:00Z" },
  { id: "demo-enr-005", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", learner_name: "Sofia Chen", learner_email: "sofia.chen@example.test", progress_pct: 59, amount_paid: 49, status: "active", created_at: "2026-12-05T11:25:00Z" },
  { id: "demo-enr-006", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", learner_name: "Lucas Martin", learner_email: "lucas.martin@example.test", progress_pct: 91, amount_paid: 59, status: "active", created_at: "2026-11-29T10:05:00Z" },
  { id: "demo-enr-007", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", learner_name: "Amara Okafor", learner_email: "amara.okafor@example.test", progress_pct: 100, amount_paid: 79, status: "completed", created_at: "2026-11-24T17:20:00Z" },
  { id: "demo-enr-008", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", learner_name: "Oliver James", learner_email: "oliver.james@example.test", progress_pct: 37, amount_paid: 99, status: "active", created_at: "2026-11-18T09:45:00Z" },
  { id: "demo-enr-009", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", learner_name: "Ava Rodriguez", learner_email: "ava.rodriguez@example.test", progress_pct: 100, amount_paid: 49, status: "completed", created_at: "2026-11-12T14:00:00Z" },
  { id: "demo-enr-010", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", learner_name: "Maya Patel", learner_email: "maya.patel@example.test", progress_pct: 34, amount_paid: 59, status: "active", created_at: "2026-10-30T12:15:00Z" },
  { id: "demo-enr-011", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", learner_name: "Gabriel Silva", learner_email: "gabriel.silva@example.test", progress_pct: 73, amount_paid: 79, status: "active", created_at: "2026-10-21T16:30:00Z" },
  { id: "demo-enr-012", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", learner_name: "Zara Ahmed", learner_email: "zara.ahmed@example.test", progress_pct: 100, amount_paid: 99, status: "completed", created_at: "2026-10-06T09:20:00Z" },
  { id: "demo-enr-013", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", learner_name: "Henry Wilson", learner_email: "henry.wilson@example.test", progress_pct: 26, amount_paid: 49, status: "active", created_at: "2026-09-27T13:10:00Z" },
  { id: "demo-enr-014", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", learner_name: "Isabella Garcia", learner_email: "isabella.garcia@example.test", progress_pct: 64, amount_paid: 59, status: "active", created_at: "2026-09-10T10:50:00Z" },
  { id: "demo-enr-015", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", learner_name: "Daniel Kim", learner_email: "daniel.kim@example.test", progress_pct: 18, amount_paid: 79, status: "active", created_at: "2026-08-26T08:40:00Z" },
  { id: "demo-enr-016", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", learner_name: "Leila Haddad", learner_email: "leila.haddad@example.test", progress_pct: 52, amount_paid: 99, status: "active", created_at: "2026-08-11T15:35:00Z" },
  { id: "demo-enr-017", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", learner_name: "Mateo Torres", learner_email: "mateo.torres@example.test", progress_pct: 100, amount_paid: 49, status: "completed", created_at: "2026-07-28T11:00:00Z" },
  { id: "demo-enr-018", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", learner_name: "Priya Nair", learner_email: "priya.nair@example.test", progress_pct: 81, amount_paid: 99, status: "active", created_at: "2026-07-09T14:25:00Z" },
];

const initialReviews: InstructorReviewItem[] = [
  { id: "demo-review-web-1", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", reviewer_name: "Maya Patel", rating: 5, comment: "Clear explanations and the portfolio project helped everything click.", created_at: "2026-12-15T10:00:00Z" },
  { id: "demo-review-web-2", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", reviewer_name: "Sofia Chen", rating: 4, comment: "Great practical examples. I would love one more section on CSS animation.", created_at: "2026-12-07T10:00:00Z" },
  { id: "demo-review-web-3", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", reviewer_name: "Ava Rodriguez", rating: 5, comment: "The accessibility guidance made my final site much stronger.", created_at: "2026-11-20T10:00:00Z" },
  { id: "demo-review-web-4", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", reviewer_name: "Henry Wilson", rating: 5, comment: "A welcoming and well-paced introduction to the web.", created_at: "2026-10-28T10:00:00Z" },
  { id: "demo-review-python-1", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", reviewer_name: "Ethan Brooks", rating: 5, comment: "I automated a repetitive report at work before finishing the course.", created_at: "2026-12-13T10:00:00Z" },
  { id: "demo-review-python-2", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", reviewer_name: "Lucas Martin", rating: 5, comment: "Excellent examples of testing and handling messy input data.", created_at: "2026-12-01T10:00:00Z" },
  { id: "demo-review-python-3", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", reviewer_name: "Isabella Garcia", rating: 4, comment: "Very useful course with a solid progression from basics to APIs.", created_at: "2026-10-19T10:00:00Z" },
  { id: "demo-review-python-4", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", reviewer_name: "Maya Patel", rating: 5, comment: "The small exercises made it easy to practice every concept.", created_at: "2026-09-22T10:00:00Z" },
  { id: "demo-review-data-1", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", reviewer_name: "Priya Nair", rating: 5, comment: "Loved the end-to-end case study and careful model evaluation.", created_at: "2026-12-11T10:00:00Z" },
  { id: "demo-review-data-2", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", reviewer_name: "Amara Okafor", rating: 5, comment: "A practical, thoughtful introduction to working with real datasets.", created_at: "2026-11-28T10:00:00Z" },
  { id: "demo-review-data-3", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", reviewer_name: "Gabriel Silva", rating: 4, comment: "Strong content and clear SQL demonstrations.", created_at: "2026-11-03T10:00:00Z" },
  { id: "demo-review-data-4", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", reviewer_name: "Daniel Kim", rating: 5, comment: "The interpretation lessons were just as valuable as the coding.", created_at: "2026-09-26T10:00:00Z" },
  { id: "demo-review-cloud-1", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", reviewer_name: "Noah Williams", rating: 5, comment: "The architecture diagrams and cost scenarios are excellent.", created_at: "2026-12-09T10:00:00Z" },
  { id: "demo-review-cloud-2", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", reviewer_name: "Oliver James", rating: 4, comment: "Good cloud fundamentals with useful security reminders.", created_at: "2026-11-24T10:00:00Z" },
  { id: "demo-review-cloud-3", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", reviewer_name: "Zara Ahmed", rating: 5, comment: "A practical guide to designing reliable cloud services.", created_at: "2026-10-21T10:00:00Z" },
  { id: "demo-review-cloud-4", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", reviewer_name: "Leila Haddad", rating: 5, comment: "Clear lessons and realistic deployment trade-offs.", created_at: "2026-08-30T10:00:00Z" },
];

function makeSections(course: InstructorCourseRecord): InstructorCourseRecord["sections"] {
  return [
    {
      id: `${course.id}-section-foundations`,
      course: course.id,
      title: "Foundations and Core Concepts",
      order_index: 1,
      lectures: [
        {
          id: `${course.id}-lecture-overview`,
          section: `${course.id}-section-foundations`,
          title: `Course roadmap: ${course.category}`,
          lecture_type: "video",
          video_url: "https://example.test/demo-course-introduction",
          duration_minutes: 12,
          resource_title: "",
          resource_url: "",
          content_summary: `An introduction to the key ideas in ${course.title}.`,
          is_free_preview: true,
          order_index: 1,
          created_at: course.created_at,
          updated_at: course.updated_at,
        },
        {
          id: `${course.id}-lecture-first-project`,
          section: `${course.id}-section-foundations`,
          title: "Set up your first guided project",
          lecture_type: "article",
          video_url: "",
          duration_minutes: 18,
          resource_title: "Project starter notes",
          resource_url: "",
          content_summary: "Prepare the tools and workspace for the course exercises.",
          is_free_preview: false,
          order_index: 2,
          created_at: course.created_at,
          updated_at: course.updated_at,
        },
      ],
    },
    {
      id: `${course.id}-section-practice`,
      course: course.id,
      title: "Applied Practice and Portfolio Project",
      order_index: 2,
      lectures: [
        {
          id: `${course.id}-lecture-capstone`,
          section: `${course.id}-section-practice`,
          title: "Build and review the capstone",
          lecture_type: "video",
          video_url: "https://example.test/demo-capstone-walkthrough",
          duration_minutes: 32,
          resource_title: "",
          resource_url: "",
          content_summary: "Apply the course methods to a realistic portfolio project.",
          is_free_preview: false,
          order_index: 1,
          created_at: course.created_at,
          updated_at: course.updated_at,
        },
      ],
    },
  ];
}

export function createInitialDemoInstructorData(): DemoInstructorPortalData {
  const profile: InstructorProfileRecord = {
    id: "demo-instructor-profile-alex",
    user_id: instructorId,
    email: "alex.morgan@hrx-demo.test",
    full_name: "Alex Morgan",
    profile_image_url:
      "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&h=320&q=80",
    status: "active",
    headline: "Full Stack Developer & Technical Trainer",
    area_of_expertise: "Web Development, Python, Cloud Computing, and DevOps",
    professional_experience: "10 years building and shipping web products",
    teaching_experience: "6 years",
    biography:
      "Alex Morgan is a full stack developer and technical trainer who helps teams turn software concepts into practical skills. Over six years of teaching, Alex has coached learners through web applications, Python automation, cloud architecture, and reliable delivery practices.",
    portfolio_url: "https://example.test/alex-morgan",
    payout_method: "bank_transfer",
    payout_account_label: "Demo settlement account",
    payout_currency: "INR",
    can_publish_directly: false,
    approved_at: "2026-03-15T12:00:00Z",
    status_reason: "",
    created_at: "2026-03-15T12:00:00Z",
    updated_at: "2026-12-01T12:00:00Z",
  };
  const courses = structuredClone(initialCourses).map((course) => ({
    ...course,
    sections: makeSections(course),
  }));

  return {
    profile,
    courses,
    students: structuredClone(initialStudents),
    reviews: structuredClone(initialReviews),
    activities: [
      { id: "demo-activity-1", learner_name: "Maya Patel", course_title: "Modern Web Development: HTML, CSS & JavaScript", activity: "Completed the responsive layout module", created_at: "2026-12-16T14:20:00Z" },
      { id: "demo-activity-2", learner_name: "Ethan Brooks", course_title: "Python Programming for Practical Automation", activity: "Completed the course", created_at: "2026-12-12T13:40:00Z" },
      { id: "demo-activity-3", learner_name: "Priya Nair", course_title: "Applied Data Science with Python and SQL", activity: "Submitted the data-cleaning assessment", created_at: "2026-12-11T16:05:00Z" },
      { id: "demo-activity-4", learner_name: "Noah Williams", course_title: "Cloud Computing Essentials: AWS Architecture", activity: "Finished the identity and access lesson", created_at: "2026-12-08T15:15:00Z" },
      { id: "demo-activity-5", learner_name: "Sofia Chen", course_title: "Modern Web Development: HTML, CSS & JavaScript", activity: "Posted a question about CSS grid", created_at: "2026-12-06T11:40:00Z" },
      { id: "demo-activity-6", learner_name: "Lucas Martin", course_title: "Python Programming for Practical Automation", activity: "Scored 88% on the API automation quiz", created_at: "2026-11-30T09:25:00Z" },
      { id: "demo-activity-7", learner_name: "Amara Okafor", course_title: "Applied Data Science with Python and SQL", activity: "Completed the model evaluation project", created_at: "2026-11-24T17:20:00Z" },
      { id: "demo-activity-8", learner_name: "Oliver James", course_title: "Cloud Computing Essentials: AWS Architecture", activity: "Submitted the cloud architecture assignment", created_at: "2026-11-18T09:45:00Z" },
    ],
    questions: [
      { id: "demo-question-1", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", student_name: "Sofia Chen", student_email: "sofia.chen@example.test", question_text: "When would you choose CSS Grid over Flexbox for a page layout?", instructor_reply: "Use Grid when you need to place content across both rows and columns. Flexbox is usually simpler for one-dimensional alignment; many interfaces benefit from using both.", replied_at: "2026-12-07T09:15:00Z", status: "answered", created_at: "2026-12-06T11:40:00Z" },
      { id: "demo-question-2", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", student_name: "Lucas Martin", student_email: "lucas.martin@example.test", question_text: "How should I handle a CSV file that contains optional columns?", instructor_reply: "Use csv.DictReader and validate required keys before processing each row. Keep optional fields explicit with a default so unexpected input is easy to diagnose.", replied_at: "2026-12-02T15:00:00Z", status: "answered", created_at: "2026-12-01T10:20:00Z" },
      { id: "demo-question-3", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", student_name: "Daniel Kim", student_email: "daniel.kim@example.test", question_text: "Should I scale numeric features before using a tree-based model?", instructor_reply: "", replied_at: null, status: "open", created_at: "2026-12-15T08:50:00Z" },
      { id: "demo-question-4", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", student_name: "Leila Haddad", student_email: "leila.haddad@example.test", question_text: "How do I estimate costs for a workload with unpredictable traffic?", instructor_reply: "Start with a baseline usage estimate, then compare autoscaling and serverless options. Include storage, data transfer, and monitoring in the estimate, and revisit it with observed usage.", replied_at: "2026-09-02T12:30:00Z", status: "answered", created_at: "2026-08-31T09:10:00Z" },
      { id: "demo-question-5", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", student_name: "Henry Wilson", student_email: "henry.wilson@example.test", question_text: "What is the best way to test keyboard focus order on the capstone?", instructor_reply: "", replied_at: null, status: "open", created_at: "2026-12-17T10:00:00Z" },
    ],
    announcements: [
      { id: "demo-announcement-1", course: "demo-inst-course-web", course_title: "Modern Web Development: HTML, CSS & JavaScript", title: "New responsive layout practice files", body: "I added a small set of layout exercises and a checklist for testing at tablet and mobile breakpoints.", created_at: "2026-12-09T09:00:00Z", status: "published" },
      { id: "demo-announcement-2", course: "demo-inst-course-python", course_title: "Python Programming for Practical Automation", title: "Optional pytest walkthrough", body: "The new walkthrough shows how to isolate file-based tests with temporary directories. It is available in the testing module.", created_at: "2026-11-28T12:00:00Z", status: "published" },
      { id: "demo-announcement-3", course: "demo-inst-course-data", course_title: "Applied Data Science with Python and SQL", title: "Case study dataset updated", body: "The customer-retention dataset now includes a data dictionary and notes about missing-value assumptions.", created_at: "2026-11-19T15:30:00Z", status: "published" },
      { id: "demo-announcement-4", course: "demo-inst-course-cloud", course_title: "Cloud Computing Essentials: AWS Architecture", title: "Cloud cost review session", body: "A short cost-review checklist is now attached to the architecture lab. Bring your questions to the Q&A section.", created_at: "2026-10-24T10:15:00Z", status: "published" },
    ],
    assignments: [
      {
        id: "demo-assignment-web",
        course: "demo-inst-course-web",
        title: "Accessible Responsive Portfolio",
        description: "Deliver a responsive portfolio with semantic structure and keyboard support.",
        instructions: "Submit the deployed project URL and a short note describing your accessibility checks.",
        max_marks: 100,
        due_days: 10,
        created_at: "2026-12-01T09:00:00Z",
        submissions_count: 3,
        recent_submissions: [
          { id: "demo-asub-web-1", learner_name: "Maya Patel", learner_email: "maya.patel@example.test", status: "pending_review", submitted_at: "2026-12-16T14:20:00Z", marks: null, feedback: "" },
          { id: "demo-asub-web-2", learner_name: "Ava Rodriguez", learner_email: "ava.rodriguez@example.test", status: "graded", submitted_at: "2026-12-04T16:20:00Z", marks: 94, feedback: "Strong semantic structure and a clear, responsive design." },
          { id: "demo-asub-web-3", learner_name: "Henry Wilson", learner_email: "henry.wilson@example.test", status: "graded", submitted_at: "2026-11-29T10:10:00Z", marks: 88, feedback: "Good keyboard flow; consider improving heading hierarchy." },
        ],
      },
      {
        id: "demo-assignment-data",
        course: "demo-inst-course-data",
        title: "Exploratory Analysis Brief",
        description: "Summarize a dataset and support three findings with visual evidence.",
        instructions: "Include data quality notes, SQL queries, two charts, and a concise recommendation.",
        max_marks: 100,
        due_days: 14,
        created_at: "2026-11-08T09:00:00Z",
        submissions_count: 2,
        recent_submissions: [
          { id: "demo-asub-data-1", learner_name: "Amara Okafor", learner_email: "amara.okafor@example.test", status: "graded", submitted_at: "2026-11-24T17:20:00Z", marks: 96, feedback: "Excellent data-quality notes and a well-supported recommendation." },
          { id: "demo-asub-data-2", learner_name: "Priya Nair", learner_email: "priya.nair@example.test", status: "pending_review", submitted_at: "2026-12-15T12:05:00Z", marks: null, feedback: "" },
        ],
      },
      {
        id: "demo-assignment-cloud",
        course: "demo-inst-course-cloud",
        title: "Resilient Cloud Architecture",
        description: "Create a multi-zone architecture proposal for a growing service.",
        instructions: "Include a system diagram, access boundaries, recovery plan, and cost assumptions.",
        max_marks: 100,
        due_days: 12,
        created_at: "2026-10-10T09:00:00Z",
        submissions_count: 2,
        recent_submissions: [
          { id: "demo-asub-cloud-1", learner_name: "Oliver James", learner_email: "oliver.james@example.test", status: "pending_review", submitted_at: "2026-11-18T09:45:00Z", marks: null, feedback: "" },
          { id: "demo-asub-cloud-2", learner_name: "Zara Ahmed", learner_email: "zara.ahmed@example.test", status: "graded", submitted_at: "2026-10-20T11:15:00Z", marks: 91, feedback: "Thoughtful recovery strategy and well-scoped permissions." },
        ],
      },
    ],
    assessments: [
      {
        id: "demo-assessment-web",
        course: "demo-inst-course-web",
        title: "Web Foundations Checkpoint",
        description: "Semantic HTML, responsive CSS, and browser fundamentals.",
        passing_score_pct: 70,
        time_limit_minutes: 25,
        questions: [{ prompt: "Which element provides the primary page content landmark?", options: ["main", "span", "b", "small"], correct_index: 0 }],
        is_published: true,
        created_at: "2026-05-15T09:00:00Z",
        attempt_count: 12,
        average_score_pct: 86,
        recent_results: [
          { id: "demo-result-web-1", learner_name: "Maya Patel", learner_email: "maya.patel@example.test", score_pct: 92, status: "passed", submitted_at: "2026-12-15T10:00:00Z" },
          { id: "demo-result-web-2", learner_name: "Sofia Chen", learner_email: "sofia.chen@example.test", score_pct: 68, status: "needs_review", submitted_at: "2026-12-07T12:00:00Z" },
        ],
      },
      {
        id: "demo-assessment-python",
        course: "demo-inst-course-python",
        title: "Python Automation Skills Quiz",
        description: "Files, functions, error handling, and testable scripts.",
        passing_score_pct: 70,
        time_limit_minutes: 30,
        questions: [{ prompt: "Which construct guarantees cleanup after file processing?", options: ["with", "global", "yield from", "lambda"], correct_index: 0 }],
        is_published: true,
        created_at: "2026-05-29T09:00:00Z",
        attempt_count: 11,
        average_score_pct: 89,
        recent_results: [
          { id: "demo-result-python-1", learner_name: "Ethan Brooks", learner_email: "ethan.brooks@example.test", score_pct: 96, status: "passed", submitted_at: "2026-12-12T13:40:00Z" },
          { id: "demo-result-python-2", learner_name: "Lucas Martin", learner_email: "lucas.martin@example.test", score_pct: 88, status: "passed", submitted_at: "2026-11-30T09:25:00Z" },
        ],
      },
      {
        id: "demo-assessment-data",
        course: "demo-inst-course-data",
        title: "Data Preparation and Model Evaluation",
        description: "Check data cleaning decisions and evaluation metrics.",
        passing_score_pct: 75,
        time_limit_minutes: 35,
        questions: [{ prompt: "Why keep a holdout set until final evaluation?", options: ["To estimate generalization fairly", "To speed up file loading", "To remove all outliers", "To increase feature count"], correct_index: 0 }],
        is_published: true,
        created_at: "2026-07-21T09:00:00Z",
        attempt_count: 8,
        average_score_pct: 84,
        recent_results: [
          { id: "demo-result-data-1", learner_name: "Amara Okafor", learner_email: "amara.okafor@example.test", score_pct: 93, status: "passed", submitted_at: "2026-11-24T17:20:00Z" },
          { id: "demo-result-data-2", learner_name: "Priya Nair", learner_email: "priya.nair@example.test", score_pct: 76, status: "passed", submitted_at: "2026-12-11T16:05:00Z" },
        ],
      },
      {
        id: "demo-assessment-cloud",
        course: "demo-inst-course-cloud",
        title: "Cloud Architecture Checkpoint",
        description: "Networking, identity, resilience, and cost fundamentals.",
        passing_score_pct: 70,
        time_limit_minutes: 30,
        questions: [{ prompt: "What should a workload use for least-privilege access?", options: ["Scoped role permissions", "A shared root credential", "A public bucket", "A hard-coded secret"], correct_index: 0 }],
        is_published: true,
        created_at: "2026-08-15T09:00:00Z",
        attempt_count: 9,
        average_score_pct: 91,
        recent_results: [
          { id: "demo-result-cloud-1", learner_name: "Noah Williams", learner_email: "noah.williams@example.test", score_pct: 90, status: "passed", submitted_at: "2026-12-08T15:15:00Z" },
          { id: "demo-result-cloud-2", learner_name: "Zara Ahmed", learner_email: "zara.ahmed@example.test", score_pct: 97, status: "passed", submitted_at: "2026-10-06T09:20:00Z" },
        ],
      },
    ],
    bundles: [
      {
        id: "demo-bundle-web-career",
        title: "Web Developer Career Starter",
        description: "A practical path from responsive web foundations to a full-stack React portfolio.",
        thumbnailUrl: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=960&q=80",
        price: 119,
        courseIds: ["demo-inst-course-web", "demo-inst-course-react"],
        status: "published",
        createdAt: "2026-11-20T09:00:00Z",
        updatedAt: "2026-12-12T09:00:00Z",
      },
      {
        id: "demo-bundle-data-cloud",
        title: "Data and Cloud Foundations",
        description: "Combine applied analytics with secure, resilient cloud architecture.",
        thumbnailUrl: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=960&q=80",
        price: 149,
        courseIds: ["demo-inst-course-data", "demo-inst-course-cloud"],
        status: "draft",
        createdAt: "2026-12-01T09:00:00Z",
        updatedAt: "2026-12-14T09:00:00Z",
      },
    ],
    conversations: [
      {
        id: "demo-conversation-maya",
        courseId: "demo-inst-course-web",
        courseTitle: "Modern Web Development: HTML, CSS & JavaScript",
        studentName: "Maya Patel",
        studentEmail: "maya.patel@example.test",
        unreadCount: 1,
        messages: [
          { id: "demo-message-maya-1", sender: "student", body: "I have finished the responsive layout module. Is there a good way to check the page at tablet widths?", createdAt: "2026-12-15T13:10:00Z" },
          { id: "demo-message-maya-2", sender: "instructor", body: "Try the browser responsive tools at 768px and 1024px, then check keyboard navigation at both widths.", createdAt: "2026-12-15T14:05:00Z" },
          { id: "demo-message-maya-3", sender: "student", body: "Thanks, I will include those checks in my portfolio notes.", createdAt: "2026-12-17T09:25:00Z" },
        ],
      },
      {
        id: "demo-conversation-ethan",
        courseId: "demo-inst-course-python",
        courseTitle: "Python Programming for Practical Automation",
        studentName: "Ethan Brooks",
        studentEmail: "ethan.brooks@example.test",
        unreadCount: 0,
        messages: [
          { id: "demo-message-ethan-1", sender: "student", body: "The API automation section helped me simplify a weekly report.", createdAt: "2026-12-11T11:00:00Z" },
          { id: "demo-message-ethan-2", sender: "instructor", body: "Great work. Keep the report parsing isolated from the API client so each part stays easy to test.", createdAt: "2026-12-11T12:15:00Z" },
        ],
      },
      {
        id: "demo-conversation-priya",
        courseId: "demo-inst-course-data",
        courseTitle: "Applied Data Science with Python and SQL",
        studentName: "Priya Nair",
        studentEmail: "priya.nair@example.test",
        unreadCount: 2,
        messages: [
          { id: "demo-message-priya-1", sender: "student", body: "I submitted my data-cleaning assessment. Could you clarify whether to explain imputation choices?", createdAt: "2026-12-18T10:30:00Z" },
        ],
      },
    ],
    coupons: [
      {
        id: "demo-coupon-welcome",
        code: "ALEXWELCOME",
        courseIds: ["demo-inst-course-web", "demo-inst-course-python"],
        discountType: "percentage",
        discountValue: 15,
        validFrom: "2026-12-01",
        validUntil: "2027-01-31",
        status: "active",
        createdAt: "2026-12-01T09:00:00Z",
      },
    ],
    traffic: {
      uniqueVisitors: 4080,
      wishlistAdds: [
        { courseId: "demo-inst-course-web", count: 48 },
        { courseId: "demo-inst-course-python", count: 37 },
        { courseId: "demo-inst-course-java", count: 12 },
        { courseId: "demo-inst-course-react", count: 29 },
        { courseId: "demo-inst-course-data", count: 31 },
        { courseId: "demo-inst-course-cloud", count: 24 },
        { courseId: "demo-inst-course-devops", count: 18 },
        { courseId: "demo-inst-course-ux", count: 15 },
      ],
      courseViews: [
        { courseId: "demo-inst-course-web", views: 1520 },
        { courseId: "demo-inst-course-python", views: 930 },
        { courseId: "demo-inst-course-java", views: 160 },
        { courseId: "demo-inst-course-react", views: 840 },
        { courseId: "demo-inst-course-data", views: 1180 },
        { courseId: "demo-inst-course-cloud", views: 760 },
        { courseId: "demo-inst-course-devops", views: 480 },
        { courseId: "demo-inst-course-ux", views: 520 },
      ],
      sources: [
        { source: "Search", visits: 2430 },
        { source: "Direct", visits: 1680 },
        { source: "Social", visits: 1320 },
        { source: "Referrals", visits: 960 },
      ],
    },
    learningSessions: [
      { id: "demo-session-01", courseId: "demo-inst-course-web", learnerName: "Maya Patel", learnerEmail: "maya.patel@example.test", date: "2026-12-18T14:10:00Z", durationMinutes: 46, lessonsCompleted: 2 },
      { id: "demo-session-02", courseId: "demo-inst-course-python", learnerName: "Ethan Brooks", learnerEmail: "ethan.brooks@example.test", date: "2026-12-17T16:30:00Z", durationMinutes: 52, lessonsCompleted: 3 },
      { id: "demo-session-03", courseId: "demo-inst-course-data", learnerName: "Priya Nair", learnerEmail: "priya.nair@example.test", date: "2026-12-16T10:20:00Z", durationMinutes: 38, lessonsCompleted: 1 },
      { id: "demo-session-04", courseId: "demo-inst-course-cloud", learnerName: "Noah Williams", learnerEmail: "noah.williams@example.test", date: "2026-12-15T12:40:00Z", durationMinutes: 61, lessonsCompleted: 2 },
      { id: "demo-session-05", courseId: "demo-inst-course-web", learnerName: "Sofia Chen", learnerEmail: "sofia.chen@example.test", date: "2026-12-14T09:35:00Z", durationMinutes: 33, lessonsCompleted: 1 },
      { id: "demo-session-06", courseId: "demo-inst-course-python", learnerName: "Lucas Martin", learnerEmail: "lucas.martin@example.test", date: "2026-12-12T18:05:00Z", durationMinutes: 44, lessonsCompleted: 2 },
      { id: "demo-session-07", courseId: "demo-inst-course-data", learnerName: "Amara Okafor", learnerEmail: "amara.okafor@example.test", date: "2026-12-11T13:15:00Z", durationMinutes: 57, lessonsCompleted: 2 },
      { id: "demo-session-08", courseId: "demo-inst-course-cloud", learnerName: "Oliver James", learnerEmail: "oliver.james@example.test", date: "2026-12-09T15:50:00Z", durationMinutes: 41, lessonsCompleted: 1 },
      { id: "demo-session-09", courseId: "demo-inst-course-web", learnerName: "Ava Rodriguez", learnerEmail: "ava.rodriguez@example.test", date: "2026-12-07T11:25:00Z", durationMinutes: 49, lessonsCompleted: 2 },
      { id: "demo-session-10", courseId: "demo-inst-course-python", learnerName: "Maya Patel", learnerEmail: "maya.patel@example.test", date: "2026-12-05T17:10:00Z", durationMinutes: 36, lessonsCompleted: 1 },
      { id: "demo-session-11", courseId: "demo-inst-course-data", learnerName: "Gabriel Silva", learnerEmail: "gabriel.silva@example.test", date: "2026-12-03T08:55:00Z", durationMinutes: 55, lessonsCompleted: 2 },
      { id: "demo-session-12", courseId: "demo-inst-course-cloud", learnerName: "Zara Ahmed", learnerEmail: "zara.ahmed@example.test", date: "2026-12-01T14:00:00Z", durationMinutes: 42, lessonsCompleted: 1 },
    ],
  };
}

export function getDemoInstructorCourses(
  records: DemoInstructorPortalData
): InstructorCourseRecord[] {
  return records.courses.map((course) => {
    const enrollments = records.students.filter(
      (student) => student.course === course.id && student.status !== "cancelled"
    );
    const reviews = records.reviews.filter((review) => review.course === course.id);
    const average = reviews.length
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : null;
    return {
      ...course,
      enrollments_count: enrollments.length,
      average_rating: average === null ? null : Number(average.toFixed(2)),
      reviews_count: reviews.length,
    };
  });
}

export function buildDemoInstructorDashboard(
  records: DemoInstructorPortalData
): InstructorDashboardPayload {
  const courses = getDemoInstructorCourses(records);
  const revenueTransactions: InstructorRevenueTransactionItem[] = records.students
    .filter((student) => student.status !== "cancelled")
    .map((student) => ({
      id: `demo-txn-${student.id}`,
      course: student.course,
      course_title: student.course_title,
      learner_name: student.learner_name,
      learner_email: student.learner_email,
      amount: Number(student.amount_paid),
      currency: "INR",
      created_at: student.created_at,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const months = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
  const monthlyRevenue: InstructorMonthlyRevenueItem[] = months.map((month) => {
    const monthlyTransactions = revenueTransactions.filter((transaction) =>
      transaction.created_at.startsWith(month)
    );
    return {
      month: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        timeZone: "UTC",
      }),
      revenue: monthlyTransactions.reduce((sum, transaction) => sum + transaction.amount, 0),
      enrollments: monthlyTransactions.length,
    };
  });

  const activeStudents = records.students.filter(
    (student) => student.status !== "cancelled"
  );
  const reviews = records.reviews;
  const rating =
    reviews.length > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
      : null;
  const coursePerformance = courses.map((course) => {
    const transactions = revenueTransactions.filter(
      (transaction) => transaction.course === course.id
    );
    return {
      id: course.id,
      title: course.title,
      status: course.status,
      category: course.category,
      price: Number(course.price),
      enrollments: transactions.length,
      revenue: transactions.reduce((sum, transaction) => sum + transaction.amount, 0),
      average_rating: course.average_rating,
    };
  });

  const statusSummary = {
    draft: courses.filter((course) => course.status === "draft").length,
    submitted: courses.filter((course) => course.status === "submitted").length,
    under_review: courses.filter((course) => course.status === "under_review").length,
    approved: courses.filter((course) => course.status === "approved").length,
    published: courses.filter((course) => course.status === "published").length,
    rejected: courses.filter((course) => course.status === "rejected").length,
  };

  return {
    demo_mode: true,
    kpis: {
      total_courses: courses.length,
      published_courses: statusSummary.published,
      draft_courses: statusSummary.draft,
      submitted_courses: statusSummary.submitted + statusSummary.under_review,
      approved_courses: statusSummary.approved,
      rejected_courses: statusSummary.rejected,
      total_students: new Set(activeStudents.map((student) => student.learner_email)).size,
      total_enrollments: activeStudents.length,
      total_revenue: revenueTransactions.reduce(
        (sum, transaction) => sum + transaction.amount,
        0
      ),
      average_rating: rating === null ? null : Number(rating.toFixed(2)),
    },
    status_summary: statusSummary,
    course_performance: coursePerformance,
    recent_enrollments: [...activeStudents]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10),
    recent_reviews: [...reviews]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10),
    recent_activities: [...records.activities]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 8),
    monthly_revenue: monthlyRevenue,
    revenue_transactions: revenueTransactions,
  };
}

export function cloneDemoInstructorData(
  data: DemoInstructorPortalData
): DemoInstructorPortalData {
  return structuredClone(data);
}

export function normalizeDemoInstructorData(
  data: Partial<DemoInstructorPortalData> | undefined
): DemoInstructorPortalData {
  const initial = createInitialDemoInstructorData();
  return {
    ...initial,
    ...data,
    profile: data?.profile ?? initial.profile,
    courses: data?.courses ?? initial.courses,
    students: data?.students ?? initial.students,
    reviews: data?.reviews ?? initial.reviews,
    activities: data?.activities ?? initial.activities,
    questions: data?.questions ?? initial.questions,
    announcements: data?.announcements ?? initial.announcements,
    assignments: data?.assignments ?? initial.assignments,
    assessments: data?.assessments ?? initial.assessments,
    bundles: data?.bundles ?? initial.bundles,
    conversations: data?.conversations ?? initial.conversations,
    coupons: data?.coupons ?? initial.coupons,
    traffic: {
      ...initial.traffic,
      ...data?.traffic,
      wishlistAdds: data?.traffic?.wishlistAdds ?? initial.traffic.wishlistAdds,
      courseViews: data?.traffic?.courseViews ?? initial.traffic.courseViews,
      sources: data?.traffic?.sources ?? initial.traffic.sources,
    },
    learningSessions: data?.learningSessions ?? initial.learningSessions,
  };
}

