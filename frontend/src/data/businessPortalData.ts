import { DEMO_PUBLIC_COURSES, type CourseLevel } from "@/data/demoPublicCourses";

export interface BusinessNavTopic {
  slug: string;
  title: string;
  eyebrow: string;
  summary: string;
  heroDescription: string;
  highlights: string[];
  outcomes: Array<{ metric: string; label: string }>;
  ctaLabel: string;
  ctaTo: string;
}

export const WHAT_WE_DO_TOPICS: BusinessNavTopic[] = [
  {
    slug: "business-learning-solutions",
    title: "Business Learning Solutions",
    eyebrow: "What We Do · Enterprise Solutions",
    summary: "Unified upskilling across engineering, product, cloud, and leadership.",
    heroDescription:
      "Equip your entire organization with curated courses, structured learning paths, hands-on coding labs, and executive analytics inside an isolated enterprise workspace.",
    highlights: [
      "Role-aligned learning paths mapped to business objectives",
      "Hands-on coding exercises in Python, JavaScript, and Java",
      "Department and team assignment workflows with deadlines",
      "Real-time adoption, completion, and CSV reporting",
    ],
    outcomes: [
      { metric: "3x", label: "Faster onboarding velocity" },
      { metric: "84%", label: "Average team completion rate" },
      { metric: "14+", label: "Core enterprise skill domains" },
    ],
    ctaLabel: "Explore Business Courses",
    ctaTo: "/business/courses",
  },
  {
    slug: "workforce-development",
    title: "Workforce Development",
    eyebrow: "What We Do · Workforce Readiness",
    summary: "Build future-ready capabilities across every department.",
    heroDescription:
      "Close critical capability gaps across your workforce with continuous learning programs designed for retention, internal mobility, and measurable business impact.",
    highlights: [
      "Multi-department competency mapping and progress tracking",
      "Self-directed discovery paired with manager-assigned tracks",
      "Automated enrollment and deadline reminders",
      "Verifiable completion certificates for every milestone",
    ],
    outcomes: [
      { metric: "42%", label: "Higher internal mobility" },
      { metric: "91%", label: "Employee learning satisfaction" },
      { metric: "24/7", label: "On-demand course access" },
    ],
    ctaLabel: "Request a Demo",
    ctaTo: "/business#request-demo",
  },
  {
    slug: "technical-skills-development",
    title: "Technical Skills Development",
    eyebrow: "What We Do · Engineering & IT",
    summary: "Keep developers, cloud architects, and data teams sharp.",
    heroDescription:
      "Accelerate software delivery with practical technical training covering Python, Java, JavaScript, React, Cloud Computing, DevOps, Cybersecurity, and Databases.",
    highlights: [
      "Interactive Monaco code editor with automated test-case grading",
      "Cloud, DevOps, and microservices architecture tracks",
      "Skill assessments and hands-on assignments",
      "Track engineering team readiness across sprints",
    ],
    outcomes: [
      { metric: "2.5x", label: "Faster cloud & stack adoption" },
      { metric: "100%", label: "Browser-based coding labs" },
      { metric: "60%+", label: "Reduction in ramp-up time" },
    ],
    ctaLabel: "Browse Tech Courses",
    ctaTo: "/business/courses?category=Python",
  },
  {
    slug: "leadership-and-management",
    title: "Leadership & Management",
    eyebrow: "What We Do · People Leaders",
    summary: "Develop resilient managers and strategic executives.",
    heroDescription:
      "Transform individual contributors into confident people leaders and empower senior executives to lead high-trust, high-performing distributed teams.",
    highlights: [
      "First-time manager & engineering leadership bootcamps",
      "Stakeholder alignment and executive communication",
      "Performance coaching and feedback frameworks",
      "Change management for hybrid organizations",
    ],
    outcomes: [
      { metric: "78%", label: "Manager readiness score" },
      { metric: "35%", label: "Improvement in team engagement" },
      { metric: "12+", label: "Leadership & soft-skill modules" },
    ],
    ctaLabel: "Explore Leadership Courses",
    ctaTo: "/business/courses?category=Leadership",
  },
  {
    slug: "employee-upskilling",
    title: "Employee Upskilling",
    eyebrow: "What We Do · Deepen Mastery",
    summary: "Advance existing talent in modern tools and practices.",
    heroDescription:
      "Help employees deepen expertise in their current roles with targeted learning paths, intermediate-to-advanced workshops, and practical assessments.",
    highlights: [
      "Role-based skill progression from foundational to advanced",
      "Curated sequences curated by Organization Admins",
      "Integrated quizzes and graded coding challenges",
      "Personal learning activity & progress dashboards",
    ],
    outcomes: [
      { metric: "14.5h", label: "Avg. quarterly learning per employee" },
      { metric: "86%", label: "Active learner adoption" },
      { metric: "5x", label: "More practice via coding labs" },
    ],
    ctaLabel: "See Learning Paths",
    ctaTo: "/business/how-we-do-it/learning-paths",
  },
  {
    slug: "employee-reskilling",
    title: "Employee Reskilling",
    eyebrow: "What We Do · Career Mobility",
    summary: "Transition employees into high-demand technical & AI roles.",
    heroDescription:
      "Retain institutional knowledge by reskilling high-potential employees into software engineering, data science, cloud operations, and AI-augmented roles.",
    highlights: [
      "Structured multi-course transition tracks",
      "Clear completion deadlines and manager check-ins",
      "Foundational assessments to validate readiness",
      "Internal talent pipeline reporting for L&D leaders",
    ],
    outcomes: [
      { metric: "4x", label: "Lower cost vs. external hiring" },
      { metric: "89%", label: "Retention of reskilled staff" },
      { metric: "100%", label: "Tracked milestone progress" },
    ],
    ctaLabel: "Explore AI & Data Tracks",
    ctaTo: "/business/ai-transformations",
  },
  {
    slug: "enterprise-learning",
    title: "Enterprise Learning",
    eyebrow: "What We Do · Global Scale",
    summary: "Secure, isolated multi-department learning governance.",
    heroDescription:
      "Deploy enterprise-wide learning with strict organization data isolation, role-based access control, seat management, and executive CSV analytics.",
    highlights: [
      "Organization-scoped data isolation and permissions",
      "Org Admin, Team Manager, and Employee workspace roles",
      "Token-verified employee invitations & seat tracking",
      "SSO & enterprise preference controls",
    ],
    outcomes: [
      { metric: "100%", label: "Tenant data isolation" },
      { metric: "99.9%", label: "Platform reliability target" },
      { metric: "1-Click", label: "Executive CSV report export" },
    ],
    ctaLabel: "View Enterprise Plans",
    ctaTo: "/business/plans",
  },
  {
    slug: "team-learning-solutions",
    title: "Team Learning Solutions",
    eyebrow: "What We Do · Cohort & Squads",
    summary: "Align engineering squads and business units around shared goals.",
    heroDescription:
      "Organize employees into departments and teams, assign shared courses or learning paths with a single click, and monitor cohort completion side by side.",
    highlights: [
      "Bulk course and learning path assignment to entire teams",
      "Team-level completion benchmarks in Business Analytics",
      "Custom assignment messages and due dates",
      "Collaborative skill growth across squads",
    ],
    outcomes: [
      { metric: "10x", label: "Faster assignment rollout" },
      { metric: "100%", label: "Team visibility for managers" },
      { metric: "Zero", label: "Spreadsheet tracking needed" },
    ],
    ctaLabel: "Open Business Workspace",
    ctaTo: "/business/workspace",
  },
];

export const HOW_WE_DO_IT_TOPICS: BusinessNavTopic[] = [
  {
    slug: "learning-approach",
    title: "Learning Approach",
    eyebrow: "How We Do It · Methodology",
    summary: "Combine on-demand video, guided labs, and measurable outcomes.",
    heroDescription:
      "HRX Business pairs concise expert-led instruction with hands-on coding exercises, quizzes, and manager-guided accountability so learning translates directly to work.",
    highlights: [
      "Structured video lessons paired with interactive labs",
      "Immediate feedback via automated test cases and quizzes",
      "Manager-assigned deadlines and contextual notes",
      "Continuous visibility into skill adoption",
    ],
    outcomes: [
      { metric: "3-Step", label: "Learn -> Practice -> Apply loop" },
      { metric: "84%", label: "Higher retention with labs" },
      { metric: "Real-time", label: "Progress synchronization" },
    ],
    ctaLabel: "Explore Course Catalogue",
    ctaTo: "/business/courses",
  },
  {
    slug: "personalized-learning",
    title: "Personalized Learning",
    eyebrow: "How We Do It · Relevance",
    summary: "Tailor recommendations and tracks to each employee's role.",
    heroDescription:
      "Deliver role-relevant courses and recommended tracks based on department, team placement, and current skill level.",
    highlights: [
      "Department and team-specific course assignments",
      "Skill-level filtering across Beginner, Intermediate, and Advanced",
      "Dedicated Employee My Learning hub with Continue Learning",
      "Self-paced browsing alongside required training",
    ],
    outcomes: [
      { metric: "2.2x", label: "Higher voluntary engagement" },
      { metric: "100%", label: "Role-tagged curriculum" },
      { metric: "Instant", label: "Access upon invite acceptance" },
    ],
    ctaLabel: "View Employee Experience",
    ctaTo: "/business/workspace/my-learning",
  },
  {
    slug: "skills-based-learning",
    title: "Skills-Based Learning",
    eyebrow: "How We Do It · Competencies",
    summary: "Map every course and path to concrete technical and business skills.",
    heroDescription:
      "Move beyond seat-time tracking. Organize training around verified skills in Python, Java, Cloud, Data Science, Cybersecurity, Leadership, and Communication.",
    highlights: [
      "14+ structured skill categories across tech and business",
      "Skills-aligned coding exercises and assessments",
      "Department-wide skill adoption analytics",
      "Verifiable completion certificates",
    ],
    outcomes: [
      { metric: "14+", label: "Enterprise skill domains" },
      { metric: "100%", label: "Outcome-focused tracks" },
      { metric: "Verified", label: "Assessment benchmarks" },
    ],
    ctaLabel: "Browse Skill Categories",
    ctaTo: "/business/courses",
  },
  {
    slug: "learning-paths",
    title: "Learning Paths",
    eyebrow: "How We Do It · Sequenced Tracks",
    summary: "Guide employees step by step from fundamentals to mastery.",
    heroDescription:
      "Create custom, ordered sequences of courses—such as Python Developer, Full-Stack Web Developer, or Cloud Architect—and assign them to individuals or teams.",
    highlights: [
      "Drag-free ordered sequencing inside Organization Admin",
      "Publish and unpublish controls for L&D curation",
      "Single-click assignment to individuals or entire teams",
      "Automatic enrollment into every course in the path",
    ],
    outcomes: [
      { metric: "2.4x", label: "Faster role readiness" },
      { metric: "1-Click", label: "Team-wide path rollout" },
      { metric: "Live", label: "Path completion tracking" },
    ],
    ctaLabel: "Manage Learning Paths",
    ctaTo: "/business/workspace/learning-paths",
  },
  {
    slug: "hands-on-learning",
    title: "Hands-On Learning",
    eyebrow: "How We Do It · Practice",
    summary: "Learn by building with integrated Monaco coding workspaces.",
    heroDescription:
      "Employees practice real coding challenges in Python, JavaScript, Java, TypeScript, Go, and C++ directly inside the HRX Course Player with sample and hidden test grading.",
    highlights: [
      "Integrated Monaco Editor with syntax highlighting",
      "Run Code with custom stdin and Run Sample Tests",
      "Automated grading against hidden test cases",
      "Submission history and execution metrics",
    ],
    outcomes: [
      { metric: "7", label: "Supported programming languages" },
      { metric: "Zero", label: "Local IDE setup required" },
      { metric: "Instant", label: "Test case feedback" },
    ],
    ctaLabel: "Explore Tech Courses",
    ctaTo: "/business/courses",
  },
  {
    slug: "assessments-and-skill-development",
    title: "Assessments & Skill Development",
    eyebrow: "How We Do It · Validation",
    summary: "Validate comprehension with quizzes, assignments, and coding tests.",
    heroDescription:
      "Combine timed assessments, written/project assignments, and coding exercises to verify true skill mastery across your organization.",
    highlights: [
      "Integrated LMS quizzes and passing thresholds",
      "Practical assignments linked to courses",
      "Coding exercise pass/fail scoring",
      "Completion certificates upon mastery",
    ],
    outcomes: [
      { metric: "360°", label: "Multi-format evaluation" },
      { metric: "Automated", label: "Quiz & code grading" },
      { metric: "Audit-ready", label: "Completion records" },
    ],
    ctaLabel: "Request a Demo",
    ctaTo: "/business#request-demo",
  },
  {
    slug: "learning-progress-tracking",
    title: "Learning Progress Tracking",
    eyebrow: "How We Do It · Visibility",
    summary: "Monitor progress across employees, teams, and departments.",
    heroDescription:
      "Give Organization Admins, Team Managers, and Employees crystal-clear visibility into course progress, upcoming deadlines, and learning hours.",
    highlights: [
      "Real-time KPIs: active learners, adoption, completion rate",
      "Weekly learning activity charts and recent event logs",
      "Department and team benchmark comparisons",
      "Downloadable CSV reports with date-range filters",
    ],
    outcomes: [
      { metric: "Live", label: "PostgreSQL-backed metrics" },
      { metric: "7d–All", label: "Flexible date filtering" },
      { metric: "CSV", label: "One-click executive export" },
    ],
    ctaLabel: "View Analytics Overview",
    ctaTo: "/business/workspace/analytics",
  },
  {
    slug: "enterprise-learning-implementation",
    title: "Enterprise Learning Implementation",
    eyebrow: "How We Do It · Rollout",
    summary: "Launch HRX Business across your company in days, not months.",
    heroDescription:
      "From workspace provisioning and department setup to token-secured employee invitations and first learning path launch, our rollout workflow is built for speed.",
    highlights: [
      "Dedicated organization workspace provisioning",
      "Structured department and team hierarchy setup",
      "Secure email-verified invitation acceptance flow",
      "Seat usage monitoring and subscription controls",
    ],
    outcomes: [
      { metric: "< 15m", label: "Workspace setup time" },
      { metric: "100%", label: "Secure invite verification" },
      { metric: "Dedicated", label: "Enterprise onboarding support" },
    ],
    ctaLabel: "Request a Demo",
    ctaTo: "/business#request-demo",
  },
];

export const AI_TRANSFORMATION_TOPICS: BusinessNavTopic[] = [
  {
    slug: "ai-skills-development",
    title: "AI Skills Development",
    eyebrow: "AI Transformations · Core Capability",
    summary: "Build organization-wide AI fluency from engineers to executives.",
    heroDescription:
      "Equip technical and non-technical teams with practical AI literacy, prompt engineering, LLM integration, and applied machine learning skills.",
    highlights: [
      "Role-specific AI tracks for developers, analysts, and leaders",
      "Hands-on Python & ML workflows inside coding labs",
      "Measurable AI readiness benchmarks by department",
      "Continuously updated curriculum modules",
    ],
    outcomes: [
      { metric: "4x", label: "Faster AI tool adoption" },
      { metric: "100%", label: "Role-tailored AI learning" },
      { metric: "Hands-On", label: "Applied Python & AI labs" },
    ],
    ctaLabel: "Browse AI Courses",
    ctaTo: "/business/courses?category=Artificial%20Intelligence",
  },
  {
    slug: "generative-ai-learning",
    title: "Generative AI Learning",
    eyebrow: "AI Transformations · GenAI Mastery",
    summary: "Master LLMs, RAG architectures, and workflow automation.",
    heroDescription:
      "Move beyond hype into production value. Train engineering and product teams to design, evaluate, and ship reliable Generative AI applications.",
    highlights: [
      "Prompt engineering & structured output patterns",
      "Retrieval-Augmented Generation (RAG) & vector search",
      "API integration and evaluation guardrails",
      "Practical productivity workflows for business teams",
    ],
    outcomes: [
      { metric: "65%", label: "Productivity lift in pilot teams" },
      { metric: "Production", label: "Architecture-first focus" },
      { metric: "Safe", label: "Enterprise governance included" },
    ],
    ctaLabel: "Explore GenAI Catalog",
    ctaTo: "/business/courses?category=Artificial%20Intelligence",
  },
  {
    slug: "ai-for-business",
    title: "AI for Business",
    eyebrow: "AI Transformations · Executive & Ops",
    summary: "Empower business leaders to identify and scale high-ROI AI use cases.",
    heroDescription:
      "Help product managers, operations leaders, and executives evaluate AI opportunities, manage transformation risk, and lead AI-enabled teams.",
    highlights: [
      "AI strategy, ROI modeling, and build-vs-buy frameworks",
      "Cross-functional AI adoption playbooks",
      "Data readiness and workflow redesign",
      "Real-world enterprise case studies",
    ],
    outcomes: [
      { metric: "3x", label: "Faster AI initiative alignment" },
      { metric: "Executive", label: "Decision-ready frameworks" },
      { metric: "Zero", label: "Coding prerequisites required" },
    ],
    ctaLabel: "Request AI Briefing",
    ctaTo: "/business#request-demo",
  },
  {
    slug: "ai-workforce-transformation",
    title: "AI Workforce Transformation",
    eyebrow: "AI Transformations · Org Change",
    summary: "Reskill your workforce for the AI-augmented enterprise.",
    heroDescription:
      "Scale AI transformation across every department with structured learning paths, manager enablement, and organization-wide adoption analytics.",
    highlights: [
      "Company-wide AI literacy baselines",
      "Department-level AI upskilling roadmaps",
      "Progress tracking and completion accountability",
      "Executive reporting on AI skill velocity",
    ],
    outcomes: [
      { metric: "85%", label: "Target AI literacy coverage" },
      { metric: "Unified", label: "L&D + Leadership dashboard" },
      { metric: "Scalable", label: "Across 50 to 10,000+ seats" },
    ],
    ctaLabel: "View Business Plans",
    ctaTo: "/business/plans",
  },
  {
    slug: "ai-learning-paths",
    title: "AI Learning Paths",
    eyebrow: "AI Transformations · Guided Tracks",
    summary: "Structured AI tracks for Engineers, Data Scientists, and Leaders.",
    heroDescription:
      "Deploy pre-structured or custom AI Learning Paths in minutes, sequencing foundational concepts, hands-on Python labs, and capstone evaluations.",
    highlights: [
      "AI Foundations for Business Leaders",
      "Applied Machine Learning & Python Track",
      "Generative AI Engineering & LLM Systems",
      "Assign to entire teams with one click",
    ],
    outcomes: [
      { metric: "3 Tracks", label: "Ready-to-deploy AI blueprints" },
      { metric: "Ordered", label: "Step-by-step progression" },
      { metric: "Tracked", label: "Deadlines & completion %" },
    ],
    ctaLabel: "Open Learning Paths",
    ctaTo: "/business/workspace/learning-paths",
  },
  {
    slug: "responsible-ai-learning",
    title: "Responsible AI Learning",
    eyebrow: "AI Transformations · Trust & Governance",
    summary: "Ensure ethical, secure, and compliant AI deployment.",
    heroDescription:
      "Train teams on AI security, data privacy, bias mitigation, model governance, and regulatory compliance so innovation scales safely.",
    highlights: [
      "Data privacy and prompt-injection defense",
      "Fairness, transparency, and human-in-the-loop controls",
      "Enterprise AI policy alignment",
      "Mandatory compliance tracking for teams",
    ],
    outcomes: [
      { metric: "100%", label: "Compliance-ready tracking" },
      { metric: "Auditable", label: "Completion records" },
      { metric: "Secure", label: "Enterprise-first mindset" },
    ],
    ctaLabel: "Explore Cybersecurity & AI",
    ctaTo: "/business/courses?category=Cybersecurity",
  },
];

export interface BusinessResourceItem {
  slug: string;
  title: string;
  type: "Article" | "Guide" | "Report" | "Case Study" | "Success Story" | "Webinar";
  category: string;
  readTime: string;
  publishedAt: string;
  summary: string;
  content: string[];
}

export const BUSINESS_RESOURCES: BusinessResourceItem[] = [
  {
    slug: "2026-enterprise-ai-upskilling-report",
    title: "2026 Enterprise AI & Technical Upskilling Benchmark Report",
    type: "Report",
    category: "AI Transformation",
    readTime: "8 min read",
    publishedAt: "December 2026",
    summary:
      "How high-performing engineering and L&D teams structure hands-on AI learning paths and measure skill adoption.",
    content: [
      "Organizations that pair structured Learning Paths with hands-on coding exercises achieve 2.4x higher completion rates than passive video-only libraries.",
      "Across surveyed enterprise teams, manager-assigned training with clear sprint deadlines and contextual messages increased active weekly learning by 68%.",
      "Key recommendation: establish department-level baselines, assign role-specific tracks, and review CSV completion analytics monthly with leadership.",
    ],
  },
  {
    slug: "building-role-based-learning-paths",
    title: "The Complete Guide to Building Role-Based Learning Paths",
    type: "Guide",
    category: "Learning Strategy",
    readTime: "6 min read",
    publishedAt: "December 2026",
    summary:
      "Step-by-step blueprint for sequencing foundational, intermediate, and capstone courses for engineering and leadership cohorts.",
    content: [
      "Start with a clear role outcome—such as transitioning backend developers into microservices or preparing senior engineers for team leadership.",
      "Limit initial learning paths to 3–5 focused courses with an estimated completion window of 4–6 weeks.",
      "Use HRX Business team assignments to enroll an entire squad simultaneously and monitor progress in the Business Dashboard.",
    ],
  },
  {
    slug: "finscale-case-study-onboarding",
    title: "How FinScale Systems Cut Developer Onboarding Time by 45%",
    type: "Case Study",
    category: "Engineering",
    readTime: "5 min read",
    publishedAt: "November 2026",
    summary:
      "Inside FinScale's rollout of HRX Business workspaces across four distributed engineering departments.",
    content: [
      "FinScale Systems needed a unified way to onboard 120+ new engineers across Python, React, and Cloud Infrastructure.",
      "By creating dedicated departments and teams inside HRX Business and assigning standardized onboarding paths, completion rose from 38% to 84% in one quarter.",
      "Engineering managers used weekly activity charts and CSV exports to identify blockers early and support new hires.",
    ],
  },
  {
    slug: "cloudcore-leadership-success-story",
    title: "CloudCore Scales First-Time Manager Readiness Across 18 Teams",
    type: "Success Story",
    category: "Leadership",
    readTime: "4 min read",
    publishedAt: "November 2026",
    summary:
      "Turning technical specialists into confident people leaders with structured management tracks.",
    content: [
      "CloudCore paired technical upskilling with an Executive Communication & Leadership learning path for newly promoted tech leads.",
      "Within 90 days, 92% of participating managers completed the core leadership curriculum and reported higher confidence in stakeholder alignment.",
    ],
  },
  {
    slug: "hands-on-coding-labs-article",
    title: "Why Interactive Coding Labs Beat Passive Video Watching",
    type: "Article",
    category: "Technical Skills",
    readTime: "5 min read",
    publishedAt: "October 2026",
    summary:
      "Combining Monaco Editor coding challenges with automated test suites drives real skill retention.",
    content: [
      "Watching syntax on a screen rarely translates to production fluency. True mastery happens when learners write, test, and debug code immediately after a concept is introduced.",
      "HRX Business embeds coding exercises directly inside the course player so employees never leave their learning flow.",
    ],
  },
  {
    slug: "webinar-measuring-learning-roi",
    title: "On-Demand Webinar: Measuring L&D ROI with Real-Time Analytics",
    type: "Webinar",
    category: "Analytics",
    readTime: "35 min session",
    publishedAt: "December 2026",
    summary:
      "Practical metrics every L&D leader should track—adoption, completion velocity, learning hours, and department benchmarks.",
    content: [
      "In this session, we walk through how to move beyond vanity enrollment counts to actionable department and team performance metrics.",
      "Learn how to use date-range filters and CSV exports in HRX Business to build quarterly executive briefings.",
    ],
  },
];

export interface BusinessPlanConfig {
  id: string;
  name: string;
  badge: string;
  priceLabel: string;
  billingNote: string;
  seatRange: string;
  description: string;
  highlighted?: boolean;
  features: string[];
  ctaLabel: string;
}

/** Configurable placeholder plans — replace pricing & tier names when finalized. */
export const BUSINESS_PLANS: BusinessPlanConfig[] = [
  {
    id: "team",
    name: "Team Plan (Placeholder)",
    badge: "For Growing Teams",
    priceLabel: "$XX / user / mo",
    billingNote: "Placeholder pricing · Billed annually",
    seatRange: "5 – 50 employees",
    description:
      "Ideal for agile teams launching structured upskilling, course assignments, and progress tracking.",
    features: [
      "Full Business Course Catalogue access",
      "Team & department organization",
      "Course assignments with deadlines",
      "Interactive coding exercises & quizzes",
      "Core learning progress dashboard",
    ],
    ctaLabel: "Get Started",
  },
  {
    id: "enterprise",
    name: "Enterprise Plan (Placeholder)",
    badge: "Most Popular",
    priceLabel: "$XX / user / mo",
    billingNote: "Placeholder pricing · Custom annual agreement",
    seatRange: "50 – 5,000+ employees",
    description:
      "Complete organization workspace with custom Learning Paths, executive analytics, and CSV reporting.",
    highlighted: true,
    features: [
      "Everything in Team Plan",
      "Unlimited custom Learning Paths",
      "Department & Team analytics benchmarks",
      "One-click CSV report exports",
      "Role-based Admin, Manager & Employee access",
      "Priority enterprise onboarding",
    ],
    ctaLabel: "Request a Demo",
  },
  {
    id: "ai-enterprise",
    name: "Enterprise AI Suite (Placeholder)",
    badge: "AI Transformation",
    priceLabel: "Custom Pricing",
    billingNote: "Placeholder pricing · Tailored to organization",
    seatRange: "Unlimited seats",
    description:
      "Designed for organizations scaling AI workforce transformation, custom integrations, and governance.",
    features: [
      "Everything in Enterprise Plan",
      "AI Transformations & GenAI learning tracks",
      "SSO & advanced security preferences",
      "Dedicated customer success partner",
      "Custom curriculum & coding lab provisioning",
    ],
    ctaLabel: "Contact Sales",
  },
];

export const BUSINESS_CATALOG_CATEGORIES = [
  "Python",
  "Java",
  "JavaScript",
  "Web Development",
  "Data Science",
  "Artificial Intelligence",
  "Machine Learning",
  "Cloud Computing",
  "Cybersecurity",
  "Database Management",
  "Business Management",
  "Leadership",
  "Communication",
  "Professional Development",
] as const;

export interface BusinessCatalogCourse {
  id: string;
  title: string;
  description: string;
  category: string;
  level: CourseLevel;
  durationMinutes: number;
  durationLabel: string;
  instructorName: string;
  rating: number | null;
  thumbnailUrl: string | null;
  tag: "Featured" | "Trending" | "Popular" | "New" | "Recommended";
  isDemo: boolean;
}

const ADDITIONAL_DEMO_BUSINESS_COURSES: BusinessCatalogCourse[] = [
  {
    id: "biz-demo-ai-genai",
    title: "Generative AI & LLM Engineering for Enterprise Teams",
    description:
      "Design production RAG pipelines, prompt evaluation suites, and secure enterprise LLM integrations.",
    category: "Artificial Intelligence",
    level: "Intermediate",
    durationMinutes: 420,
    durationLabel: "7h 00m",
    instructorName: "Dr. Ananya Rao",
    rating: 4.9,
    thumbnailUrl: null,
    tag: "Featured",
    isDemo: true,
  },
  {
    id: "biz-demo-ml-prod",
    title: "Applied Machine Learning & MLOps Pipelines",
    description:
      "Train, validate, deploy, and monitor machine learning models in production Python environments.",
    category: "Machine Learning",
    level: "Advanced",
    durationMinutes: 540,
    durationLabel: "9h 00m",
    instructorName: "Vikram Mehta",
    rating: 4.8,
    thumbnailUrl: null,
    tag: "Trending",
    isDemo: true,
  },
  {
    id: "biz-demo-cyber-sec",
    title: "Enterprise Cybersecurity & Zero-Trust Architecture",
    description:
      "Secure cloud workloads, APIs, IAM policies, and incident response workflows across enterprise teams.",
    category: "Cybersecurity",
    level: "Intermediate",
    durationMinutes: 360,
    durationLabel: "6h 00m",
    instructorName: "Elena Rostova",
    rating: 4.8,
    thumbnailUrl: null,
    tag: "Popular",
    isDemo: true,
  },
  {
    id: "biz-demo-db-postgres",
    title: "PostgreSQL Performance, Indexing & High Availability",
    description:
      "Master query planning, indexing strategies, partitioning, and resilient database operations.",
    category: "Database Management",
    level: "Intermediate",
    durationMinutes: 300,
    durationLabel: "5h 00m",
    instructorName: "David Kim",
    rating: 4.7,
    thumbnailUrl: null,
    tag: "Recommended",
    isDemo: true,
  },
  {
    id: "biz-demo-biz-mgmt",
    title: "Strategic Business Management & OKR Execution",
    description:
      "Align cross-functional teams around measurable quarterly objectives and operational excellence.",
    category: "Business Management",
    level: "Beginner",
    durationMinutes: 240,
    durationLabel: "4h 00m",
    instructorName: "Priya Nair",
    rating: 4.8,
    thumbnailUrl: null,
    tag: "Popular",
    isDemo: true,
  },
  {
    id: "biz-demo-leadership",
    title: "Engineering Leadership & High-Trust Team Management",
    description:
      "Coach engineers, run effective 1:1s, resolve technical trade-offs, and scale delivery culture.",
    category: "Leadership",
    level: "Intermediate",
    durationMinutes: 270,
    durationLabel: "4h 30m",
    instructorName: "Marcus Vance",
    rating: 4.9,
    thumbnailUrl: null,
    tag: "Featured",
    isDemo: true,
  },
  {
    id: "biz-demo-comm",
    title: "Executive Communication & Stakeholder Storytelling",
    description:
      "Present complex technical and business proposals clearly to executives and cross-functional partners.",
    category: "Communication",
    level: "Beginner",
    durationMinutes: 180,
    durationLabel: "3h 00m",
    instructorName: "Sophia Chen",
    rating: 4.7,
    thumbnailUrl: null,
    tag: "New",
    isDemo: true,
  },
  {
    id: "biz-demo-prof-dev",
    title: "Agile Product Delivery & Career Mastery",
    description:
      "Strengthen time management, cross-team collaboration, and structured problem solving.",
    category: "Professional Development",
    level: "Beginner",
    durationMinutes: 150,
    durationLabel: "2h 30m",
    instructorName: "Alex Rivera",
    rating: 4.6,
    thumbnailUrl: null,
    tag: "Recommended",
    isDemo: true,
  },
  {
    id: "biz-demo-data-sci",
    title: "Data Science Fundamentals with Python & Pandas",
    description:
      "Analyze business datasets, build statistical models, and communicate insights visually.",
    category: "Data Science",
    level: "Beginner",
    durationMinutes: 480,
    durationLabel: "8h 00m",
    instructorName: "Dr. Ananya Rao",
    rating: 4.8,
    thumbnailUrl: null,
    tag: "Trending",
    isDemo: true,
  },
];

function mapCategoryToBusinessDomain(rawCategory: string): string {
  const lower = rawCategory.toLowerCase();
  if (lower.includes("python")) return "Python";
  if (lower.includes("java") && !lower.includes("javascript")) return "Java";
  if (lower.includes("javascript") || lower.includes("react")) return "JavaScript";
  if (lower.includes("web")) return "Web Development";
  if (lower.includes("data")) return "Data Science";
  if (lower.includes("ai") || lower.includes("artificial")) return "Artificial Intelligence";
  if (lower.includes("machine")) return "Machine Learning";
  if (lower.includes("cloud") || lower.includes("aws") || lower.includes("devops")) {
    return "Cloud Computing";
  }
  if (lower.includes("cyber") || lower.includes("security")) return "Cybersecurity";
  return rawCategory || "Professional Development";
}

export function getDemoBusinessCatalogCourses(): BusinessCatalogCourse[] {
  const mappedExisting: BusinessCatalogCourse[] = DEMO_PUBLIC_COURSES.map((c, idx) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    category: mapCategoryToBusinessDomain(c.category),
    level: c.level,
    durationMinutes: c.duration_minutes ?? 360,
    durationLabel: c.duration_label,
    instructorName: c.instructor_name ?? "HRX Enterprise Faculty",
    rating: c.rating ?? null,
    thumbnailUrl: c.thumbnail_url,
    tag: c.is_top_rated
      ? "Featured"
      : c.is_new
        ? "New"
        : idx % 2 === 0
          ? "Popular"
          : "Trending",
    isDemo: true,
  }));
  return [...mappedExisting, ...ADDITIONAL_DEMO_BUSINESS_COURSES];
}
