import { HelpCategoryLayout } from "@/pages/instructor/help/HelpCategoryLayout";

export function HelpCourseManagementPage() {
  return (
    <HelpCategoryLayout
      category="Course Management"
      description="Manage course statuses (Draft, Submitted, Under Review, Approved, Published, Rejected, Archived), curriculum, and updates."
      articles={[
        {
          title: "Understanding Course Workflow Statuses",
          summary: "Every HRX LMS course moves through a structured review and publishing lifecycle.",
          steps: [
            "New courses start in Draft so you can edit details, sections, and lectures.",
            "Submit for Review moves the course to Submitted and Under Review for Super Admin verification.",
            "Once Approved or Published, your course appears in the Learner Portal catalog.",
          ],
        },
        {
          title: "Editing Sections, Lectures, and Archiving",
          summary: "Keep your curriculum fresh or archive outdated courses without losing historical records.",
          steps: [
            "Open Instructor Portal → Courses and click Edit or Manage Curriculum.",
            "Add or reorder sections and lectures, then save changes.",
            "Use Unpublish to move a live course back to Draft if major updates are needed.",
          ],
        },
      ]}
      faqs={[
        { question: "Can I edit a course after it is published?", answer: "Yes. You can update course details and curriculum anytime from Instructor Courses." },
        { question: "What happens if a course is Rejected?", answer: "Review notes appear on the course card so you can address feedback and resubmit." },
      ]}
      relatedLinks={[
        { label: "Manage Instructor Courses", to: "/instructor/courses" },
        { label: "Create New Course", to: "/instructor/courses/new" },
      ]}
    />
  );
}
