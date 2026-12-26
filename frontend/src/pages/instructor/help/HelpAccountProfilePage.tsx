import { HelpCategoryLayout } from "@/pages/instructor/help/HelpCategoryLayout";

export function HelpAccountProfilePage() {
  return (
    <HelpCategoryLayout
      category="Account and Profile"
      description="Update your instructor bio, profile photo, notification preferences, and switch seamlessly between Learner and Instructor portals."
      articles={[
        {
          title: "Updating Your Instructor Profile",
          summary: "Your bio, headline, and expertise appear on your published course pages.",
          steps: [
            "Open Profile in the Instructor Portal sidebar.",
            "Update your display name, headline, and biography, then save.",
          ],
        },
        {
          title: "Switching Between Learner & Instructor Portals",
          summary: "Use one authenticated HRX LMS account for both learning and teaching.",
          steps: [
            "Click Switch to Learning in the top bar to return to the Learner Portal.",
            "Click Teach on HRX anytime to return to your Instructor Studio.",
          ],
        },
      ]}
      faqs={[
        { question: "Do I need a separate login for Instructor Portal?", answer: "No. Your existing HRX LMS account powers both Learner and Instructor portals." },
        { question: "How do I manage notifications?", answer: "Click the Notification Bell in the top bar to view or mark notifications as read." },
      ]}
      relatedLinks={[
        { label: "Instructor Profile", to: "/instructor/profile" },
        { label: "Instructor Dashboard", to: "/instructor" },
      ]}
    />
  );
}
