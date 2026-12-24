export interface ProductionTutorial {
  slug: string;
  title: string;
  description: string;
  category: "Getting Started" | "Course Building" | "Marketing & Pricing" | "Analytics & Communication";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  readTime: string;
  thumbnail: string;
  steps: Array<{ heading: string; detail: string }>;
}

export const PRODUCTION_TUTORIALS: ProductionTutorial[] = [
  {
    slug: "getting-started-with-hrx-lms",
    title: "Getting Started with HRX LMS",
    description: "Tour the Instructor Studio, set up your profile, and switch between Learner and Instructor portals.",
    category: "Getting Started",
    difficulty: "Beginner",
    readTime: "4 min read",
    thumbnail: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Activate Teach on HRX", detail: "Use your existing learner account to enter Instructor Studio without a separate login." },
      { heading: "Complete your Instructor Profile", detail: "Add your headline, bio, and expertise so learners trust your courses." },
    ],
  },
  {
    slug: "creating-your-first-course",
    title: "Creating Your First Course",
    description: "Use the Course Creation Wizard to define your title, category, level, and learning outcomes.",
    category: "Course Building",
    difficulty: "Beginner",
    readTime: "6 min read",
    thumbnail: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Define a clear outcome", detail: "Write a specific title and subtitle that tells learners what they will build." },
      { heading: "Save as Draft", detail: "Draft courses remain private until you are ready to submit or publish." },
    ],
  },
  {
    slug: "designing-course-thumbnails",
    title: "Designing Course Thumbnails",
    description: "Create crisp 16:9 thumbnails that stand out in the HRX LMS marketplace.",
    category: "Course Building",
    difficulty: "Beginner",
    readTime: "5 min read",
    thumbnail: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Use 16:9 aspect ratio", detail: "Keep focal subjects centered so nothing important is cropped on mobile." },
      { heading: "Avoid cluttered text", detail: "Let your course title do the talking below the thumbnail." },
    ],
  },
  {
    slug: "uploading-course-content",
    title: "Uploading Course Content",
    description: "Prepare 1080p MP4 lessons, downloadable PDFs, and starter code repositories.",
    category: "Course Building",
    difficulty: "Beginner",
    readTime: "5 min read",
    thumbnail: "https://images.unsplash.com/photo-1587614382346-4ec70e388b28?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Export at 1920x1080", detail: "Use H.264 MP4 with clear -14 LUFS voiceover audio." },
      { heading: "Attach downloadable resources", detail: "Include cheat sheets and starter files for hands-on practice." },
    ],
  },
  {
    slug: "creating-sections-and-lectures",
    title: "Creating Sections and Lectures",
    description: "Organize your curriculum into logical modules with 3–8 minute focused lessons.",
    category: "Course Building",
    difficulty: "Intermediate",
    readTime: "6 min read",
    thumbnail: "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Start with a quick win", detail: "Give learners a working result in Section 1 to build momentum." },
      { heading: "Keep one concept per lecture", detail: "Short, focused lectures improve completion rates." },
    ],
  },
  {
    slug: "adding-quizzes-and-assignments",
    title: "Adding Quizzes and Assignments",
    description: "Reinforce learning with checkpoint quizzes and practical graded assignments.",
    category: "Course Building",
    difficulty: "Intermediate",
    readTime: "7 min read",
    thumbnail: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Add mid-module quizzes", detail: "Test comprehension before learners move to the next section." },
      { heading: "Provide clear grading rubrics", detail: "Explain exactly what a passing assignment submission includes." },
    ],
  },
  {
    slug: "setting-course-pricing",
    title: "Setting Course Pricing",
    description: "Price your courses competitively using Market Insights demand and category benchmarks.",
    category: "Marketing & Pricing",
    difficulty: "Beginner",
    readTime: "4 min read",
    thumbnail: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Benchmark your category", detail: "Check existing course prices in Tools → Market Insights." },
      { heading: "Align price with depth", detail: "Comprehensive bootcamps with projects command higher tiers." },
    ],
  },
  {
    slug: "creating-promotional-coupons",
    title: "Creating Promotional Coupons",
    description: "Launch targeted discount campaigns to reward early learners and newsletter subscribers.",
    category: "Marketing & Pricing",
    difficulty: "Intermediate",
    readTime: "5 min read",
    thumbnail: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Set clear expiration dates", detail: "Time-bound promotions create urgency for prospective learners." },
      { heading: "Track conversion lift", detail: "Compare traffic and enrollments in Performance → Traffic & Conversion." },
    ],
  },
  {
    slug: "managing-course-bundles",
    title: "Managing Course Bundles",
    description: "Package 2–5 complementary courses into discounted learning paths.",
    category: "Marketing & Pricing",
    difficulty: "Intermediate",
    readTime: "5 min read",
    thumbnail: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Group related skills", detail: "Combine foundational and advanced courses into one career track." },
      { heading: "Set an attractive bundle discount", detail: "Offer 20–35% savings compared to buying courses individually." },
    ],
  },
  {
    slug: "understanding-course-reviews",
    title: "Understanding Course Reviews",
    description: "Turn learner ratings and written feedback into higher course quality scores.",
    category: "Analytics & Communication",
    difficulty: "Beginner",
    readTime: "4 min read",
    thumbnail: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Monitor rating distribution", detail: "Check Performance → Content Quality for 1–5 star breakdowns." },
      { heading: "Act on recurring feedback", detail: "Update lectures or add clarifying notes when learners mention confusion." },
    ],
  },
  {
    slug: "tracking-instructor-performance",
    title: "Tracking Instructor Performance",
    description: "Use Overview, Engagement, and Traffic & Conversion dashboards to spot growth opportunities.",
    category: "Analytics & Communication",
    difficulty: "Intermediate",
    readTime: "6 min read",
    thumbnail: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Review weekly active learners", detail: "Identify which modules keep learners engaged and where drop-offs occur." },
      { heading: "Optimize CTR", detail: "Improve course titles and thumbnails when impressions are high but clicks are low." },
    ],
  },
  {
    slug: "understanding-revenue-and-payments",
    title: "Understanding Revenue and Payments",
    description: "Read your monthly revenue trends, enrollment payouts, and transaction history.",
    category: "Analytics & Communication",
    difficulty: "Intermediate",
    readTime: "5 min read",
    thumbnail: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Inspect per-course revenue", detail: "See which courses drive the majority of your earnings." },
      { heading: "Verify payout settings", detail: "Keep your payout account details current in Instructor Profile." },
    ],
  },
  {
    slug: "managing-learner-messages",
    title: "Managing Learner Messages",
    description: "Respond promptly to direct learner messages, Q&A threads, and assignment questions.",
    category: "Analytics & Communication",
    difficulty: "Beginner",
    readTime: "4 min read",
    thumbnail: "https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Filter by Unread", detail: "Prioritize unanswered learner questions in Communication → Messages." },
      { heading: "Use clear, encouraging replies", detail: "Point learners to the exact lecture timestamp or resource." },
    ],
  },
  {
    slug: "publishing-your-course",
    title: "Publishing Your Course",
    description: "Complete final quality checks, submit for review, and publish live to the Learner Portal.",
    category: "Getting Started",
    difficulty: "Beginner",
    readTime: "5 min read",
    thumbnail: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Preview as a learner", detail: "Verify every section, video, and resource before publishing." },
      { heading: "Click Publish", detail: "Published courses sync immediately to the HRX LMS Learner Portal." },
    ],
  },
  {
    slug: "improving-course-engagement",
    title: "Improving Course Engagement",
    description: "Boost completion rates with announcements, interactive challenges, and regular updates.",
    category: "Analytics & Communication",
    difficulty: "Advanced",
    readTime: "7 min read",
    thumbnail: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80",
    steps: [
      { heading: "Send monthly course announcements", detail: "Share new bonus lectures and industry updates to re-engage learners." },
      { heading: "Celebrate milestones", detail: "Encourage learners to share completed projects in Q&A." },
    ],
  },
];
