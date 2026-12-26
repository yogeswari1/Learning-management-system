import { HelpCategoryLayout } from "@/pages/instructor/help/HelpCategoryLayout";

export function HelpTrustSafetyPage() {
  return (
    <HelpCategoryLayout
      category="Trust and Safety"
      description="Understand HRX LMS community guidelines, copyright policies, content standards, and account security."
      articles={[
        {
          title: "Copyright & Original Content Policy",
          summary: "Ensure all videos, slides, code samples, and assets in your course are original or properly licensed.",
          steps: [
            "Only upload media you created or hold commercial distribution rights for.",
            "Use royalty-free assets from Production Hub → Create when needed.",
          ],
        },
        {
          title: "Community Guidelines & Reporting",
          summary: "Maintain respectful, constructive communication across Q&A, Messages, and Community.",
          steps: [
            "Keep feedback professional and focused on helping learners succeed.",
            "Report any policy violations or suspicious activity to HRX LMS Support.",
          ],
        },
      ]}
      faqs={[
        { question: "Can I use third-party code libraries in demos?", answer: "Yes, provided they are open-source or properly attributed." },
        { question: "How do I report an abusive message?", answer: "Use Contact Support with the learner name and course title for immediate review." },
      ]}
      relatedLinks={[
        { label: "Instructor Community", to: "/instructor/resources/community" },
        { label: "Production Hub Assets", to: "/instructor/production-hub/create" },
      ]}
    />
  );
}
