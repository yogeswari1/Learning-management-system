import { HelpCategoryLayout } from "@/pages/instructor/help/HelpCategoryLayout";

export function HelpCourseBuildingPage() {
  return (
    <HelpCategoryLayout
      category="Course Building"
      description="Plan your curriculum, record HD video lessons, add quizzes and assignments, and meet HRX LMS quality standards."
      articles={[
        {
          title: "Structuring Sections, Lectures, and Assessments",
          summary: "Build engaging modules that combine concise video lessons with hands-on practice.",
          steps: [
            "Click Create New Course to set your title, category, level, and thumbnail.",
            "Add sections and upload video lectures or downloadable resources.",
            "Attach quizzes and assignments to reinforce key concepts.",
          ],
        },
        {
          title: "Testing Your Audio & Video Quality",
          summary: "Use HRX LMS Test Video and Equipment Advice before recording your full course.",
          steps: [
            "Open Tools → Test Video to review framing, lighting, and audio clarity.",
            "Check Equipment Advice for recommended microphones, cameras, and lighting.",
          ],
        },
      ]}
      faqs={[
        { question: "What video resolution is recommended?", answer: "Record at 1920x1080 (16:9) so code, slides, and text remain sharp on all screens." },
        { question: "Can I add downloadable PDFs?", answer: "Yes, you can attach learning resources to any lecture in the curriculum editor." },
      ]}
      relatedLinks={[
        { label: "Create New Course", to: "/instructor/courses/new" },
        { label: "Test Video Tool", to: "/instructor/tools/test-video" },
        { label: "Equipment Advice", to: "/instructor/tools/equipment-advice" },
      ]}
    />
  );
}
