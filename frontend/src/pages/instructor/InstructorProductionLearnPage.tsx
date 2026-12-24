import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Clapperboard,
  Film,
  Lightbulb,
  Mic,
  Moon,
  PenTool,
  Search,
  Sun,
  Video,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const THEME_STORAGE_KEY = "hrx-production-hub-theme";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80";

interface ProductionGuide {
  id: string;
  category: "Recording" | "Tools" | "Audio" | "Editing";
  title: string;
  summary: string;
  image: string;
  readTime: string;
  steps: string[];
}

const PRODUCTION_GUIDES: ProductionGuide[] = [
  {
    id: "speakflow-delivery",
    category: "Tools",
    title: "Master Your On-Camera Delivery with Speakflow",
    summary: "Use teleprompter pacing and natural eye-line framing to deliver confident, engaging lectures.",
    image: "https://images.unsplash.com/photo-1587614382346-4ec70e388b28?auto=format&fit=crop&w=800&q=80",
    readTime: "5 min read",
    steps: [
      "Place your script directly below your webcam lens so your eyes stay engaged with learners.",
      "Set scroll speed to 130–150 words per minute for clear, conversational pacing.",
      "Break each lecture into 3–5 minute segments with natural pauses for screen transitions.",
    ],
  },
  {
    id: "creative-producer-playbook",
    category: "Recording",
    title: "Tips From the Field: A Creative Producer's Playbook",
    summary: "Practical lighting, framing, and room-prep habits used by top HRX LMS instructors.",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80",
    readTime: "7 min read",
    steps: [
      "Position your key light 45 degrees off-camera and slightly above eye level.",
      "Leave 4–6 feet between your chair and the background wall for natural depth.",
      "Record a 30-second test clip before every session to verify focus, exposure, and audio.",
    ],
  },
  {
    id: "camera-setup-guide",
    category: "Recording",
    title: "Which Camera Setup Is Right for Your Course?",
    summary: "Compare webcams, mirrorless cameras, and screen-capture workflows for different budgets.",
    image: "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=800&q=80",
    readTime: "6 min read",
    steps: [
      "Start with a 1080p webcam (Logitech C920s/Brio) paired with strong key lighting.",
      "Upgrade to a mirrorless camera with clean HDMI output when you want shallow depth of field.",
      "Use 1920x1080 (16:9) at 30fps across all modules for consistent HRX LMS playback.",
    ],
  },
  {
    id: "best-mic-creators",
    category: "Audio",
    title: "What's the Best Mic for Course Creators?",
    summary: "How to choose between USB dynamic mics and XLR studio setups for crystal-clear voiceovers.",
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80",
    readTime: "6 min read",
    steps: [
      "Pick a dynamic cardioid microphone if your room has echo or ambient fan noise.",
      "Keep the mic 6–8 inches from your mouth, angled 30 degrees off-axis to reduce plosives.",
      "Monitor with closed-back headphones so system audio never bleeds into your recording.",
    ],
  },
  {
    id: "editing-tricks-workflow",
    category: "Editing",
    title: "Clean Cuts & Pacing: Fast Editing for Instructors",
    summary: "Trim dead air, add subtle zoom-ins on code, and export crisp 1080p MP4 lessons.",
    image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80",
    readTime: "5 min read",
    steps: [
      "Cut pauses longer than 1.5 seconds to keep learner attention high.",
      "Add 125% zoom-ins when highlighting terminal commands or UI buttons.",
      "Normalize dialogue to -14 LUFS and export H.264 MP4 at 8–12 Mbps.",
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

export function InstructorProductionLearnPage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });
  const [activeCategory, setActiveCategory] = useState<"All" | "Recording" | "Tools" | "Audio" | "Editing">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGuide, setSelectedGuide] = useState<ProductionGuide | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRODUCTION_GUIDES.filter((g) => {
      if (activeCategory !== "All" && g.category !== activeCategory) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, searchQuery]);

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
              const isActive = item.id === "learn";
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
        {/* Hero Banner matching reference */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-8 text-white shadow-lg sm:p-10">
          <div className="max-w-xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Video production,{" "}
              <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                simplified
              </span>
            </h1>
            <p className="text-sm text-white/85 sm:text-base">
              Practical guides that cover everything from camera setup and audio to editing tricks and AI tools.
            </p>
          </div>
        </section>

        {/* Guides Filter & Search */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">Guides</h2>
            <div className="relative w-full max-w-xs">
              <Search className={`pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 ${textMuted}`} />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guides..."
                aria-label="Search production guides"
                className={`pl-9 ${dark ? "border-[#333346] bg-[#191924] text-white placeholder:text-[#64748B]" : ""}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "All", label: "All Guides", icon: BookOpen },
                { id: "Recording", label: "Recording", icon: Video },
                { id: "Tools", label: "Tools", icon: Briefcase },
                { id: "Audio", label: "Audio", icon: Mic },
                { id: "Editing", label: "Editing", icon: Film },
              ] as const
            ).map((pill) => {
              const Icon = pill.icon;
              const active = activeCategory === pill.id;
              return (
                <Button
                  key={pill.id}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => setActiveCategory(pill.id)}
                  className={
                    active
                      ? "bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                      : dark
                        ? "border-[#333346] bg-[#191924] text-[#CBD5E1] hover:bg-[#232332]"
                        : ""
                  }
                >
                  <Icon className="mr-1.5 size-3.5" />
                  {pill.label}
                </Button>
              );
            })}
          </div>

          {/* Guide Cards Grid */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredGuides.map((guide) => (
              <Card
                key={guide.id}
                onClick={() => setSelectedGuide(guide)}
                className={`group cursor-pointer overflow-hidden border py-0 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#6D28D9] ${bgCard}`}
              >
                <div className="relative h-56 w-full overflow-hidden">
                  <img
                    src={guide.image}
                    alt={guide.title}
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_IMAGE) {
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }
                    }}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4 flex flex-col justify-between">
                    <Badge className="w-fit bg-black/50 text-white backdrop-blur-sm">
                      {guide.category}
                    </Badge>
                    <h3 className="text-base font-bold leading-snug text-white">
                      {guide.title}
                    </h3>
                  </div>
                </div>
                <CardContent className="space-y-2 p-4">
                  <p className={`line-clamp-2 text-xs ${textMuted}`}>{guide.summary}</p>
                  <p className="text-[11px] font-semibold text-[#A78BFA]">{guide.readTime} →</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      {selectedGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedGuide(null);
          }}
        >
          <Card className={`w-full max-w-lg ${bgCard}`}>
            <CardContent className="space-y-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge className="mb-2 bg-[#6D28D9] text-white">{selectedGuide.category}</Badge>
                  <h2 className="text-lg font-bold">{selectedGuide.title}</h2>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedGuide(null)}>
                  <X className="size-4" />
                </Button>
              </div>
              <p className={`text-sm ${textMuted}`}>{selectedGuide.summary}</p>
              <ol className="list-inside list-decimal space-y-2 text-sm">
                {selectedGuide.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
