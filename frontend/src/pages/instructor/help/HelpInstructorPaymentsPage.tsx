import { HelpCategoryLayout } from "@/pages/instructor/help/HelpCategoryLayout";

export function HelpInstructorPaymentsPage() {
  return (
    <HelpCategoryLayout
      category="Instructor Payments"
      description="Track your course revenue, payout settings, transaction history, and earnings reports."
      articles={[
        {
          title: "Viewing Revenue & Transaction History",
          summary: "Monitor gross sales, enrollments, and per-course earnings in real time.",
          steps: [
            "Navigate to Performance → Revenue in the Instructor Portal.",
            "Filter by course or period to inspect monthly earnings trends.",
          ],
        },
        {
          title: "Configuring Payout Settings",
          summary: "Keep your payout method and tax details up to date.",
          steps: [
            "Open Profile → Payout Settings from your Instructor Studio.",
            "Verify your preferred payout method and save changes.",
          ],
        },
      ]}
      faqs={[
        { question: "Where can I see per-course revenue?", answer: "Open Performance → Revenue or Performance → Overview for a course-by-course breakdown." },
        { question: "Why does a newly published course show $0 revenue?", answer: "Revenue updates as learners complete paid enrollments." },
      ]}
      relatedLinks={[
        { label: "Revenue Analytics", to: "/instructor/performance/revenue" },
        { label: "Payout Settings", to: "/instructor/payouts" },
      ]}
    />
  );
}
