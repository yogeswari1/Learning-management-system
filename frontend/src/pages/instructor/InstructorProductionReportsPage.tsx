import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { jsPDF } from "jspdf";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Clapperboard,
  Download,
  Eye,
  FileText,
  Lightbulb,
  Loader2,
  Moon,
  PenTool,
  Sun,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  fetchInstructorDashboard,
  fetchInstructorPerformanceAnalytics,
  type InstructorDashboardResponse,
  type InstructorPerformanceAnalyticsResponse,
} from "@/lib/instructors-api";

const THEME_STORAGE_KEY = "hrx-production-hub-theme";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80";

interface ReportItem {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  image: string;
  sections: Array<{ heading: string; body: string }>;
}

const REPORTS: ReportItem[] = [
  {
    id: "social-skill-up-dec",
    date: "December 2026",
    title: "The Social Skill-Up (Instructor Edition)",
    subtitle: "Turn year-end learning interest into useful posts that reach new learners and lead naturally to your HRX LMS courses.",
    image: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80",
    sections: [
      {
        heading: "1. Platform Updates & Discovery",
        body: "Test skill-led vs. benefit-led titles and thumbnails. Share one practical tip or formula per post to reach learners beyond your immediate network.",
      },
      {
        heading: "2. Turn Seasonal Goals into a Content Series",
        body: "Pick a timely goal—such as year-end portfolio projects or 2027 career prep—and link each short tip directly to a hands-on lesson in your HRX LMS course.",
      },
      {
        heading: "3. Help New Learners Find You",
        body: "Adapt one lesson into two formats (short video + carousel), create saveable checklists, and answer beginner questions before sharing your course link.",
      },
      {
        heading: "4. Course Traffic & Conversion",
        body: "Spot recurring learner questions, answer them publicly, and include a specific CTA naming the exact skill your HRX LMS course teaches.",
      },
    ],
  },
  {
    id: "marketplace-trends-q4",
    date: "October 2026",
    title: "HRX LMS Marketplace Trends Q4",
    subtitle: "High-demand topics, certification growth, and course engagement benchmarks across HRX LMS.",
    image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
    sections: [
      {
        heading: "1. Fastest-Growing Skill Categories",
        body: "Data Engineering, Generative AI Workflows, Cloud Architecture, and Full-Stack TypeScript continue to lead enterprise and individual enrollments.",
      },
      {
        heading: "2. Engagement & Completion Drivers",
        body: "Courses with 4–7 minute lectures, checkpoint quizzes, and downloadable starter kits achieve up to 18% higher completion rates.",
      },
    ],
  },
];

const HUB_NAV_ITEMS = [
  { id: "learn", label: "Learn", icon: BookOpen, to: "/instructor/production-hub/learn" },
  { id: "tutorials", label: "Tutorials", icon: Clapperboard, to: "/instructor/production-hub/tutorials" },
  { id: "create", label: "Create", icon: PenTool, to: "/instructor/production-hub/create" },
  { id: "tools", label: "Tools", icon: Briefcase, to: "/instructor/production-hub/tools" },
  { id: "reports", label: "Reports", icon: Lightbulb, to: "/instructor/production-hub/reports" },
] as const;

export function InstructorProductionReportsPage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });
  const [dashboard, setDashboard] = useState<InstructorDashboardResponse | null>(null);
  const [analytics, setAnalytics] = useState<InstructorPerformanceAnalyticsResponse | null>(null);
  const [previewReport, setPreviewReport] = useState<ReportItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  useEffect(() => {
    Promise.all([
      fetchInstructorDashboard().catch(() => null),
      fetchInstructorPerformanceAnalytics().catch(() => null),
    ]).then(([dash, perf]) => {
      setDashboard(dash);
      setAnalytics(perf);
    });
  }, []);

  function handleDownloadPdf(report: ReportItem) {
    setDownloadingId(report.id);
    setError(null);
    try {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      let y = 56;

      // Header bar
      doc.setFillColor(109, 40, 217);
      doc.rect(0, 0, pageWidth, 42, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("HRX LMS | PRODUCTION HUB REPORT", 40, 26);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(report.date, pageWidth - 40, 26, { align: "right" });

      // Title
      doc.setTextColor(23, 23, 23);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text(report.title, 40, y + 18);
      y += 40;

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      const subLines = doc.splitTextToSize(report.subtitle, pageWidth - 80);
      doc.text(subLines, 40, y);
      y += subLines.length * 14 + 16;

      // Live Instructor KPIs box
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(40, y, pageWidth - 80, 74, 6, 6, "F");
      doc.setTextColor(109, 40, 217);
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("Instructor Performance Snapshot (Live HRX LMS Data)", 54, y + 20);

      const summary = dashboard?.summary;
      const eng = analytics?.engagement_data?.summary;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Total Courses: ${summary?.total_courses ?? 0}   |   Published: ${summary?.published_courses ?? 0}   |   Enrollments: ${summary?.total_enrollments ?? 0}   |   Revenue: $${Number(summary?.total_revenue ?? 0).toFixed(2)}`,
        54,
        y + 40
      );
      doc.text(
        `Active Learners (Demo): ${eng?.active_learners ?? 0}   |   Completion: ${eng?.completion_rate ?? 0}%   |   Avg Rating: ${summary?.average_rating ?? "N/A"}`,
        54,
        y + 58
      );
      y += 96;

      // Report sections
      for (const sec of report.sections) {
        if (y > pageHeight - 110) {
          doc.addPage();
          y = 56;
        }
        doc.setTextColor(23, 23, 23);
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text(sec.heading, 40, y);
        y += 16;

        doc.setTextColor(71, 85, 105);
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(sec.body, pageWidth - 80);
        doc.text(lines, 40, y);
        y += lines.length * 14 + 16;
      }

      // Page footer on every page
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Generated by HRX LMS Instructor Studio · ${new Date().toLocaleDateString()}`,
          40,
          pageHeight - 24
        );
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - 40, pageHeight - 24, {
          align: "right",
        });
      }

      doc.save(`HRX_LMS_${report.id}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate PDF report.");
    } finally {
      setDownloadingId(null);
    }
  }

  const bgPage = dark ? "bg-[#111117] text-[#F8FAFC]" : "bg-[#F8FAFC] text-[#171717]";
  const bgHeader = dark ? "border-[#262633] bg-[#16161F]" : "border-[#E2E8F0] bg-white";
  const bgCard = dark ? "border-[#262633] bg-[#191924] text-[#F8FAFC]" : "border-[#E8E4F3] bg-white text-[#171717]";
  const textMuted = dark ? "text-[#94A3B8]" : "text-[#64748B]";

  return (
    <div className={`min-h-screen transition-colors duration-200 ${bgPage}`}>
      <header className={`sticky top-0 z-30 border-b ${bgHeader}`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigate(-1)}
              className={dark ? "text-[#CBD5E1] hover:bg-[#232332]" : "text-[#475569]"}
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Back
            </Button>
            <div className="flex items-center gap-2 text-sm font-bold">
              <span className="rounded bg-[#6D28D9] px-2 py-0.5 text-xs font-extrabold text-white">
                HRX LMS
              </span>
              <span className={textMuted}>|</span>
              <span>Production Hub</span>
            </div>
          </div>

          <nav aria-label="Production Hub Navigation" className="flex flex-wrap items-center gap-1">
            {HUB_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === "reports";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "bg-[#6D28D9] text-white"
                      : dark
                        ? "text-[#CBD5E1] hover:bg-[#232332]"
                        : "text-[#475569] hover:bg-[#F1F5F9]"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setDark((prev) => !prev)}
              className={`ml-2 inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                dark
                  ? "border-[#333346] bg-[#20202E] text-amber-300 hover:bg-[#2A2A3C]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]"
              }`}
            >
              {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
              {dark ? "Light" : "Dark"}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
        <section className="rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-8 text-white shadow-lg sm:p-10">
          <div className="max-w-xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Resources to{" "}
              <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                grow your courses
              </span>
            </h1>
            <p className="text-sm text-white/85 sm:text-base">
              Dive into HRX LMS reports and best practices to plan your course, build it well, and reach more learners.
            </p>
          </div>
        </section>

        {error && (
          <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section aria-label="Instructor reports" className="grid gap-6 md:grid-cols-2">
          {REPORTS.map((report) => (
            <Card key={report.id} className={`overflow-hidden border py-0 shadow-sm ${bgCard}`}>
              <div className="relative h-52 w-full overflow-hidden">
                <img
                  src={report.image}
                  alt={report.title}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_IMAGE) {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }
                  }}
                  className="size-full object-cover"
                />
                <Badge className="absolute top-3 left-3 bg-[#6D28D9] text-white">
                  {report.date}
                </Badge>
              </div>
              <CardContent className="space-y-3 p-5">
                <h2 className="text-lg font-bold">{report.title}</h2>
                <p className={`text-xs leading-relaxed ${textMuted}`}>{report.subtitle}</p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewReport(report)}
                    className={dark ? "border-[#333346] bg-[#20202E] text-white" : ""}
                  >
                    <Eye className="mr-1.5 size-3.5" />
                    View Report
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={downloadingId === report.id}
                    onClick={() => handleDownloadPdf(report)}
                    className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                  >
                    {downloadingId === report.id ? (
                      <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                    ) : (
                      <Download className="mr-1.5 size-3.5" />
                    )}
                    {downloadingId === report.id ? "Generating PDF..." : "Download PDF"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>

      {previewReport && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewReport(null);
          }}
        >
          <Card className={`max-h-[85vh] w-full max-w-2xl overflow-y-auto ${bgCard}`}>
            <CardContent className="space-y-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge className="mb-2 bg-[#6D28D9] text-white">{previewReport.date}</Badge>
                  <h2 className="text-xl font-bold">{previewReport.title}</h2>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setPreviewReport(null)}>
                  <X className="size-4" />
                </Button>
              </div>
              <p className={`text-sm ${textMuted}`}>{previewReport.subtitle}</p>
              <div className="space-y-3">
                {previewReport.sections.map((sec) => (
                  <div key={sec.heading} className={`rounded-lg p-4 ${dark ? "bg-[#111117]" : "bg-[#F8FAFC]"}`}>
                    <p className="flex items-center gap-2 text-sm font-bold">
                      <FileText className="size-4 text-[#A78BFA]" />
                      {sec.heading}
                    </p>
                    <p className={`mt-1 text-xs leading-relaxed ${textMuted}`}>{sec.body}</p>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  onClick={() => handleDownloadPdf(previewReport)}
                  className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                >
                  <Download className="mr-1.5 size-4" />
                  Download PDF
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
