import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Clapperboard,
  Download,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Moon,
  Music,
  PenTool,
  PlusCircle,
  Sun,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const THEME_STORAGE_KEY = "hrx-production-hub-theme";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80";

const COLLECTIONS = [
  {
    id: "royalty-free-sounds",
    title: "Royalty-Free Sounds",
    count: "24 audio tracks",
    description: "Clean intro stingers, ambient background beds, and transition cues for HRX LMS courses.",
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80",
    tag: "Audio",
  },
  {
    id: "static-graphics",
    title: "Static Graphics / Overlays",
    count: "18 templates",
    description: "Lower-thirds, slide title cards, and callout frames styled for HRX LMS.",
    image: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80",
    tag: "Graphics",
  },
  {
    id: "course-images",
    title: "Course Images",
    count: "32 thumbnails",
    description: "High-resolution 16:9 course thumbnails for Web, Python, Data Science, UI/UX, and Java.",
    image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80",
    tag: "Thumbnails",
  },
  {
    id: "engineering-visuals",
    title: "Engineering & Code Visuals",
    count: "16 assets",
    description: "Architecture diagram frames, terminal mockups, and clean code-walkthrough backdrops.",
    image: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80",
    tag: "Engineering",
  },
];

const INDIVIDUAL_ASSETS = [
  { id: "a1", name: "HRX LMS Intro Sting (10s)", type: "WAV · 48kHz", category: "Audio" },
  { id: "a2", name: "Section Title Lower-Third", type: "PNG · 1920x1080", category: "Graphics" },
  { id: "a3", name: "Course Thumbnail Grid Pack", type: "Figma / PNG", category: "Thumbnails" },
  { id: "a4", name: "Clean Code Backdrop Dark", type: "PNG · 4K", category: "Engineering" },
];

const HUB_NAV_ITEMS = [
  { id: "learn", label: "Learn", icon: BookOpen, to: "/instructor/production-hub/learn" },
  { id: "tutorials", label: "Tutorials", icon: Clapperboard, to: "/instructor/production-hub/tutorials" },
  { id: "create", label: "Create", icon: PenTool, to: "/instructor/production-hub/create" },
  { id: "tools", label: "Tools", icon: Briefcase, to: "/instructor/production-hub/tools" },
  { id: "reports", label: "Reports", icon: Lightbulb, to: "/instructor/production-hub/reports" },
] as const;

export function InstructorProductionCreatePage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });
  const [tab, setTab] = useState<"collections" | "assets">("collections");

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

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
              const isActive = item.id === "create";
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
        <section className="flex flex-col justify-between gap-6 rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-8 text-white shadow-lg sm:flex-row sm:items-center sm:p-10">
          <div className="max-w-xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Assets to build{" "}
              <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                better courses
              </span>
            </h1>
            <p className="text-sm text-white/85 sm:text-base">
              Download templates, visuals, audio, and more—everything you need to create polished, engaging content.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => navigate("/instructor/courses/new")}
            className="shrink-0 bg-white text-[#6D28D9] hover:bg-white/90"
          >
            <PlusCircle className="mr-2 size-4" />
            Create New Course
          </Button>
        </section>

        {/* Collections / Assets Tabs */}
        <div className="flex items-center gap-6 border-b border-[#262633]/40">
          <button
            type="button"
            onClick={() => setTab("collections")}
            className={`border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
              tab === "collections"
                ? "border-[#6D28D9] text-[#A78BFA]"
                : `border-transparent ${textMuted}`
            }`}
          >
            Collections
          </button>
          <button
            type="button"
            onClick={() => setTab("assets")}
            className={`border-b-2 pb-2.5 text-sm font-semibold transition-colors ${
              tab === "assets"
                ? "border-[#6D28D9] text-[#A78BFA]"
                : `border-transparent ${textMuted}`
            }`}
          >
            Assets
          </button>
        </div>

        {tab === "collections" ? (
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {COLLECTIONS.map((col) => (
              <Card
                key={col.id}
                onClick={() => navigate("/instructor/courses/new")}
                className={`group cursor-pointer overflow-hidden border py-0 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#6D28D9] ${bgCard}`}
              >
                <div className="relative h-44 w-full overflow-hidden">
                  <img
                    src={col.image}
                    alt={col.title}
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_IMAGE) {
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }
                    }}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <Badge className="absolute top-3 left-3 bg-black/60 text-white backdrop-blur-sm">
                    {col.tag}
                  </Badge>
                </div>
                <CardContent className="space-y-1.5 p-4">
                  <h2 className="font-bold">{col.title}</h2>
                  <p className={`text-xs ${textMuted}`}>{col.description}</p>
                  <p className="pt-1 text-[11px] font-semibold text-[#A78BFA]">{col.count}</p>
                </CardContent>
              </Card>
            ))}
          </section>
        ) : (
          <section className="grid gap-3 sm:grid-cols-2">
            {INDIVIDUAL_ASSETS.map((asset) => (
              <Card key={asset.id} className={`border ${bgCard}`}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-[#6D28D9]/15 text-[#A78BFA]">
                      {asset.category === "Audio" ? (
                        <Music className="size-5" />
                      ) : asset.category === "Graphics" ? (
                        <Layers className="size-5" />
                      ) : (
                        <ImageIcon className="size-5" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{asset.name}</p>
                      <p className={`text-xs ${textMuted}`}>{asset.type}</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigate("/instructor/courses/new")}
                    className={dark ? "border-[#333346] bg-[#20202E] text-white" : ""}
                  >
                    <Download className="mr-1.5 size-3.5" />
                    Use in Course
                  </Button>
                </CardContent>
              </Card>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
