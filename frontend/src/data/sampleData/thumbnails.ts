function buildCourseSvgThumbnail(
  code: string,
  title: string,
  accentHex: string,
  subtitle: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#14243A"/>
      <stop offset="100%" stop-color="#1E3554"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#bg)"/>
  <circle cx="545" cy="72" r="96" fill="${accentHex}" fill-opacity="0.18"/>
  <circle cx="585" cy="300" r="64" fill="#8DBCC0" fill-opacity="0.14"/>
  <rect x="36" y="34" width="128" height="34" rx="8" fill="${accentHex}" fill-opacity="0.22" stroke="${accentHex}" stroke-opacity="0.7"/>
  <text x="100" y="56" text-anchor="middle" fill="#F8FAFC" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" letter-spacing="1.5">${code}</text>
  <text x="36" y="218" fill="#FFFFFF" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700">${title}</text>
  <text x="36" y="254" fill="#8DBCC0" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="500">${subtitle}</text>
  <rect x="36" y="294" width="96" height="6" rx="3" fill="${accentHex}"/>
  <text x="36" y="330" fill="#94A3B8" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="600" letter-spacing="1.2">HRX LMS · ENTERPRISE TRACK</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const COURSE_SAMPLE_THUMBNAILS = {
  pythonFullStack: buildCourseSvgThumbnail(
    "PY-401",
    "Python Full Stack",
    "#159A91",
    "APIs, TypeScript UI, Async Workers & Testing"
  ),
  javaProgramming: buildCourseSvgThumbnail(
    "JV-302",
    "Java Programming",
    "#E5A33D",
    "JVM Concurrency, Spring Architecture & Patterns"
  ),
  reactDevelopment: buildCourseSvgThumbnail(
    "RC-210",
    "React Development",
    "#159A91",
    "Modern Hooks, State Architecture & Accessibility"
  ),
  djangoBackend: buildCourseSvgThumbnail(
    "DJ-350",
    "Django Backend",
    "#16A36A",
    "DRF, PostgreSQL Optimization & JWT Security"
  ),
  awsCloud: buildCourseSvgThumbnail(
    "AWS-410",
    "AWS Cloud Computing",
    "#8DBCC0",
    "IAM, VPC Networking, ECS & Zero-Downtime Ops"
  ),
  devopsEngineering: buildCourseSvgThumbnail(
    "DO-420",
    "DevOps Engineering",
    "#E5A33D",
    "CI/CD Pipelines, Containers, IaC & Observability"
  ),
} as const;
