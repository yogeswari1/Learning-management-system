import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, Moon, Sun } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PRODUCTION_TUTORIALS } from "@/data/productionTutorials";

const THEME_STORAGE_KEY = "hrx-production-hub-theme";
const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80";

export function InstructorProductionTutorialDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) !== "light";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  const idx = PRODUCTION_TUTORIALS.findIndex((t) => t.slug === slug);
  const tutorial = idx >= 0 ? PRODUCTION_TUTORIALS[idx] : PRODUCTION_TUTORIALS[0];
  const prevTutorial = idx > 0 ? PRODUCTION_TUTORIALS[idx - 1] : null;
  const nextTutorial =
    idx >= 0 && idx < PRODUCTION_TUTORIALS.length - 1 ? PRODUCTION_TUTORIALS[idx + 1] : null;

  const bgPage = dark ? "bg-[#111117] text-[#F8FAFC]" : "bg-[#F8FAFC] text-[#171717]";
  const bgHeader = dark ? "border-[#262633] bg-[#16161F]" : "border-[#E2E8F0] bg-white";
  const bgCard = dark ? "border-[#262633] bg-[#191924] text-[#F8FAFC]" : "border-[#E8E4F3] bg-white text-[#171717]";
  const textMuted = dark ? "text-[#94A3B8]" : "text-[#64748B]";

  return (
    <div className={`min-h-screen transition-colors duration-200 ${bgPage}`}>
      <header className={`sticky top-0 z-30 border-b ${bgHeader}`}>
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate("/instructor/production-hub/tutorials")}
            className={dark ? "text-[#CBD5E1] hover:bg-[#232332]" : "text-[#475569]"}
          >
            <ArrowLeft className="mr-1.5 size-4" />
            Back to Tutorials
          </Button>
          <button
            type="button"
            onClick={() => setDark((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
              dark ? "border-[#333346] bg-[#20202E] text-amber-300" : "border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]"
            }`}
          >
            {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
            {dark ? "Light" : "Dark"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-[#6D28D9] text-white">{tutorial.category}</Badge>
            <Badge variant="secondary">{tutorial.difficulty}</Badge>
            <span className={`text-xs ${textMuted}`}>{tutorial.readTime}</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{tutorial.title}</h1>
          <p className={`text-sm sm:text-base ${textMuted}`}>{tutorial.description}</p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#6D28D9]/20 shadow-md">
          <img
            src={tutorial.thumbnail}
            alt={tutorial.title}
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_IMAGE) {
                e.currentTarget.src = FALLBACK_IMAGE;
              }
            }}
            className="h-64 w-full object-cover sm:h-80"
          />
        </div>

        <Card className={`border ${bgCard}`}>
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-2 text-sm font-bold">
              <BookOpen className="size-4 text-[#A78BFA]" />
              <span>Step-by-Step Instructions</span>
            </div>
            <div className="space-y-3">
              {tutorial.steps.map((step, i) => (
                <div key={step.heading} className={`rounded-lg p-4 ${dark ? "bg-[#111117]" : "bg-[#F8FAFC]"}`}>
                  <p className="text-sm font-bold">
                    {i + 1}. {step.heading}
                  </p>
                  <p className={`mt-1 text-xs leading-relaxed ${textMuted}`}>{step.detail}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {prevTutorial ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(`/instructor/production-hub/tutorials/${prevTutorial.slug}`)}
              className={dark ? "border-[#333346] bg-[#191924] text-white" : ""}
            >
              <ArrowLeft className="mr-1.5 size-4" />
              Previous: {prevTutorial.title}
            </Button>
          ) : (
            <span />
          )}
          {nextTutorial && (
            <Button
              type="button"
              className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              onClick={() => navigate(`/instructor/production-hub/tutorials/${nextTutorial.slug}`)}
            >
              Next: {nextTutorial.title}
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}
