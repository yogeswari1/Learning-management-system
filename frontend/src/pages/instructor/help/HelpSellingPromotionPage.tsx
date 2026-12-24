import { HelpCategoryLayout } from "@/pages/instructor/help/HelpCategoryLayout";

export function HelpSellingPromotionPage() {
  return (
    <HelpCategoryLayout
      category="Selling and Promotion"
      description="Optimize course pricing, create promotional coupons, package course bundles, and grow marketplace visibility."
      articles={[
        {
          title: "Creating Promotional Coupons & Bundles",
          summary: "Drive enrollments by offering targeted discounts and multi-course learning paths.",
          steps: [
            "Open Courses → Course Bundles to group 2–5 related courses at a discounted bundle price.",
            "Publish the bundle to make the discounted package available.",
            "Track bundle conversions and revenue in Performance → Revenue.",
          ],
        },
        {
          title: "Improving Marketplace Discovery",
          summary: "Use Market Insights to align your course title and category with learner demand.",
          steps: [
            "Search your topic in Tools → Market Insights.",
            "Include clear outcome keywords in your course title and description.",
          ],
        },
      ]}
      faqs={[
        { question: "How is bundle discount percentage calculated?", answer: "HRX LMS automatically calculates the percentage off from the sum of individual course prices vs. your bundle price." },
        { question: "Can I unpublish a bundle later?", answer: "Yes, click Unpublish on any bundle card to move it back to Draft." },
      ]}
      relatedLinks={[
        { label: "Course Bundles", to: "/instructor/courses/bundles" },
        { label: "Market Insights", to: "/instructor/tools/market-insights" },
      ]}
    />
  );
}
