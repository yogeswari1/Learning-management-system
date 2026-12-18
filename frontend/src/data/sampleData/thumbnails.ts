function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildCourseSvgThumbnail(
  code: string,
  title: string,
  accentHex: string,
  subtitle: string
): string {
  const safeCode = escapeXml(code);
  const safeTitle = escapeXml(title);
  const safeSubtitle = escapeXml(subtitle);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#4C1D95"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#bg)"/>
  <circle cx="545" cy="72" r="96" fill="${accentHex}" fill-opacity="0.22"/>
  <circle cx="585" cy="300" r="64" fill="#DDD6FE" fill-opacity="0.14"/>
  <rect x="36" y="34" width="128" height="34" rx="8" fill="${accentHex}" fill-opacity="0.26" stroke="${accentHex}" stroke-opacity="0.75"/>
  <text x="100" y="56" text-anchor="middle" fill="#FFFFFF" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="700" letter-spacing="1.5">${safeCode}</text>
  <text x="36" y="218" fill="#FFFFFF" font-family="Inter, system-ui, sans-serif" font-size="30" font-weight="700">${safeTitle}</text>
  <text x="36" y="254" fill="#DDD6FE" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="500">${safeSubtitle}</text>
  <rect x="36" y="294" width="96" height="6" rx="3" fill="${accentHex}"/>
  <text x="36" y="330" fill="#C4B5FD" font-family="Inter, system-ui, sans-serif" font-size="12" font-weight="600" letter-spacing="1.2">HRX LMS · COURSE CATALOG</text>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const COURSE_SAMPLE_THUMBNAILS = {
  pythonFullStack: buildCourseSvgThumbnail(
    "WD-401",
    "Complete Web Development Bootcamp",
    "#8B5CF6",
    "Python, Django REST, React UI & Automated Testing"
  ),
  javaProgramming: buildCourseSvgThumbnail(
    "JV-302",
    "Java Programming & Advanced Concepts",
    "#A78BFA",
    "JVM Concurrency, Spring Architecture & Patterns"
  ),
  reactDevelopment: buildCourseSvgThumbnail(
    "JS-210",
    "Modern JavaScript & React Architecture",
    "#7C3AED",
    "TypeScript, React Hooks, Routing & Accessibility"
  ),
  djangoBackend: buildCourseSvgThumbnail(
    "DJ-350",
    "Backend Web Development with Django",
    "#6D28D9",
    "DRF, PostgreSQL Optimization & JWT Security"
  ),
  awsCloud: buildCourseSvgThumbnail(
    "AWS-410",
    "AWS Cloud Computing",
    "#A78BFA",
    "IAM, VPC Networking, ECS & Zero-Downtime Ops"
  ),
  devopsEngineering: buildCourseSvgThumbnail(
    "DO-420",
    "DevOps Engineering Fundamentals",
    "#8B5CF6",
    "CI/CD Pipelines, Containers, IaC & Observability"
  ),
} as const;
