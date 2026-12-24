import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Camera,
  CheckCircle2,
  Clapperboard,
  Headphones,
  Lightbulb,
  Mic,
  Monitor,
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

const HERO_STUDIO_IMAGE =
  "https://images.unsplash.com/photo-1587614382346-4ec70e388b28?auto=format&fit=crop&w=1400&q=85";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80";

interface EquipmentItem {
  id: string;
  categoryId: "audio" | "video" | "lighting" | "setup";
  categoryLabel: string;
  name: string;
  image: string;
  description: string;
  recommendedUsage: string;
  beginnerOption: string;
  proOption: string;
  buyingAdvice: string;
}

const EQUIPMENT_CATALOG: EquipmentItem[] = [
  {
    id: "usb-mic",
    categoryId: "audio",
    categoryLabel: "Audio Equipment",
    name: "USB & XLR Microphones",
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80",
    description: "Crisp, broadcast-grade vocal capture that eliminates room echo and laptop fan noise.",
    recommendedUsage: "Talking-head lectures, screencasts, and voiceover narration.",
    beginnerOption: "Samson Q2U or Blue Yeti USB (~$70–$120)",
    proOption: "Shure SM7B + Focusrite Scarlett 2i2 (~$550)",
    buyingAdvice: "Choose a dynamic cardioid mic if your room is untreated; it rejects background noise far better than condensers.",
  },
  {
    id: "headphones-pop",
    categoryId: "audio",
    categoryLabel: "Audio Equipment",
    name: "Studio Headphones & Pop Filters",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
    description: "Closed-back monitoring headphones and dual-layer pop filters for clean, plosive-free audio.",
    recommendedUsage: "Monitoring audio levels while recording and editing.",
    beginnerOption: "Audio-Technica ATH-M20x + Mesh Pop Filter (~$65)",
    proOption: "Sony MDR-7506 + Boom Arm Shock Mount (~$160)",
    buyingAdvice: "Always use closed-back headphones during recording so playback never bleeds into your microphone.",
  },
  {
    id: "webcam-camera",
    categoryId: "video",
    categoryLabel: "Video Equipment",
    name: "Webcams & Mirrorless Cameras",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80",
    description: "Sharp 1080p/4K video capture with natural skin tones and reliable autofocus.",
    recommendedUsage: "Instructor intro videos, live Q&A, and picture-in-picture coding lessons.",
    beginnerOption: "Logitech C920s / Brio 1080p Webcam (~$70–$130)",
    proOption: "Sony ZV-E10 or Canon EOS M50 Mark II (~$750)",
    buyingAdvice: "Good lighting improves a $70 webcam more than an expensive camera in a dark room. Upgrade lighting first.",
  },
  {
    id: "tripod-accessories",
    categoryId: "video",
    categoryLabel: "Video Equipment",
    name: "Tripods & Desk Mounts",
    image: "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=800&q=80",
    description: "Eye-level camera stability that keeps your framing consistent across every module.",
    recommendedUsage: "Framing standing or seated lectures at eye level.",
    beginnerOption: "Desk clamp C-stand or compact tabletop tripod (~$35)",
    proOption: "Elgato Master Mount L + Solid Arm (~$90)",
    buyingAdvice: "Position the lens at eye level—never looking up from a laptop webcam—for stronger learner connection.",
  },
  {
    id: "ring-softbox",
    categoryId: "lighting",
    categoryLabel: "Lighting Equipment",
    name: "Ring Lights & Softbox Kits",
    image: "https://images.unsplash.com/photo-1524253482453-3fed8d2fe12b?auto=format&fit=crop&w=800&q=80",
    description: "Even, flattering key lighting that removes harsh shadows and grain.",
    recommendedUsage: "Primary key light positioned 45 degrees off-camera.",
    beginnerOption: "12-inch Bi-Color Ring Light with Stand (~$45)",
    proOption: "Elgato Key Light Air or Godox SL-60W Softbox (~$130–$220)",
    buyingAdvice: "Set color temperature to 5600K (daylight) or match your room's ambient light to avoid orange/blue color casts.",
  },
  {
    id: "led-accent",
    categoryId: "lighting",
    categoryLabel: "Lighting Equipment",
    name: "LED Accent & Fill Lights",
    image: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80",
    description: "Compact RGB or bi-color LED panels to separate you from your background.",
    recommendedUsage: "Backlighting bookshelves, plants, or studio walls.",
    beginnerOption: "USB LED Light Bar (~$30)",
    proOption: "Aputure MC RGBWW Mini LED (~$90)",
    buyingAdvice: "A subtle background accent light adds instant depth and makes your HRX LMS course look studio-produced.",
  },
  {
    id: "laptop-software",
    categoryId: "setup",
    categoryLabel: "Recording Setup",
    name: "Laptops & Screen Recording Tools",
    image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80",
    description: "Reliable 16GB+ RAM workstation paired with crisp 1080p screen capture software.",
    recommendedUsage: "Code walkthroughs, slide presentations, and video editing.",
    beginnerOption: "OBS Studio (Free) + Existing 16GB RAM Laptop",
    proOption: "Camtasia / ScreenFlow + Dual-Monitor Desk Setup",
    buyingAdvice: "Record your screen at 1920x1080 (16:9) with 125–150% UI scaling so code and text stay readable on mobile.",
  },
  {
    id: "background-acoustics",
    categoryId: "setup",
    categoryLabel: "Recording Setup",
    name: "Backgrounds & Acoustic Control",
    image: "https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?auto=format&fit=crop&w=800&q=80",
    description: "Clean, distraction-free backdrop with soft furnishings or acoustic panels.",
    recommendedUsage: "Reducing room reverb and creating a recognizable instructor brand.",
    beginnerOption: "Tidy desk + rug/curtains to absorb echo ($0)",
    proOption: "Acoustic wall panels + warm practical lamp (~$80)",
    buyingAdvice: "Keep 4–6 feet between your chair and the back wall for natural depth of field.",
  },
];

const HUB_NAV_ITEMS = [
  { id: "learn", label: "Learn", icon: BookOpen, to: "/instructor/production-hub/learn" },
  { id: "tutorials", label: "Tutorials", icon: Clapperboard, to: "/instructor/production-hub/tutorials" },
  { id: "create", label: "Create", icon: PenTool, to: "/instructor/production-hub/create" },
  { id: "tools", label: "Tools", icon: Briefcase, to: "/instructor/production-hub/tools" },
  { id: "reports", label: "Reports", icon: Lightbulb, to: "/instructor/production-hub/reports" },
] as const;

export function InstructorEquipmentAdvicePage() {
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<"all" | "audio" | "video" | "lighting" | "setup">("all");

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EQUIPMENT_CATALOG.filter((item) => {
      const matchesCat = activeCategory === "all" || item.categoryId === activeCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.beginnerOption.toLowerCase().includes(q) ||
        item.proOption.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, searchQuery]);

  const bgPage = dark ? "bg-[#111117] text-[#F8FAFC]" : "bg-[#F8FAFC] text-[#171717]";
  const bgHeader = dark ? "border-[#262633] bg-[#16161F]" : "border-[#E2E8F0] bg-white";
  const bgCard = dark ? "border-[#262633] bg-[#191924] text-[#F8FAFC]" : "border-[#E8E4F3] bg-white text-[#171717]";
  const textMuted = dark ? "text-[#94A3B8]" : "text-[#64748B]";

  return (
    <div className={`min-h-screen transition-colors duration-200 ${bgPage}`}>
      {/* Production Hub Top Navigation */}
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

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10">
        {/* Editorial Hero Header matching reference */}
        <section className="space-y-5">
          <div className="space-y-3">
            <Badge className="bg-[#6D28D9] text-white">Equipment Advice</Badge>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              Set Up Your Recording Space
            </h1>
            <div className="flex items-center gap-3 pt-1">
              <div className="flex size-10 items-center justify-center rounded-full bg-[#6D28D9] text-xs font-bold text-white">
                HRX
              </div>
              <div className="text-xs">
                <p className="font-semibold">HRX LMS Innovation Studio</p>
                <p className={textMuted}>Updated for 2026 · Audio, Video, Lighting &amp; Studio Guide</p>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#6D28D9]/20 shadow-lg">
            <img
              src={HERO_STUDIO_IMAGE}
              alt="Professional HRX LMS home recording studio setup with microphone, camera, laptop, lighting, and headphones"
              onError={(e) => {
                if (e.currentTarget.src !== FALLBACK_IMAGE) {
                  e.currentTarget.src = FALLBACK_IMAGE;
                }
              }}
              className="h-72 w-full object-cover sm:h-96"
            />
          </div>
        </section>

        {/* Search & Category Filter */}
        <section className={`rounded-xl border p-4 ${bgCard}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className={`pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 ${textMuted}`} />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search equipment, microphones, cameras, lighting..."
                aria-label="Search equipment advice"
                className={`pl-9 pr-9 ${dark ? "border-[#333346] bg-[#111117] text-white placeholder:text-[#64748B]" : ""}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className={`absolute top-1/2 right-3 -translate-y-1/2 ${textMuted}`}
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "audio", label: "Audio", icon: Mic },
                  { id: "video", label: "Video", icon: Camera },
                  { id: "lighting", label: "Lighting", icon: Lightbulb },
                  { id: "setup", label: "Recording Setup", icon: Monitor },
                ] as const
              ).map((cat) => (
                <Button
                  key={cat.id}
                  type="button"
                  size="sm"
                  variant={activeCategory === cat.id ? "default" : "outline"}
                  className={
                    activeCategory === cat.id
                      ? "bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                      : dark
                        ? "border-[#333346] bg-[#20202E] text-[#CBD5E1] hover:bg-[#2A2A3C]"
                        : ""
                  }
                  onClick={() => setActiveCategory(cat.id)}
                >
                  {cat.label}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {/* Equipment Recommendations Grid */}
        {filteredItems.length === 0 ? (
          <Card className={bgCard}>
            <CardContent className="p-8 text-center">
              <p className="text-sm font-semibold">No equipment recommendations match "{searchQuery}".</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setSearchQuery("");
                  setActiveCategory("all");
                }}
              >
                Reset filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          <section aria-label="Equipment recommendations" className="grid gap-5 md:grid-cols-2">
            {filteredItems.map((item) => (
              <Card key={item.id} className={`overflow-hidden border py-0 shadow-sm ${bgCard}`}>
                <img
                  src={item.image}
                  alt={item.name}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_IMAGE) {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }
                  }}
                  className="h-44 w-full object-cover"
                />
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="bg-[#6D28D9]/15 text-[#A78BFA]">
                      {item.categoryLabel}
                    </Badge>
                  </div>
                  <h2 className="text-lg font-bold">{item.name}</h2>
                  <p className={`text-sm ${textMuted}`}>{item.description}</p>
                  <div className={`space-y-1.5 rounded-lg p-3 text-xs ${dark ? "bg-[#111117]" : "bg-[#F8FAFC]"}`}>
                    <p><strong>Recommended usage:</strong> {item.recommendedUsage}</p>
                    <p><strong>Beginner option:</strong> {item.beginnerOption}</p>
                    <p><strong>Pro option:</strong> {item.proOption}</p>
                  </div>
                  <p className="flex items-start gap-2 text-xs text-emerald-500">
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                    <span>{item.buyingAdvice}</span>
                  </p>
                </CardContent>
              </Card>
            ))}
          </section>
        )}

        {/* Footer CTA */}
        <footer className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5 ${bgCard}`}>
          <div>
            <h3 className="text-base font-bold">Ready to test your setup?</h3>
            <p className={`text-xs ${textMuted}`}>
              Record a 1–3 minute sample video and get feedback from the HRX LMS review team.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/instructor/tools/test-video")}
              className={dark ? "border-[#333346] bg-[#20202E] text-white" : ""}
            >
              <Video className="mr-1.5 size-4" />
              Back to Test Video
            </Button>
            <Button
              type="button"
              className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              onClick={() => navigate("/instructor/courses/new")}
            >
              <Headphones className="mr-1.5 size-4" />
              Create a Course
            </Button>
          </div>
        </footer>
      </main>
    </div>
  );
}
