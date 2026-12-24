import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Clapperboard,
  Lightbulb,
  Moon,
  PenTool,
  Search,
  Sun,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PRODUCTION_TUTORIALS } from "@/data/productionTutorials";

const THEME_STORAGE_KEY = "hrx-production-hub-theme";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80";

const HUB_NAV_ITEMS = [
  { id: "learn", label: "Learn", icon: BookOpen, to: "/instructor/production-hub/learn" },
  { id: "tutorials", label: "Tutorials", icon: Clapperboard, to: "/instructor/production-hub/tutorials" },
  { id: "create", label: "Create", icon: PenTool, to: "/instructor/production-hub/create" },
  { id: "tools", label: "Tools", icon: Briefcase, to: "/instructor/production-hub/tools" },
  { id: "reports", label: "Reports", icon: Lightbulb, to: "/instructor/production-hub/reports" },
] as const;

export function InstructorProductionTutorialsPage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [sortBy, setSortBy] = useState<"default" | "title">("default");

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = PRODUCTION_TUTORIALS.filter((t) => {
      if (category !== "All" && t.category !== category) return false;
      if (difficulty !== "All" && t.difficulty !== difficulty) return false;
      return !q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    });
    if (sortBy === "title") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [category, difficulty, search, sortBy]);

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
              const isActive = item.id === "tutorials";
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

      <main className="mx-auto max-w-6xl space-y-7 px-4 py-8">
        <section className="rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-8 text-white shadow-lg sm:p-10">
          <div className="max-w-xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Practical{" "}
              <span className="bg-gradient-to-r from-rose-400 to-amber-300 bg-clip-text text-transparent">
                learning
              </span>
            </h1>
            <p className="text-sm text-white/85 sm:text-base">
              Practical image-based tutorials to help you create, market, and teach on HRX LMS with confidence.
            </p>
          </div>
        </section>

        <section className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${bgCard}`}>
          <div className="relative min-w-[220px] flex-1">
            <Search className={`pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 ${textMuted}`} />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tutorials..."
              className={`pl-9 ${dark ? "border-[#333346] bg-[#111117] text-white" : ""}`}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={`rounded-md border px-3 py-2 text-xs ${dark ? "border-[#333346] bg-[#111117] text-white" : "border-[#E2E8F0] bg-white"}`}
            >
              <option value="All">All Categories</option>
              <option value="Getting Started">Getting Started</option>
              <option value="Course Building">Course Building</option>
              <option value="Marketing & Pricing">Marketing &amp; Pricing</option>
              <option value="Analytics & Communication">Analytics &amp; Communication</option>
            </select>
            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className={`rounded-md border px-3 py-2 text-xs ${dark ? "border-[#333346] bg-[#111117] text-white" : "border-[#E2E8F0] bg-white"}`}
            >
              <option value="All">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <select
              aria-label="Sort tutorials"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "default" | "title")}
              className={`rounded-md border px-3 py-2 text-xs ${dark ? "border-[#333346] bg-[#111117] text-white" : "border-[#E2E8F0] bg-white"}`}
            >
              <option value="default">Recommended</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
        </section>

        <section aria-label="Tutorial gallery" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tutorial) => (
            <Card
              key={tutorial.slug}
              onClick={() => navigate(`/instructor/production-hub/tutorials/${tutorial.slug}`)}
              className={`group cursor-pointer overflow-hidden border py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6D28D9] ${bgCard}`}
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden">
                <img
                  src={tutorial.thumbnail}
                  alt={tutorial.title}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_IMAGE) {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }
                  }}
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <Badge className="absolute top-2.5 left-2.5 bg-black/65 text-white backdrop-blur-sm">
                  {tutorial.difficulty}
                </Badge>
              </div>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#A78BFA]">{tutorial.category}</span>
                  <span className={textMuted}>{tutorial.readTime}</span>
                </div>
                <h2 className="text-sm font-bold leading-snug">{tutorial.title}</h2>
                <p className={`line-clamp-2 text-xs ${textMuted}`}>{tutorial.description}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>
    </div>
  );
}
