import type { CourseRecord } from "@/lib/courses-api";

export type CourseLevel = "Beginner" | "Intermediate" | "Advanced";

export interface DemoPublicCourse extends CourseRecord {
  level: CourseLevel;
  duration_label: string;
  published_label: string;
  is_new: boolean;
  is_top_rated: boolean;
  demo_engagement?: string;
  is_demo: true;
}

export interface DemoLearningTrack {
  id: string;
  title: string;
  subtitle: string;
  level_range: string;
  total_duration_label: string;
  target_outcome: string;
  course_ids: string[];
}

export const PUBLIC_MARKETPLACE_CATEGORIES = [
  "Python Programming",
  "Full Stack Web Development",
  "Java Development",
  "React.js",
  "Data Science",
  "Artificial Intelligence",
  "Machine Learning",
  "Cloud Computing",
  "AWS",
  "DevOps",
  "Cybersecurity",
  "UI/UX Design",
] as const;

function buildMarketplaceThumbnailSvg(
  tag: string,
  headline: string,
  subtitle: string,
  gradientStart: string,
  gradientEnd: string,
  accentColor: string
): string {
  const safeTag = tag.replace(/&/g, "&amp;");
  const safeHeadline = headline.replace(/&/g, "&amp;");
  const safeSubtitle = subtitle.replace(/&/g, "&amp;");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="cardBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${gradientStart}"/>
      <stop offset="100%" stop-color="${gradientEnd}"/>
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="18%" r="55%">
      <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="${accentColor}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="640" height="360" fill="url(#cardBg)"/>
  <rect width="640" height="360" fill="url(#glow)"/>
  <path d="M0 300 Q 190 250 380 310 T 640 275 L 640 360 L 0 360 Z" fill="#FFFFFF" fill-opacity="0.06"/>
  <rect x="42" y="38" width="210" height="32" rx="16" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-opacity="0.28"/>
  <text x="147" y="59" text-anchor="middle" fill="#FFFFFF" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="700" letter-spacing="0.8">${safeTag}</text>
  <circle cx="545" cy="96" r="46" fill="#FFFFFF" fill-opacity="0.10" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
  <path d="M535 80 L562 96 L535 112 Z" fill="#FFFFFF" fill-opacity="0.85"/>
  <text x="42" y="214" fill="#FFFFFF" font-family="Inter, system-ui, sans-serif" font-size="30" font-weight="800">${safeHeadline}</text>
  <text x="42" y="252" fill="#E2E8F0" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="500">${safeSubtitle}</text>
  <rect x="42" y="294" width="84" height="5" rx="2.5" fill="${accentColor}"/>
  <text x="42" y="328" fill="#CBD5E1" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="600" letter-spacing="1.2">HRX LMS Â· SAMPLE DEMO CATALOG</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Sample demo course catalogue exclusively for the public landing page & explorer UI
 * when live backend courses (/api/v1/courses/) are unavailable. Never persisted to PostgreSQL.
 */
export const DEMO_PUBLIC_COURSES: DemoPublicCourse[] = [
  {
    id: "demo-crs-python-masterclass",
    title: "Python Programming for Beginners",
    description:
      "Master clean Python 3.12 syntax, data structures, OOP architecture, testing with pytest, and automation scripts.",
    category: "Python Programming",
    category_id: "demo-cat-python",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "PYTHON PROGRAMMING",
      "Python for Beginners",
      "Core Syntax, OOP, Pytest & Production Tooling",
      "#4C1D95",
      "#1E1B4B",
      "#A78BFA"
    ),
    price: 499,
    currency: "INR",
    status: "published",
    level: "Beginner",
    duration_minutes: 960,
    duration_label: "16h 00m",
    rating: 4.9,
    reviews_count: 342,
    enrollments_count: 1480,
    is_trending: true,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Dec 2026",
    demo_engagement: "Demo: 1,480 learners enrolled",
    created_at: "2026-10-12T09:00:00Z",
    updated_at: "2026-12-08T10:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-fastapi-python",
    title: "Data Structures and Algorithms Using Python",
    description:
      "Master trees, graphs, dynamic programming, async Python backend APIs, and PostgreSQL algorithmic problem solving.",
    category: "Python Programming",
    category_id: "demo-cat-python",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "PYTHON PROGRAMMING",
      "DSA Using Python",
      "Algorithms, Data Structures & Backend Performance",
      "#5B21B6",
      "#312E81",
      "#C4B5FD"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 840,
    duration_label: "14h 00m",
    rating: 4.8,
    reviews_count: 198,
    enrollments_count: 890,
    is_trending: false,
    is_top_rated: true,
    is_new: true,
    published_label: "New Â· Dec 2026",
    created_at: "2026-12-10T10:00:00Z",
    updated_at: "2026-12-14T11:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-fullstack-django-react",
    title: "Full Stack Development with React and Django",
    description:
      "Architect complete enterprise web platforms uniting React TypeScript frontends with secure Django REST backends.",
    category: "Full Stack Web Development",
    category_id: "demo-cat-fullstack",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "FULL STACK WEB",
      "React & Django Full Stack",
      "End-to-End APIs, Auth & Production Cloud Deploy",
      "#6D28D9",
      "#1E293B",
      "#38BDF8"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 1440,
    duration_label: "24h 00m",
    rating: 4.9,
    reviews_count: 415,
    enrollments_count: 1620,
    is_trending: true,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Dec 2026",
    demo_engagement: "Demo: Top team pick",
    created_at: "2026-10-20T09:00:00Z",
    updated_at: "2026-12-11T14:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-fullstack-microservices",
    title: "Node.js Backend Development",
    description:
      "Build resilient Node.js and TypeScript web applications with clean REST contracts, PostgreSQL transactions, caching, and CI workflows.",
    category: "Full Stack Web Development",
    category_id: "demo-cat-fullstack",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "FULL STACK WEB",
      "Node.js Backend Systems",
      "REST Contracts, PostgreSQL & Caching Architecture",
      "#3730A3",
      "#0F172A",
      "#818CF8"
    ),
    price: 899,
    currency: "INR",
    status: "published",
    level: "Advanced",
    duration_minutes: 1200,
    duration_label: "20h 00m",
    rating: 4.7,
    reviews_count: 134,
    enrollments_count: 610,
    is_trending: false,
    is_top_rated: false,
    is_new: true,
    published_label: "New Â· Dec 2026",
    created_at: "2026-12-12T08:30:00Z",
    updated_at: "2026-12-15T09:15:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-java-spring",
    title: "Enterprise Java & Spring Boot Development",
    description:
      "Develop scalable enterprise services using Java 21 virtual threads, Spring Security, JPA, and Clean Architecture.",
    category: "Java Development",
    category_id: "demo-cat-java",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "JAVA DEVELOPMENT",
      "Enterprise Java & Spring",
      "Microservices, JVM Tuning & Domain Modeling",
      "#7C2D12",
      "#1E293B",
      "#FB923C"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 1140,
    duration_label: "19h 00m",
    rating: 4.8,
    reviews_count: 267,
    enrollments_count: 980,
    is_trending: true,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Nov 2026",
    demo_engagement: "Demo: 980 learners active",
    created_at: "2026-09-25T10:00:00Z",
    updated_at: "2026-11-28T16:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-react-architecture",
    title: "React.js Frontend Development",
    description:
      "Craft accessible, responsive React 19 interfaces with TypeScript, Tailwind CSS, routing, and Vitest test coverage.",
    category: "React.js",
    category_id: "demo-cat-react",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "REACT.JS",
      "React.js Frontend Dev",
      "Hooks, State Patterns, Accessibility & Vitest",
      "#1D4ED8",
      "#0F172A",
      "#38BDF8"
    ),
    price: 499,
    currency: "INR",
    status: "published",
    level: "Beginner",
    duration_minutes: 780,
    duration_label: "13h 00m",
    rating: 4.9,
    reviews_count: 310,
    enrollments_count: 1310,
    is_trending: true,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Dec 2026",
    demo_engagement: "Demo: 1,310 learners enrolled",
    created_at: "2026-10-08T09:00:00Z",
    updated_at: "2026-12-06T11:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-data-science-analytics",
    title: "Data Science with Python",
    description:
      "Transform raw enterprise datasets into actionable forecasts with Python, pandas, NumPy, SQL window analytics, and charts.",
    category: "Data Science",
    category_id: "demo-cat-ds",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "DATA SCIENCE",
      "Data Science with Python",
      "Pandas, Statistical Modeling & Executive Insights",
      "#0F766E",
      "#134E4A",
      "#2DD4BF"
    ),
    price: 499,
    currency: "INR",
    status: "published",
    level: "Beginner",
    duration_minutes: 900,
    duration_label: "15h 00m",
    rating: 4.8,
    reviews_count: 224,
    enrollments_count: 910,
    is_trending: false,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Nov 2026",
    created_at: "2026-10-18T11:00:00Z",
    updated_at: "2026-11-30T15:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-ai-llm-systems",
    title: "Artificial Intelligence Essentials",
    description:
      "Design retrieval-augmented AI workflows, prompt evaluation harnesses, guardrails, and structured tool agents.",
    category: "Artificial Intelligence",
    category_id: "demo-cat-ai",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "ARTIFICIAL INTELLIGENCE",
      "AI Essentials & LLM Systems",
      "RAG Pipelines, Evals & Production Guardrails",
      "#6D28D9",
      "#4C1D95",
      "#F472B6"
    ),
    price: 899,
    currency: "INR",
    status: "published",
    level: "Advanced",
    duration_minutes: 1080,
    duration_label: "18h 00m",
    rating: 4.9,
    reviews_count: 289,
    enrollments_count: 1540,
    is_trending: true,
    is_top_rated: true,
    is_new: true,
    published_label: "New Â· Dec 2026",
    demo_engagement: "Demo: Fastest growing track",
    created_at: "2026-12-14T09:00:00Z",
    updated_at: "2026-12-16T10:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-ml-production",
    title: "Deep Learning with Python",
    description:
      "Train neural networks and gradient-boosted Python models, track feature drift, and deploy reproducible inference pipelines.",
    category: "Machine Learning",
    category_id: "demo-cat-ml",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "MACHINE LEARNING",
      "Deep Learning with Python",
      "Neural Nets, Feature Stores & MLOps Pipelines",
      "#4338CA",
      "#1E1B4B",
      "#A78BFA"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 1020,
    duration_label: "17h 00m",
    rating: 4.8,
    reviews_count: 176,
    enrollments_count: 740,
    is_trending: false,
    is_top_rated: true,
    is_new: true,
    published_label: "New Â· Dec 2026",
    created_at: "2026-12-11T13:00:00Z",
    updated_at: "2026-12-15T16:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-ml-foundations",
    title: "Machine Learning Fundamentals",
    description:
      "Build mathematical intuition for regression, classification, validation metrics, and clean model evaluation.",
    category: "Machine Learning",
    category_id: "demo-cat-ml",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "MACHINE LEARNING",
      "Machine Learning Core",
      "Regression, Classification & Cross-Validation",
      "#5B21B6",
      "#1E293B",
      "#C084FC"
    ),
    price: 499,
    currency: "INR",
    status: "published",
    level: "Beginner",
    duration_minutes: 660,
    duration_label: "11h 00m",
    rating: 4.7,
    reviews_count: 142,
    enrollments_count: 690,
    is_trending: false,
    is_top_rated: false,
    is_new: false,
    published_label: "Updated Nov 2026",
    created_at: "2026-10-28T09:00:00Z",
    updated_at: "2026-11-24T12:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-cloud-foundations",
    title: "Linux and System Administration",
    description:
      "Understand distributed Linux cloud hosts, VPC networking, IAM boundaries, load balancing, and resilient multi-zone operations.",
    category: "Cloud Computing",
    category_id: "demo-cat-cloud",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "CLOUD COMPUTING",
      "Linux & Cloud Admin",
      "Networking, IAM Governance & High Availability",
      "#0369A1",
      "#0F172A",
      "#38BDF8"
    ),
    price: 499,
    currency: "INR",
    status: "published",
    level: "Beginner",
    duration_minutes: 720,
    duration_label: "12h 00m",
    rating: 4.7,
    reviews_count: 205,
    enrollments_count: 860,
    is_trending: false,
    is_top_rated: false,
    is_new: false,
    published_label: "Updated Dec 2026",
    created_at: "2026-10-15T10:00:00Z",
    updated_at: "2026-12-03T09:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-aws-architect",
    title: "AWS Solutions & Serverless Architecture",
    description:
      "Deploy production workloads on AWS ECS, Lambda, RDS PostgreSQL, S3, and CloudWatch observability stacks.",
    category: "AWS",
    category_id: "demo-cat-aws",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "AWS CLOUD",
      "AWS Serverless & RDS Ops",
      "ECS, Lambda, VPC Security & Cost Controls",
      "#1E293B",
      "#0F172A",
      "#F59E0B"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 1140,
    duration_label: "19h 00m",
    rating: 4.9,
    reviews_count: 356,
    enrollments_count: 1410,
    is_trending: true,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Dec 2026",
    demo_engagement: "Demo: 1,410 learners enrolled",
    created_at: "2026-10-02T08:00:00Z",
    updated_at: "2026-12-09T11:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-devops-cicd",
    title: "Docker, Kubernetes & CI/CD Pipelines",
    description:
      "Automate DevOps CI/CD delivery pipelines, container image hardening, Terraform IaC, and zero-downtime Kubernetes rollouts.",
    category: "DevOps",
    category_id: "demo-cat-devops",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "DEVOPS",
      "Docker, K8s & CI/CD",
      "Terraform IaC, GitHub Actions & SRE Metrics",
      "#065F46",
      "#0F172A",
      "#34D399"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 1080,
    duration_label: "18h 00m",
    rating: 4.8,
    reviews_count: 238,
    enrollments_count: 1120,
    is_trending: true,
    is_top_rated: true,
    is_new: false,
    published_label: "Updated Dec 2026",
    demo_engagement: "Demo: High team completion",
    created_at: "2026-10-22T09:00:00Z",
    updated_at: "2026-12-07T15:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-cybersecurity-appsec",
    title: "Cybersecurity Fundamentals",
    description:
      "Harden APIs against OWASP Top 10 threats, enforce JWT token rotation, audit secrets, and lead incident response.",
    category: "Cybersecurity",
    category_id: "demo-cat-security",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "CYBERSECURITY",
      "Cybersecurity Core",
      "OWASP Hardening, JWT Audits & Threat Modeling",
      "#991B1B",
      "#1E1B4B",
      "#F87171"
    ),
    price: 699,
    currency: "INR",
    status: "published",
    level: "Intermediate",
    duration_minutes: 900,
    duration_label: "15h 00m",
    rating: 4.8,
    reviews_count: 164,
    enrollments_count: 720,
    is_trending: false,
    is_top_rated: true,
    is_new: true,
    published_label: "New Â· Dec 2026",
    created_at: "2026-12-13T10:00:00Z",
    updated_at: "2026-12-16T08:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-uiux-systems",
    title: "UI/UX Design with Figma",
    description:
      "Create scalable component tokens, WCAG-compliant SaaS workflows, responsive grid layouts, and interactive Figma prototypes.",
    category: "UI/UX Design",
    category_id: "demo-cat-uiux",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "UI/UX DESIGN",
      "UI/UX Design with Figma",
      "Design Tokens, Figma Workflows & WCAG AA UX",
      "#701A75",
      "#1E1B4B",
      "#E879F9"
    ),
    price: 499,
    currency: "INR",
    status: "published",
    level: "Beginner",
    duration_minutes: 600,
    duration_label: "10h 00m",
    rating: 4.9,
    reviews_count: 215,
    enrollments_count: 950,
    is_trending: false,
    is_top_rated: true,
    is_new: true,
    published_label: "New Â· Dec 2026",
    created_at: "2026-12-15T11:00:00Z",
    updated_at: "2026-12-16T12:00:00Z",
    is_demo: true,
  },
  {
    id: "demo-crs-cloud-zero-trust",
    title: "Network Security and Administration",
    description:
      "Combine cloud zero-trust network governance, VPC segmentation, and identity-aware workload policies across AWS environments.",
    category: "Cloud Computing",
    category_id: "demo-cat-cloud",
    thumbnail_url: buildMarketplaceThumbnailSvg(
      "CLOUD COMPUTING",
      "Network Security & Admin",
      "Zero-Trust Guardrails, VPC Policies & Compliance",
      "#312E81",
      "#0F172A",
      "#60A5FA"
    ),
    price: 899,
    currency: "INR",
    status: "published",
    level: "Advanced",
    duration_minutes: 720,
    duration_label: "12h 00m",
    rating: 4.7,
    reviews_count: 92,
    enrollments_count: 430,
    is_trending: false,
    is_top_rated: false,
    is_new: true,
    published_label: "New Â· Dec 2026",
    created_at: "2026-12-16T07:00:00Z",
    updated_at: "2026-12-16T14:00:00Z",
    is_demo: true,
  },
];

/** Curated demo starting tracks grouping sample courses into clear career paths. */
export const DEMO_LEARNING_TRACKS: DemoLearningTrack[] = [
  {
    id: "track-python-dev",
    title: "Python Developer Starter Track",
    subtitle:
      "Build from Python fundamentals into production backend APIs and analytical workflows.",
    level_range: "Beginner â†’ Intermediate",
    total_duration_label: "45h 00m Â· 3 Demo Courses",
    target_outcome: "Backend Python Engineer Readiness",
    course_ids: [
      "demo-crs-python-masterclass",
      "demo-crs-fastapi-python",
      "demo-crs-data-science-analytics",
    ],
  },
  {
    id: "track-fullstack-dev",
    title: "Full Stack Developer Track",
    subtitle:
      "Master React 19 interfaces, accessible design systems, and Django/TypeScript API engineering.",
    level_range: "Beginner â†’ Advanced",
    total_duration_label: "47h 00m Â· 3 Demo Courses",
    target_outcome: "Full Stack SaaS Application Builder",
    course_ids: [
      "demo-crs-react-architecture",
      "demo-crs-uiux-systems",
      "demo-crs-fullstack-django-react",
    ],
  },
  {
    id: "track-cloud-devops",
    title: "Cloud & DevOps Starter Track",
    subtitle:
      "Progress from cloud networking foundations to AWS serverless infrastructure and Kubernetes CI/CD.",
    level_range: "Beginner â†’ Intermediate",
    total_duration_label: "49h 00m Â· 3 Demo Courses",
    target_outcome: "Cloud & Platform Engineering Readiness",
    course_ids: [
      "demo-crs-cloud-foundations",
      "demo-crs-aws-architect",
      "demo-crs-devops-cicd",
    ],
  },
  {
    id: "track-ai-ml",
    title: "AI & Machine Learning Starter Track",
    subtitle:
      "Combine analytics, ML foundations, MLOps deployment, and enterprise LLM application engineering.",
    level_range: "Beginner â†’ Advanced",
    total_duration_label: "50h 00m Â· 3 Demo Courses",
    target_outcome: "Applied AI & ML Systems Developer",
    course_ids: [
      "demo-crs-data-science-analytics",
      "demo-crs-ml-production",
      "demo-crs-ai-llm-systems",
    ],
  },
];
















