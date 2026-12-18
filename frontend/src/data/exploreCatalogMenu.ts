import { DEMO_PUBLIC_COURSES, type DemoPublicCourse } from "@/data/demoPublicCourses";

export interface ExploreDomainGroup {
  id: string;
  label: string;
  subcategories: string[];
}

export const EXPLORE_DOMAIN_GROUPS: readonly ExploreDomainGroup[] = [
  {
    id: "software-development",
    label: "Software Development",
    subcategories: [
      "Python Programming",
      "Full Stack Web Development",
      "Java Development",
    ],
  },
  {
    id: "frontend-design",
    label: "Frontend & UI/UX",
    subcategories: ["React.js", "UI/UX Design", "Full Stack Web Development"],
  },
  {
    id: "data-ai-ml",
    label: "Data & AI Engineering",
    subcategories: [
      "Data Science",
      "Artificial Intelligence",
      "Machine Learning",
    ],
  },
  {
    id: "cloud-devops",
    label: "Cloud & DevOps",
    subcategories: ["Cloud Computing", "AWS", "DevOps"],
  },
  {
    id: "security-architecture",
    label: "Security & AppSec",
    subcategories: ["Cybersecurity", "Cloud Computing", "DevOps"],
  },
] as const;

export function getCoursesForSubcategories(
  subcategories: readonly string[]
): DemoPublicCourse[] {
  const allowed = new Set(subcategories);
  return DEMO_PUBLIC_COURSES.filter((course) => allowed.has(course.category));
}
