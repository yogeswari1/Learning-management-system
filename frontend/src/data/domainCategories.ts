import type { CourseRecord } from "@/lib/courses-api";

export interface DomainTopicItem {
  label: string;
  slug: string;
  keywords: readonly string[];
  exactCategories?: readonly string[];
}

export interface DomainSubcategoryItem {
  label: string;
  slug: string;
  exactCategories?: readonly string[];
  keywords?: readonly string[];
  topics?: readonly DomainTopicItem[];
}

export interface DomainCategoryItem {
  label: string;
  slug: string;
  subcategories: readonly DomainSubcategoryItem[];
}

export function slugifyNavSegment(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return false;
  if (/^[a-z0-9]+$/.test(kw)) {
    return new RegExp(`\\b${escapeRegExp(kw)}\\b`, "i").test(haystack);
  }
  return haystack.includes(kw);
}

const DEVELOPMENT_WEB_TOPICS: readonly DomainTopicItem[] = [
  { label: "HTML", slug: "html", keywords: ["html"] },
  { label: "CSS", slug: "css", keywords: ["css", "tailwind"] },
  { label: "JavaScript", slug: "javascript", keywords: ["javascript"] },
  {
    label: "React",
    slug: "react",
    exactCategories: ["react.js"],
    keywords: ["react", "react.js", "react 19"],
  },
  { label: "Angular", slug: "angular", keywords: ["angular"] },
  { label: "Node.js", slug: "node-js", keywords: ["node.js", "nodejs"] },
  { label: "Django", slug: "django", keywords: ["django"] },
  {
    label: "Full Stack",
    slug: "full-stack",
    exactCategories: ["full stack web development"],
    keywords: ["full stack", "full-stack"],
  },
];

/** Structured 10-domain taxonomy mapping HRX LMS courses and topics hierarchically without duplicating records. */
export const DOMAIN_CATEGORIES: readonly DomainCategoryItem[] = [
  {
    label: "Development",
    slug: "development",
    subcategories: [
      {
        label: "Web Development",
        slug: "web-development",
        exactCategories: [
          "web development",
          "full stack web development",
          "react.js",
        ],
        keywords: ["django", "react", "web system", "web application", "full stack"],
        topics: DEVELOPMENT_WEB_TOPICS,
      },
      {
        label: "Mobile App Development",
        slug: "mobile-app-development",
        exactCategories: ["mobile app development"],
        keywords: ["mobile app", "react native", "flutter", "ios", "android"],
        topics: [
          { label: "React Native", slug: "react-native", keywords: ["react native"] },
          { label: "Flutter", slug: "flutter", keywords: ["flutter"] },
          { label: "iOS", slug: "ios", keywords: ["ios", "swift"] },
          { label: "Android", slug: "android", keywords: ["android", "kotlin"] },
        ],
      },
      {
        label: "Software Development",
        slug: "software-development",
        exactCategories: [
          "programming",
          "python programming",
          "java development",
          "full stack web development",
          "web development",
        ],
        keywords: ["clean architecture", "microservices", "enterprise engineering"],
        topics: [
          {
            label: "Python",
            slug: "python",
            exactCategories: ["python programming"],
            keywords: ["python"],
          },
          {
            label: "Java",
            slug: "java",
            exactCategories: ["java development"],
            keywords: ["java"],
          },
          { label: "TypeScript", slug: "typescript", keywords: ["typescript"] },
          {
            label: "Microservices",
            slug: "microservices",
            keywords: ["microservices"],
          },
        ],
      },
      {
        label: "Programming Languages",
        slug: "programming-languages",
        exactCategories: [
          "programming",
          "python programming",
          "java development",
        ],
        keywords: ["python", "java", "typescript", "javascript"],
        topics: [
          {
            label: "Python",
            slug: "python",
            exactCategories: ["python programming"],
            keywords: ["python"],
          },
          {
            label: "Java",
            slug: "java",
            exactCategories: ["java development"],
            keywords: ["java"],
          },
          { label: "TypeScript", slug: "typescript", keywords: ["typescript"] },
          { label: "JavaScript", slug: "javascript", keywords: ["javascript"] },
        ],
      },
      {
        label: "Game Development",
        slug: "game-development",
        exactCategories: ["game development"],
        keywords: ["game development", "unity", "unreal engine"],
        topics: [
          { label: "Unity", slug: "unity", keywords: ["unity"] },
          { label: "Unreal Engine", slug: "unreal-engine", keywords: ["unreal"] },
        ],
      },
      {
        label: "Database Development",
        slug: "database-development",
        exactCategories: ["database management", "database development"],
        keywords: ["postgresql", "sql", "database"],
        topics: [
          { label: "PostgreSQL", slug: "postgresql", keywords: ["postgresql"] },
          { label: "SQL", slug: "sql", keywords: ["sql"] },
          {
            label: "Database Management",
            slug: "database-management",
            exactCategories: ["database management"],
            keywords: ["database"],
          },
        ],
      },
      {
        label: "Frontend Development",
        slug: "frontend-development",
        exactCategories: ["react.js"],
        keywords: ["react", "frontend", "tailwind", "typescript"],
        topics: [
          {
            label: "React",
            slug: "react",
            exactCategories: ["react.js"],
            keywords: ["react"],
          },
          { label: "TypeScript", slug: "typescript", keywords: ["typescript"] },
          { label: "HTML", slug: "html", keywords: ["html"] },
          { label: "CSS", slug: "css", keywords: ["css", "tailwind"] },
        ],
      },
      {
        label: "Backend Development",
        slug: "backend-development",
        keywords: ["django", "fastapi", "spring boot", "backend", "rest api"],
        topics: [
          { label: "Django", slug: "django", keywords: ["django"] },
          { label: "FastAPI", slug: "fastapi", keywords: ["fastapi"] },
          { label: "Spring Boot", slug: "spring-boot", keywords: ["spring boot"] },
          { label: "Node.js", slug: "node-js", keywords: ["node.js"] },
        ],
      },
      {
        label: "Full Stack Development",
        slug: "full-stack-development",
        exactCategories: ["full stack web development"],
        keywords: ["full stack", "full-stack"],
        topics: [
          {
            label: "Full Stack",
            slug: "full-stack",
            exactCategories: ["full stack web development"],
            keywords: ["full stack", "full-stack"],
          },
          { label: "Django", slug: "django", keywords: ["django"] },
          {
            label: "React",
            slug: "react",
            exactCategories: ["react.js"],
            keywords: ["react"],
          },
        ],
      },
      {
        label: "Data Science",
        slug: "data-science",
        exactCategories: ["data science"],
        keywords: ["data science", "pandas", "numpy"],
        topics: [
          {
            label: "Data Science",
            slug: "data-science",
            exactCategories: ["data science"],
            keywords: ["data science"],
          },
          { label: "Pandas", slug: "pandas", keywords: ["pandas"] },
          { label: "SQL", slug: "sql", keywords: ["sql"] },
        ],
      },
      {
        label: "Artificial Intelligence",
        slug: "artificial-intelligence",
        exactCategories: ["artificial intelligence"],
        keywords: ["artificial intelligence", "llm", "rag pipeline", "prompt"],
        topics: [
          { label: "LLM Systems", slug: "llm-systems", keywords: ["llm"] },
          { label: "RAG Pipelines", slug: "rag-pipelines", keywords: ["rag"] },
        ],
      },
      {
        label: "Machine Learning",
        slug: "machine-learning",
        exactCategories: ["machine learning"],
        keywords: ["machine learning", "scikit-learn", "mlops"],
        topics: [
          { label: "Scikit-Learn", slug: "scikit-learn", keywords: ["scikit-learn"] },
          { label: "MLOps", slug: "mlops", keywords: ["mlops"] },
        ],
      },
      {
        label: "Cloud Development",
        slug: "cloud-development",
        exactCategories: ["aws", "cloud computing"],
        keywords: ["serverless", "lambda", "cloud architecture", "aws"],
        topics: [
          { label: "AWS", slug: "aws", exactCategories: ["aws"], keywords: ["aws"] },
          { label: "Serverless", slug: "serverless", keywords: ["serverless", "lambda"] },
        ],
      },
    ],
  },
  {
    label: "Business",
    slug: "business",
    subcategories: [
      { label: "Entrepreneurship", slug: "entrepreneurship" },
      { label: "Management", slug: "management" },
      { label: "Communication", slug: "communication" },
      { label: "Business Strategy", slug: "business-strategy" },
      { label: "Operations", slug: "operations" },
      { label: "Project Management", slug: "project-management" },
      { label: "Business Analytics", slug: "business-analytics" },
      { label: "Leadership", slug: "leadership" },
      { label: "Human Resources", slug: "human-resources" },
    ],
  },
  {
    label: "Finance & Accounting",
    slug: "finance-accounting",
    subcategories: [
      { label: "Accounting & Bookkeeping", slug: "accounting-bookkeeping" },
      { label: "Finance", slug: "finance" },
      { label: "Financial Modeling & Analysis", slug: "financial-modeling-analysis" },
      { label: "Investing & Trading", slug: "investing-trading" },
      { label: "Cryptocurrency & Blockchain", slug: "cryptocurrency-blockchain" },
      { label: "Taxation", slug: "taxation" },
      { label: "Banking", slug: "banking" },
    ],
  },
  {
    label: "IT & Software",
    slug: "it-software",
    subcategories: [
      { label: "IT Certifications", slug: "it-certifications" },
      {
        label: "Network & Security",
        slug: "network-security",
        keywords: ["vpc", "zero-trust", "iam", "network security"],
      },
      {
        label: "Cybersecurity",
        slug: "cybersecurity",
        exactCategories: ["cybersecurity"],
        keywords: ["cybersecurity", "appsec", "owasp"],
      },
      {
        label: "DevOps",
        slug: "devops",
        exactCategories: ["devops"],
        keywords: ["devops", "docker", "kubernetes", "terraform", "ci/cd"],
        topics: [
          { label: "Docker", slug: "docker", keywords: ["docker"] },
          { label: "Kubernetes", slug: "kubernetes", keywords: ["kubernetes"] },
          { label: "Terraform", slug: "terraform", keywords: ["terraform"] },
        ],
      },
      {
        label: "Cloud Computing",
        slug: "cloud-computing",
        exactCategories: ["cloud computing", "aws"],
        keywords: ["cloud computing", "aws", "cloud"],
        topics: [
          { label: "AWS", slug: "aws", exactCategories: ["aws"], keywords: ["aws"] },
          { label: "Cloud Architecture", slug: "cloud-architecture", keywords: ["cloud architecture", "vpc"] },
        ],
      },
      {
        label: "Operating Systems",
        slug: "operating-systems",
        keywords: ["linux", "system administration"],
      },
      { label: "IT Support", slug: "it-support" },
      { label: "Software Tools", slug: "software-tools" },
    ],
  },
  {
    label: "Office Productivity",
    slug: "office-productivity",
    subcategories: [
      { label: "Microsoft Excel", slug: "microsoft-excel" },
      { label: "Microsoft PowerPoint", slug: "microsoft-powerpoint" },
      { label: "Microsoft Word", slug: "microsoft-word" },
      { label: "Google Workspace", slug: "google-workspace" },
      { label: "Productivity Tools", slug: "productivity-tools" },
      { label: "Data Visualization", slug: "data-visualization" },
    ],
  },
  {
    label: "Personal Development",
    slug: "personal-development",
    subcategories: [
      { label: "Personal Transformation", slug: "personal-transformation" },
      { label: "Productivity", slug: "productivity" },
      { label: "Leadership", slug: "leadership" },
      { label: "Career Development", slug: "career-development" },
      { label: "Communication Skills", slug: "communication-skills" },
      { label: "Time Management", slug: "time-management" },
      { label: "Stress Management", slug: "stress-management" },
    ],
  },
  {
    label: "Design",
    slug: "design",
    subcategories: [
      {
        label: "Web Design",
        slug: "web-design",
        keywords: ["responsive grid", "design system"],
      },
      { label: "Graphic Design", slug: "graphic-design" },
      {
        label: "UI/UX Design",
        slug: "ui-ux-design",
        exactCategories: ["ui/ux design"],
        keywords: ["ui/ux", "design system", "wcag"],
        topics: [
          { label: "Design Systems", slug: "design-systems", keywords: ["design system"] },
          { label: "Accessibility", slug: "accessibility", keywords: ["accessibility", "wcag"] },
          { label: "Figma", slug: "figma", keywords: ["figma"] },
        ],
      },
      {
        label: "User Experience",
        slug: "user-experience",
        exactCategories: ["ui/ux design"],
        keywords: ["ux", "accessibility"],
      },
      { label: "Figma", slug: "figma", keywords: ["figma"] },
      { label: "3D & Animation", slug: "3d-animation" },
      { label: "Interior Design", slug: "interior-design" },
      { label: "Design Tools", slug: "design-tools", keywords: ["figma"] },
    ],
  },
  {
    label: "Marketing",
    slug: "marketing",
    subcategories: [
      { label: "Digital Marketing", slug: "digital-marketing" },
      { label: "Search Engine Optimization", slug: "seo" },
      { label: "Social Media Marketing", slug: "social-media-marketing" },
      { label: "Content Marketing", slug: "content-marketing" },
      { label: "Email Marketing", slug: "email-marketing" },
      { label: "Branding", slug: "branding" },
      { label: "Marketing Analytics", slug: "marketing-analytics" },
    ],
  },
  {
    label: "Health & Fitness",
    slug: "health-fitness",
    subcategories: [
      { label: "Fitness", slug: "fitness" },
      { label: "General Health", slug: "general-health" },
      { label: "Sports", slug: "sports" },
      { label: "Nutrition", slug: "nutrition" },
      { label: "Yoga", slug: "yoga" },
      { label: "Mental Wellness", slug: "mental-wellness" },
    ],
  },
  {
    label: "Music",
    slug: "music",
    subcategories: [
      { label: "Music Production", slug: "music-production" },
      { label: "Instruments", slug: "instruments" },
      { label: "Music Theory", slug: "music-theory" },
      { label: "Singing", slug: "singing" },
      { label: "Audio Engineering", slug: "audio-engineering" },
    ],
  },
] as const;

export function findDomainBySlug(
  domainParam: string | null | undefined
): DomainCategoryItem | undefined {
  if (!domainParam) return undefined;
  const normalized = slugifyNavSegment(domainParam);
  return DOMAIN_CATEGORIES.find(
    (d) => d.slug === normalized || slugifyNavSegment(d.label) === normalized
  );
}

export function findSubcategoryBySlug(
  domain: DomainCategoryItem | undefined,
  subParam: string | null | undefined
): DomainSubcategoryItem | undefined {
  if (!subParam) return undefined;
  const normalized = slugifyNavSegment(subParam);
  if (domain) {
    return domain.subcategories.find(
      (s) => s.slug === normalized || slugifyNavSegment(s.label) === normalized
    );
  }
  for (const d of DOMAIN_CATEGORIES) {
    const match = d.subcategories.find(
      (s) => s.slug === normalized || slugifyNavSegment(s.label) === normalized
    );
    if (match) return match;
  }
  return undefined;
}

export function findTopicBySlug(
  subcategory: DomainSubcategoryItem | undefined,
  topicParam: string | null | undefined
): DomainTopicItem | undefined {
  if (!topicParam) return undefined;
  const normalized = slugifyNavSegment(topicParam);
  if (subcategory?.topics) {
    const hit = subcategory.topics.find(
      (t) => t.slug === normalized || slugifyNavSegment(t.label) === normalized
    );
    if (hit) return hit;
  }
  for (const domain of DOMAIN_CATEGORIES) {
    for (const sub of domain.subcategories) {
      const hit = sub.topics?.find(
        (t) => t.slug === normalized || slugifyNavSegment(t.label) === normalized
      );
      if (hit) return hit;
    }
  }
  return undefined;
}

function doesCourseMatchSubcategory(
  course: Pick<CourseRecord, "category" | "title" | "description">,
  sub: DomainSubcategoryItem
): boolean {
  const catLower = course.category.trim().toLowerCase();
  const subLabelLower = sub.label.trim().toLowerCase();
  if (catLower === subLabelLower) {
    return true;
  }
  if (sub.exactCategories?.some((c) => c.toLowerCase() === catLower)) {
    return true;
  }
  if (sub.keywords && sub.keywords.length > 0) {
    const haystack = `${course.title} ${course.description} ${course.category}`.toLowerCase();
    return sub.keywords.some((kw) => matchesKeyword(haystack, kw));
  }
  return false;
}

function doesCourseMatchTopic(
  course: Pick<CourseRecord, "category" | "title" | "description">,
  topic: DomainTopicItem
): boolean {
  const catLower = course.category.trim().toLowerCase();
  if (topic.exactCategories?.some((c) => c.toLowerCase() === catLower)) {
    return true;
  }
  const haystack = `${course.title} ${course.description} ${course.category}`.toLowerCase();
  return topic.keywords.some((kw) => matchesKeyword(haystack, kw));
}

export function doesCourseMatchDomainSelection(
  course: Pick<CourseRecord, "category" | "title" | "description">,
  selection: {
    domain?: string | null;
    subcategory?: string | null;
    topic?: string | null;
  }
): boolean {
  const domainObj = findDomainBySlug(selection.domain);
  const subObj = findSubcategoryBySlug(domainObj, selection.subcategory);
  const topicObj = findTopicBySlug(subObj, selection.topic);

  if (selection.topic) {
    if (topicObj) {
      if (subObj && !doesCourseMatchSubcategory(course, subObj)) {
        return false;
      }
      return doesCourseMatchTopic(course, topicObj);
    }
    const haystack = `${course.title} ${course.description} ${course.category}`.toLowerCase();
    return matchesKeyword(haystack, selection.topic.replace(/-/g, " "));
  }

  if (selection.subcategory) {
    if (subObj) {
      return doesCourseMatchSubcategory(course, subObj);
    }
    return (
      slugifyNavSegment(course.category) ===
      slugifyNavSegment(selection.subcategory)
    );
  }

  if (selection.domain) {
    if (domainObj) {
      if (
        course.category.trim().toLowerCase() === domainObj.label.toLowerCase()
      ) {
        return true;
      }
      return domainObj.subcategories.some((sub) =>
        doesCourseMatchSubcategory(course, sub)
      );
    }
    return (
      slugifyNavSegment(course.category) === slugifyNavSegment(selection.domain)
    );
  }

  return true;
}
