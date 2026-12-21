import type { CategoryRecord } from "@/lib/categories-api";
import type { CourseRecord } from "@/lib/courses-api";
import type { CourseModuleRecord } from "@/lib/modules-api";
import { COURSE_SAMPLE_THUMBNAILS } from "@/data/sampleData/thumbnails";

export const SAMPLE_CATEGORIES: CategoryRecord[] = [
  {
    id: "sample-cat-programming",
    name: "Programming",
    slug: "programming",
    description:
      "Core object-oriented, systems, and full-stack programming languages for enterprise engineering teams.",
    course_count: 2,
    status: "active",
    created_at: "2026-10-02T09:00:00Z",
    updated_at: "2026-12-10T11:30:00Z",
  },
  {
    id: "sample-cat-web-dev",
    name: "Web Development",
    slug: "web-development",
    description:
      "Modern frontend interfaces, REST API architecture, and accessible enterprise web applications.",
    course_count: 2,
    status: "active",
    created_at: "2026-10-04T10:15:00Z",
    updated_at: "2026-12-11T14:20:00Z",
  },
  {
    id: "sample-cat-cloud",
    name: "Cloud Computing",
    slug: "cloud-computing",
    description:
      "Enterprise cloud infrastructure, IAM governance, networking, and multi-region resilience on AWS.",
    course_count: 1,
    status: "active",
    created_at: "2026-10-09T08:45:00Z",
    updated_at: "2026-12-08T16:10:00Z",
  },
  {
    id: "sample-cat-devops",
    name: "DevOps",
    slug: "devops",
    description:
      "Continuous delivery pipelines, container orchestration, infrastructure as code, and SRE observability.",
    course_count: 1,
    status: "active",
    created_at: "2026-10-14T13:00:00Z",
    updated_at: "2026-12-12T09:45:00Z",
  },
  {
    id: "sample-cat-db",
    name: "Database Management",
    slug: "database-management",
    description:
      "Relational modeling, PostgreSQL indexing, high availability, and query performance tuning.",
    course_count: 0,
    status: "inactive",
    created_at: "2026-10-20T12:00:00Z",
    updated_at: "2026-11-29T17:05:00Z",
  },
];

export const SAMPLE_COURSES: CourseRecord[] = [
  {
    id: "sample-crs-python-fullstack",
    title: "Complete Web Development Bootcamp",
    description:
      "End-to-end enterprise engineering with Python 3.12, Django REST services, React TypeScript UIs, automated testing, and containerized deployments.",
    category: "Programming",
    category_id: "sample-cat-programming",
    thumbnail_url: COURSE_SAMPLE_THUMBNAILS.pythonFullStack,
    price: 499,
    currency: "INR",
    status: "published",
    created_at: "2026-10-05T09:00:00Z",
    updated_at: "2026-12-12T10:15:00Z",
  },
  {
    id: "sample-crs-java",
    title: "Java Programming and Advanced Concepts",
    description:
      "Production Java 21 fundamentals, concurrency patterns, clean domain design, and Spring Boot microservices for enterprise workloads.",
    category: "Programming",
    category_id: "sample-cat-programming",
    thumbnail_url: COURSE_SAMPLE_THUMBNAILS.javaProgramming,
    price: 449,
    currency: "INR",
    status: "published",
    created_at: "2026-10-11T10:30:00Z",
    updated_at: "2026-12-09T15:40:00Z",
  },
  {
    id: "sample-crs-react",
    title: "Modern JavaScript & React Architecture",
    description:
      "Component architecture, TypeScript strictness, accessible design systems, client-side routing, and Vitest verification for SaaS portals.",
    category: "Web Development",
    category_id: "sample-cat-web-dev",
    thumbnail_url: COURSE_SAMPLE_THUMBNAILS.reactDevelopment,
    price: 399,
    currency: "INR",
    status: "published",
    created_at: "2026-10-18T11:00:00Z",
    updated_at: "2026-12-14T08:50:00Z",
  },
  {
    id: "sample-crs-django",
    title: "Backend Web Development with Django",
    description:
      "Scalable Django 5 and DRF API engineering, custom user models, SimpleJWT token rotation, PostgreSQL migrations, and permission boundaries.",
    category: "Web Development",
    category_id: "sample-cat-web-dev",
    thumbnail_url: COURSE_SAMPLE_THUMBNAILS.djangoBackend,
    price: 429,
    currency: "INR",
    status: "published",
    created_at: "2026-10-25T14:20:00Z",
    updated_at: "2026-12-13T16:30:00Z",
  },
  {
    id: "sample-crs-aws",
    title: "AWS Cloud Computing",
    description:
      "Architect secure multi-tier AWS environments covering IAM least-privilege roles, VPC subnets, RDS PostgreSQL, ECS Fargate, and CloudWatch.",
    category: "Cloud Computing",
    category_id: "sample-cat-cloud",
    thumbnail_url: COURSE_SAMPLE_THUMBNAILS.awsCloud,
    price: 699,
    currency: "INR",
    status: "draft",
    created_at: "2026-11-04T09:15:00Z",
    updated_at: "2026-12-15T12:00:00Z",
  },
  {
    id: "sample-crs-devops",
    title: "DevOps Engineering Fundamentals",
    description:
      "Automated CI/CD pipelines, Docker multi-stage builds, Terraform infrastructure modules, blue-green releases, and incident telemetry.",
    category: "DevOps",
    category_id: "sample-cat-devops",
    thumbnail_url: COURSE_SAMPLE_THUMBNAILS.devopsEngineering,
    price: 699,
    currency: "INR",
    status: "archived",
    created_at: "2026-09-12T08:00:00Z",
    updated_at: "2026-11-28T17:10:00Z",
  },
];

export const SAMPLE_MODULES: CourseModuleRecord[] = [
  {
    id: "sample-mod-py-1",
    course_id: "sample-crs-python-fullstack",
    course_title: "Complete Web Development Bootcamp",
    title: "Python Core & Service Architecture",
    description:
      "Typed Python 3.12 foundations, virtual environments, dependency governance, and structured service boundaries.",
    order_index: 1,
    status: "published",
    media_items: [
      {
        id: "sample-media-py-1a",
        title: "Enterprise Python Architecture Walkthrough",
        media_type: "video",
        url: "https://media.hrx-lms.example/courses/python-fullstack/architecture.mp4",
        duration_seconds: 1420,
        file_size_bytes: 184_500_000,
      },
      {
        id: "sample-media-py-1b",
        title: "Python Engineering Style & Standards Guide",
        media_type: "pdf",
        url: "https://media.hrx-lms.example/courses/python-fullstack/standards-guide.pdf",
        duration_seconds: null,
        file_size_bytes: 2_450_000,
      },
    ],
    created_at: "2026-10-06T09:00:00Z",
    updated_at: "2026-12-11T10:00:00Z",
  },
  {
    id: "sample-mod-py-2",
    course_id: "sample-crs-python-fullstack",
    course_title: "Complete Web Development Bootcamp",
    title: "REST API Integration & React State",
    description:
      "Connecting Django REST endpoints with strongly typed frontend clients, token refresh flows, and Vitest test suites.",
    order_index: 2,
    status: "published",
    media_items: [
      {
        id: "sample-media-py-2a",
        title: "Full Stack API Integration Lab",
        media_type: "video",
        url: "https://media.hrx-lms.example/courses/python-fullstack/api-integration.mp4",
        duration_seconds: 1860,
        file_size_bytes: 242_000_000,
      },
    ],
    created_at: "2026-10-08T11:30:00Z",
    updated_at: "2026-12-12T09:15:00Z",
  },
  {
    id: "sample-mod-java-1",
    course_id: "sample-crs-java",
    course_title: "Java Programming and Advanced Concepts",
    title: "JVM Memory Model & Virtual Threads",
    description:
      "High-throughput concurrency with Java 21 virtual threads, structured concurrency, and GC diagnostics.",
    order_index: 1,
    status: "published",
    media_items: [
      {
        id: "sample-media-java-1a",
        title: "Virtual Threads Deep Dive",
        media_type: "video",
        url: "https://media.hrx-lms.example/courses/java/virtual-threads.mp4",
        duration_seconds: 1640,
        file_size_bytes: 210_400_000,
      },
    ],
    created_at: "2026-10-12T10:00:00Z",
    updated_at: "2026-12-08T14:20:00Z",
  },
  {
    id: "sample-mod-java-2",
    course_id: "sample-crs-java",
    course_title: "Java Programming and Advanced Concepts",
    title: "Spring Boot Production Patterns",
    description:
      "Transactional boundaries, repository tuning, and Spring Security integration.",
    order_index: 2,
    status: "published",
    media_items: [
      {
        id: "sample-media-java-2a",
        title: "Spring Transaction Lab Workbook",
        media_type: "document",
        url: "https://media.hrx-lms.example/courses/java/spring-workbook.docx",
        duration_seconds: null,
        file_size_bytes: 4_120_000,
      },
    ],
    created_at: "2026-10-15T13:15:00Z",
    updated_at: "2026-12-09T11:00:00Z",
  },
  {
    id: "sample-mod-react-1",
    course_id: "sample-crs-react",
    course_title: "Modern JavaScript & React Architecture",
    title: "Design Systems with Tailwind & shadcn/ui",
    description:
      "Building reusable accessible UI primitives, semantic color tokens, and responsive layouts.",
    order_index: 1,
    status: "published",
    media_items: [
      {
        id: "sample-media-react-1a",
        title: "Accessible SaaS Component Architecture",
        media_type: "video",
        url: "https://media.hrx-lms.example/courses/react/design-systems.mp4",
        duration_seconds: 1290,
        file_size_bytes: 165_800_000,
      },
    ],
    created_at: "2026-10-19T12:00:00Z",
    updated_at: "2026-12-13T10:45:00Z",
  },
  {
    id: "sample-mod-react-2",
    course_id: "sample-crs-react",
    course_title: "Modern JavaScript & React Architecture",
    title: "Routing, Hooks & Testing Strategy",
    description:
      "Protected route composition, custom hooks for async resources, and Testing Library coverage.",
    order_index: 2,
    status: "published",
    media_items: [
      {
        id: "sample-media-react-2a",
        title: "React Testing Reference Deck",
        media_type: "pdf",
        url: "https://media.hrx-lms.example/courses/react/testing-deck.pdf",
        duration_seconds: null,
        file_size_bytes: 3_680_000,
      },
    ],
    created_at: "2026-10-22T15:00:00Z",
    updated_at: "2026-12-14T08:30:00Z",
  },
  {
    id: "sample-mod-django-1",
    course_id: "sample-crs-django",
    course_title: "Backend Web Development with Django",
    title: "Custom User Models & JWT Security",
    description:
      "Implementing email-based authentication, Super Admin permission guards, and refresh token blacklisting.",
    order_index: 1,
    status: "published",
    media_items: [
      {
        id: "sample-media-dj-1a",
        title: "SimpleJWT Rotation & Blacklist Walkthrough",
        media_type: "video",
        url: "https://media.hrx-lms.example/courses/django/jwt-security.mp4",
        duration_seconds: 1510,
        file_size_bytes: 196_300_000,
      },
    ],
    created_at: "2026-10-26T10:00:00Z",
    updated_at: "2026-12-11T16:40:00Z",
  },
  {
    id: "sample-mod-django-2",
    course_id: "sample-crs-django",
    course_title: "Backend Web Development with Django",
    title: "PostgreSQL Migrations & Query Tuning",
    description:
      "Designing indexed schemas, avoiding N+1 queries with select_related/prefetch_related, and safe rollouts.",
    order_index: 2,
    status: "published",
    media_items: [
      {
        id: "sample-media-dj-2a",
        title: "PostgreSQL Indexing Checklist",
        media_type: "pdf",
        url: "https://media.hrx-lms.example/courses/django/postgres-checklist.pdf",
        duration_seconds: null,
        file_size_bytes: 1_940_000,
      },
    ],
    created_at: "2026-10-29T14:30:00Z",
    updated_at: "2026-12-13T13:20:00Z",
  },
  {
    id: "sample-mod-aws-1",
    course_id: "sample-crs-aws",
    course_title: "AWS Cloud Computing",
    title: "VPC Design & Zero-Trust IAM",
    description:
      "Private subnet isolation, NAT gateways, IAM boundary policies, and KMS encryption defaults.",
    order_index: 1,
    status: "draft",
    media_items: [
      {
        id: "sample-media-aws-1a",
        title: "Enterprise VPC Blueprint Audio Briefing",
        media_type: "audio",
        url: "https://media.hrx-lms.example/courses/aws/vpc-briefing.mp3",
        duration_seconds: 980,
        file_size_bytes: 28_400_000,
      },
    ],
    created_at: "2026-11-05T09:45:00Z",
    updated_at: "2026-12-15T11:15:00Z",
  },
  {
    id: "sample-mod-devops-1",
    course_id: "sample-crs-devops",
    course_title: "DevOps Engineering Fundamentals",
    title: "CI/CD Pipelines & Terraform Modules",
    description:
      "Declarative infrastructure provisioning, artifact signing, and automated smoke gates.",
    order_index: 1,
    status: "published",
    media_items: [
      {
        id: "sample-media-do-1a",
        title: "GitHub Actions Production Pipeline Lab",
        media_type: "scorm",
        url: "https://media.hrx-lms.example/courses/devops/cicd-scorm-package.zip",
        duration_seconds: 2100,
        file_size_bytes: 312_000_000,
      },
    ],
    created_at: "2026-09-14T10:15:00Z",
    updated_at: "2026-11-28T17:00:00Z",
  },
];





