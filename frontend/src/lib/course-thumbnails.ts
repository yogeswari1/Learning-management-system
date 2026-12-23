/**
 * Subject-specific course thumbnail resolver for HRX LMS.
 * Preserves existing uploaded thumbnails and falls back to subject-matched images.
 */

export const DEFAULT_COURSE_THUMBNAIL =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80";

const SUBJECT_THUMBNAILS: Array<{ keywords: string[]; url: string }> = [
  {
    keywords: ["java", "spring boot", "spring"],
    url: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["python", "django", "flask"],
    url: "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["react", "next.js", "nextjs", "frontend"],
    url: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["web", "html", "css", "javascript", "node", "express", "full stack", "fullstack"],
    url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["data science", "analytics", "statistics", "data analysis", "pandas", "power bi"],
    url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["machine learning", "deep learning", "generative ai", "artificial intelligence", "ai", "ml"],
    url: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["ui/ux", "ui", "ux", "figma", "design system", "design"],
    url: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["database", "sql", "mysql", "postgres", "mongodb"],
    url: "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["cloud", "aws", "azure", "gcp", "devops", "docker", "kubernetes"],
    url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80",
  },
  {
    keywords: ["cybersecurity", "security", "ethical hacking", "network"],
    url: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80",
  },
];

export function getCourseThumbnailUrl(
  title: string,
  existingUrl?: string | null,
  category?: string | null
): string {
  const trimmed = (existingUrl ?? "").trim();
  if (trimmed && /^https?:\/\/\S+$/i.test(trimmed)) {
    return trimmed;
  }
  const haystack = `${title} ${category ?? ""}`.toLowerCase();
  for (const entry of SUBJECT_THUMBNAILS) {
    if (entry.keywords.some((kw) => haystack.includes(kw))) {
      return entry.url;
    }
  }
  return DEFAULT_COURSE_THUMBNAIL;
}
