import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Clapperboard,
  ExternalLink,
  Lightbulb,
  Moon,
  PenTool,
  Sun,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const THEME_STORAGE_KEY = "hrx-production-hub-theme";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80";

interface ProductionTool {
  id: string;
  name: string;
  description: string;
  pricing: "Free" | "Paid";
  url: string;
  image: string;
  accent: string;
}

const PRODUCTION_TOOLS: ProductionTool[] = [
  {
    id: "clipchamp",
    name: "Clipchamp",
    description: "A free way to edit your videos.",
    pricing: "Free",
    url: "https://clipchamp.com/",
    image: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=800&q=80",
    accent: "bg-violet-600",
  },
  {
    id: "obs-studio",
    name: "OBS Studio",
    description: "Record with your screen, camera, and mic in sync.",
    pricing: "Free",
    url: "https://obsproject.com/",
    image: "https://images.unsplash.com/photo-1587614382346-4ec70e388b28?auto=format&fit=crop&w=800&q=80",
    accent: "bg-slate-800",
  },
  {
    id: "envato",
    name: "Envato",
    description: "Access assets like templates and stock media.",
    pricing: "Paid",
    url: "https://elements.envato.com/",
    image: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80",
    accent: "bg-emerald-600",
  },
  {
    id: "canva",
    name: "Canva",
    description: "Design course thumbnails, slides, and graphics.",
    pricing: "Free",
    url: "https://www.canva.com/",
    image: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=800&q=80",
    accent: "bg-cyan-600",
  },
  {
    id: "descript",
    name: "Descript",
    description: "Edit video and audio as easily as editing a text doc.",
    pricing: "Paid",
    url: "https://www.descript.com/",
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80",
    accent: "bg-indigo-600",
  },
  {
    id: "audacity",
    name: "Audacity",
    description: "Record, clean up, and master voiceover audio.",
    pricing: "Free",
    url: "https://www.audacityteam.org/",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
    accent: "bg-blue-600",
  },
];

const HUB_NAV_ITEMS = [
  { id: "learn", label: "Learn", icon: BookOpen, to: "/instructor/production-hub/learn" },
  { id: "tutorials", label: "Tutorials", icon: Clapperboard, to: "/instructor/production-hub/tutorials" },
  { id: "create", label: "Create", icon: PenTool, to: "/instructor/production-hub/create" },
  { id: "tools", label: "Tools", icon: Briefcase, to: "/instructor/production-hub/tools" },
  { id: "reports", label: "Reports", icon: Lightbulb, to: "/instructor/production-hub/reports" },
] as const;

export function InstructorProductionToolsPage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });
  const [filter, setFilter] = useState<"All" | "Paid" | "Free">("All");

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const filteredTools = useMemo(() => {
    if (filter === "All") return PRODUCTION_TOOLS;
    return PRODUCTION_TOOLS.filter((tool) => tool.pricing === filter);
  }, [filter]);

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
              const isActive = item.id === "tools";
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
        <section className="rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-8 text-white shadow-lg sm:p-10">
          <div className="max-w-xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              The modern{" "}
              <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                instructor's toolkit
              </span>
            </h1>
            <p className="text-sm text-white/85 sm:text-base">
              A handpicked collection of smart tools to help you design and edit great course videos.
            </p>
          </div>
        </section>

        {/* Filter Pills: All / Paid / Free */}
        <div className="flex flex-wrap gap-2">
          {(["All", "Paid", "Free"] as const).map((pill) => {
            const active = filter === pill;
            return (
              <Button
                key={pill}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                onClick={() => setFilter(pill)}
                className={
                  active
                    ? "rounded-full bg-[#6D28D9] px-5 text-white hover:bg-[#5B21B6]"
                    : dark
                      ? "rounded-full border-[#333346] bg-[#191924] px-5 text-[#CBD5E1] hover:bg-[#232332]"
                      : "rounded-full px-5"
                }
              >
                {pill}
              </Button>
            );
          })}
        </div>

        {/* Tools Grid */}
        <section aria-label="Production Hub tools" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <Card
              key={tool.id}
              className={`overflow-hidden border py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6D28D9] ${bgCard}`}
            >
              <div className="relative h-48 w-full overflow-hidden">
                <img
                  src={tool.image}
                  alt={tool.name}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_IMAGE) {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }
                  }}
                  className="size-full object-cover"
                />
                <Badge className="absolute top-3 right-3 bg-black/65 text-white backdrop-blur-sm">
                  {tool.pricing}
                </Badge>
              </div>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white ${tool.accent}`}>
                    {tool.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold">{tool.name}</h2>
                    <p className={`truncate text-xs ${textMuted}`}>{tool.description}</p>
                  </div>
                </div>
                <a
                  href={tool.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    dark
                      ? "border-[#333346] bg-[#20202E] text-white hover:bg-[#2A2A3C]"
                      : "border-[#E2E8F0] bg-white text-[#171717] hover:bg-[#F1F5F9]"
                  }`}
                >
                  Try now
                  <ExternalLink className="size-3" />
                </a>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
